const crypto = require("crypto");

const Payment = require("../models/payment.model");
const Invoice = require("../models/invoice.model");
const User = require("../models/user.model");

const initializeSSLCommerzPayment = async (paymentId) => {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;

    if (!storeId || !storePassword) {
        throw new Error(
            "SSLCommerz credentials are not configured."
        );
    }

    const isSandbox =
        process.env.SSLCOMMERZ_IS_SANDBOX !== "false";

    const gatewayUrl = isSandbox
        ? "https://sandbox.sslcommerz.com/gwprocess/v4/api.php"
        : "https://securepay.sslcommerz.com/gwprocess/v4/api.php";

    const backendUrl = process.env.BACKEND_URL;
    const frontendUrl = process.env.FRONTEND_URL;

    if (!backendUrl || !frontendUrl) {
        throw new Error(
            "Application URLs are not configured."
        );
    }

    // Validate application URLs
    let backend;
    let frontend;

    try {
        backend = new URL(backendUrl);
        frontend = new URL(frontendUrl);
    } catch {
        throw new Error(
            "Invalid application URL configuration."
        );
    }

    if (
        backend.protocol !== "https:" &&
        backend.hostname !== "localhost"
    ) {
        throw new Error("Backend URL must use HTTPS.");
    }

    if (
        frontend.protocol !== "https:" &&
        frontend.hostname !== "localhost"
    ) {
        throw new Error("Frontend URL must use HTTPS.");
    }

    if (
        backend.username ||
        backend.password ||
        frontend.username ||
        frontend.password ||
        backend.search ||
        backend.hash ||
        frontend.search ||
        frontend.hash
    ) {
        throw new Error(
            "Application URLs must not contain credentials, query parameters or fragments."
        );
    }

    // Normalize Backend URL
    const normalizedBackendUrl =
        backend.origin +
        backend.pathname.replace(/\/+$/, "");

    // Find Payment
    const payment = await Payment.findById(paymentId);

    if (!payment) {
        throw new Error("Payment not found.");
    }

    if (payment.provider !== "sslcommerz") {
        throw new Error("Invalid payment provider.");
    }

    if (payment.status !== "initiated") {
        throw new Error(
            "Payment is not in initiated state."
        );
    }

    // Prevent duplicate initialization
    if (payment.transactionId) {
        throw new Error(
            "This payment already has a transaction ID. Reconciliation is required before retrying."
        );
    }

    // Find Invoice
    const invoice = await Invoice.findById(payment.invoice);

    if (!invoice) {
        throw new Error("Invoice not found.");
    }

    // Verify Invoice Ownership
    if (
        !invoice.customer ||
        invoice.customer.toString() !== payment.customer.toString()
    ) {
        throw new Error(
            "Payment customer does not match invoice customer."
        );
    }

    if (invoice.paymentStatus !== "pending") {
        throw new Error(
            "Invoice is not available for payment."
        );
    }

    // Verify Amount and Currency
    const amount = Number(payment.amount);
    const invoiceAmount = Number(invoice.totalAmount);

    if (
        !Number.isFinite(amount) ||
        !Number.isFinite(invoiceAmount) ||
        amount < 10 ||
        amount > 500000 ||
        Math.round(amount * 100) !==
            Math.round(invoiceAmount * 100) ||
        payment.currency !== "BDT" ||
        invoice.currency !== "BDT"
    ) {
        throw new Error(
            "Payment amount or currency is invalid."
        );
    }

    // Find Customer
    const customer = await User.findById(payment.customer);

    if (!customer) {
        throw new Error("Customer not found.");
    }

    if (
        !customer.name?.trim() ||
        !customer.email?.trim() ||
        !customer.phone?.trim()
    ) {
        throw new Error(
            "Customer name, email and phone are required."
        );
    }

    // Generate Unique Transaction ID
    const transactionId =
        "PC" +
        Date.now().toString(36) +
        crypto.randomBytes(8).toString("hex");

    // Reserve Transaction ID Before Gateway Request
    const reservedPayment = await Payment.findOneAndUpdate(
        {
            _id: payment._id,
            status: "initiated",
            transactionId: {
                $in: ["", null],
            },
        },
        {
            $set: {
                transactionId,
                failureReason: "",
            },
        },
        {
            new: true,
            runValidators: true,
        }
    );

    if (!reservedPayment) {
        throw new Error(
            "Payment initialization is already in progress or requires reconciliation."
        );
    }

    // Prepare Gateway Request
    const params = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePassword,

        total_amount: amount.toFixed(2),
        currency: "BDT",
        tran_id: transactionId,

        success_url:
            `${normalizedBackendUrl}/api/payments/sslcommerz/success`,

        fail_url:
            `${normalizedBackendUrl}/api/payments/sslcommerz/fail`,

        cancel_url:
            `${normalizedBackendUrl}/api/payments/sslcommerz/cancel`,

        ipn_url:
            `${normalizedBackendUrl}/api/payments/sslcommerz/ipn`,

        product_name: "ParentCare Care Service",
        product_category: "healthcare",
        product_profile: "general",

        cus_name: customer.name.trim(),
        cus_email: customer.email.trim(),
        cus_phone: customer.phone.trim(),

        cus_add1: "Not provided",
        cus_city: "Not provided",
        cus_postcode: "0000",
        cus_country: "Bangladesh",

        shipping_method: "NO",
    });

    // Send Request to SSLCommerz
    let gatewayResponse;

    try {
        const response = await fetch(gatewayUrl, {
            method: "POST",
            headers: {
                "Content-Type":
                    "application/x-www-form-urlencoded",
                Accept: "application/json",
            },
            body: params,
            signal: AbortSignal.timeout(20000),
        });

        const responseText = await response.text();

        try {
            gatewayResponse = JSON.parse(responseText);
        } catch {
            throw new Error(
                "Invalid response received from SSLCommerz."
            );
        }

        if (!response.ok) {
            throw new Error(
                `SSLCommerz returned HTTP ${response.status}.`
            );
        }

    } catch (error) {
        // Gateway outcome may be uncertain.
        // Never mark payment as failed automatically.

        await Payment.findOneAndUpdate(
            {
                _id: reservedPayment._id,
                status: "initiated",
                transactionId,
            },
            {
                $set: {
                    failureReason:
                        "Gateway initialization outcome is uncertain. Reconciliation required.",
                },
            }
        );

        console.error(
            "SSLCommerz Gateway Request Error:",
            error.message
        );

        throw new Error(
            "Gateway response could not be confirmed. Payment verification is required before retrying."
        );
    }

    const gatewayStatus = String(
        gatewayResponse.status || ""
    ).toUpperCase();

    // Handle Explicit Gateway Rejection
    if (gatewayStatus === "FAILED") {
        await Payment.findOneAndUpdate(
            {
                _id: reservedPayment._id,
                status: "initiated",
                transactionId,
            },
            {
                $set: {
                    status: "failed",
                    failureReason:
                        gatewayResponse.failedreason ||
                        "SSLCommerz rejected the payment session.",
                    gatewayResponse: {
                        status: gatewayStatus,
                        failedreason:
                            gatewayResponse.failedreason || null,
                    },
                },
            }
        );

        throw new Error(
            "SSLCommerz session initialization was rejected."
        );
    }

    // Require Confirmed Successful Session Response
    if (
        gatewayStatus !== "SUCCESS" ||
        typeof gatewayResponse.GatewayPageURL !== "string" ||
        !gatewayResponse.GatewayPageURL ||
        typeof gatewayResponse.sessionkey !== "string" ||
        !gatewayResponse.sessionkey
    ) {
        await Payment.findOneAndUpdate(
            {
                _id: reservedPayment._id,
                status: "initiated",
                transactionId,
            },
            {
                $set: {
                    failureReason:
                        "Incomplete or unexpected Gateway response. Reconciliation required.",
                },
            }
        );

        throw new Error(
            "Gateway response is incomplete or unexpected. Payment verification is required."
        );
    }

    // Validate Gateway URL
    let gatewayPageURL;

    try {
        gatewayPageURL = new URL(
            gatewayResponse.GatewayPageURL
        );

        const allowedHost = isSandbox
            ? "sandbox.sslcommerz.com"
            : "securepay.sslcommerz.com";
        const allowedOrigin = `https://${allowedHost}`;

        if (
            gatewayPageURL.protocol !== "https:" ||
            gatewayPageURL.origin !== allowedOrigin ||
            gatewayPageURL.username ||
            gatewayPageURL.password
        ) {
            throw new Error("Invalid Gateway URL.");
        }

    } catch {
        await Payment.findOneAndUpdate(
            {
                _id: reservedPayment._id,
                status: "initiated",
                transactionId,
            },
            {
                $set: {
                    failureReason:
                        "Gateway session response received, but redirect URL validation failed. Reconciliation required.",
                },
            }
        );

        throw new Error(
            "Gateway redirect URL could not be verified. Please contact support."
        );
    }

    // Save Confirmed Gateway Session
    const updatedPayment = await Payment.findOneAndUpdate(
        {
            _id: reservedPayment._id,
            status: "initiated",
            transactionId,
        },
        {
            $set: {
                gatewaySessionId:
                    gatewayResponse.sessionkey,

                status: "pending",
                failureReason: "",

                gatewayResponse: {
                    status: gatewayStatus,
                    sessionkey: gatewayResponse.sessionkey,
                },
            },
        },
        {
            new: true,
            runValidators: true,
        }
    );

    if (!updatedPayment) {
        throw new Error(
            "Gateway session could not be saved. Reconciliation is required."
        );
    }

    return {
        paymentId: updatedPayment._id,
        transactionId,
        gatewaySessionId: gatewayResponse.sessionkey,
        gatewayPageURL: gatewayPageURL.toString(),
        payment: updatedPayment,
    };
};

module.exports = {
    initializeSSLCommerzPayment,
};
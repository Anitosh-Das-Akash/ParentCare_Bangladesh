
const Payment = require("../models/payment.model");

const {
    verifySSLCommerzPayment,
} = require("../services/paymentVerification.service");

const {
    querySSLCommerzTransaction,
} = require("../services/sslcommerzTransactionQuery.service");


// Redirect customer to frontend result page
const redirectToPaymentResult = (
    res,
    status,
    invoiceId = null
) => {
    const frontendUrl = process.env.FRONTEND_URL;

    if (!frontendUrl) {
        return res.status(500).json({
            success: false,
            message: "Frontend URL is not configured.",
        });
    }

    const resultUrl = new URL(
        "/payment/result",
        frontendUrl
    );

    resultUrl.searchParams.set("status", status);

    if (invoiceId) {
        resultUrl.searchParams.set(
            "invoiceId",
            invoiceId.toString()
        );
    }

    return res.redirect(303, resultUrl.toString());
};


// Read callback data
const getCallbackData = (req) => {
    const tranId =
        req.body?.tran_id || req.query?.tran_id;

    const valId =
        req.body?.val_id || req.query?.val_id;

    return {
        tranId:
            typeof tranId === "string"
                ? tranId.trim()
                : "",
        valId:
            typeof valId === "string"
                ? valId.trim()
                : "",
    };
};


// Find local payment
const findLocalPayment = async (tranId) => {
    if (!tranId) {
        return null;
    }

    return Payment.findOne({
        transactionId: tranId,
        provider: "sslcommerz",
    }).select("_id invoice status transactionId");
};


// Reconcile fail/cancel callback
const reconcileUnsuccessfulCallback = async (
    tranId,
    callbackType
) => {
    if (!tranId) {
        throw new Error("Transaction ID is required.");
    }

    const payment = await findLocalPayment(tranId);

    if (!payment) {
        throw new Error("Local payment record not found.");
    }

    if (payment.status === "success") {
        return {
            status: "success",
            invoiceId: payment.invoice,
        };
    }

    // Ask SSLCommerz for actual transaction status
    const queryResult = await querySSLCommerzTransaction(
        tranId
    );

    if (!queryResult.found) {
        return {
            status: "pending",
            invoiceId: payment.invoice,
        };
    }

    const gatewayStatus = String(
        queryResult.status || ""
    ).toUpperCase();

    // Gateway confirms successful transaction
    if (
        gatewayStatus === "VALID" ||
        gatewayStatus === "VALIDATED"
    ) {
        const valId = queryResult.transaction?.val_id;

        if (!valId) {
            return {
                status: "pending",
                invoiceId: payment.invoice,
            };
        }

        await verifySSLCommerzPayment(valId, tranId);

        return {
            status: "success",
            invoiceId: payment.invoice,
        };
    }

    // Gateway confirms failure.
    // Conditional update protects a payment already verified
    // by a concurrent success callback or IPN.
    if (gatewayStatus === "FAILED") {
        await Payment.findOneAndUpdate(
            {
                _id: payment._id,
                status: {
                    $in: ["initiated", "pending"],
                },
            },
            {
                $set: {
                    status: "failed",
                    failureReason:
                        `SSLCommerz confirmed transaction failure through ${callbackType} callback.`,
                },
            },
            {
                runValidators: true,
            }
        );

        // Always read the final state after the update
        const latestPayment = await Payment.findById(
            payment._id
        ).select("status invoice");

        if (!latestPayment) {
            throw new Error("Payment record disappeared.");
        }

        return {
            status:
                latestPayment.status === "success"
                    ? "success"
                    : latestPayment.status === "failed"
                        ? "failed"
                        : "pending",
            invoiceId: latestPayment.invoice,
        };
    }

    // Pending or unknown gateway status
    return {
        status: "pending",
        invoiceId: payment.invoice,
    };
};


// Success Callback
const sslcommerzSuccessCallback = async (req, res) => {
    try {
        const { tranId, valId } = getCallbackData(req);

        if (!tranId || !valId) {
            return redirectToPaymentResult(
                res,
                "pending"
            );
        }

        await verifySSLCommerzPayment(valId, tranId);

        const payment = await findLocalPayment(tranId);

        if (!payment || payment.status !== "success") {
            return redirectToPaymentResult(
                res,
                "pending",
                payment?.invoice
            );
        }

        return redirectToPaymentResult(
            res,
            "success",
            payment.invoice
        );

    } catch (error) {
        console.error(
            "SSLCommerz Success Callback Error:",
            error.message
        );

        return redirectToPaymentResult(
            res,
            "pending"
        );
    }
};


// Fail Callback
const sslcommerzFailCallback = async (req, res) => {
    try {
        const { tranId } = getCallbackData(req);

        const result = await reconcileUnsuccessfulCallback(
            tranId,
            "fail"
        );

        return redirectToPaymentResult(
            res,
            result.status,
            result.invoiceId
        );

    } catch (error) {
        console.error(
            "SSLCommerz Fail Callback Error:",
            error.message
        );

        return redirectToPaymentResult(
            res,
            "pending"
        );
    }
};


// Cancel Callback
const sslcommerzCancelCallback = async (req, res) => {
    try {
        const { tranId } = getCallbackData(req);

        const result = await reconcileUnsuccessfulCallback(
            tranId,
            "cancel"
        );

        return redirectToPaymentResult(
            res,
            result.status,
            result.invoiceId
        );

    } catch (error) {
        console.error(
            "SSLCommerz Cancel Callback Error:",
            error.message
        );

        return redirectToPaymentResult(
            res,
            "pending"
        );
    }
};


// IPN Callback
const sslcommerzIPNCallback = async (req, res) => {
    try {
        const { tranId, valId } = getCallbackData(req);

        if (!tranId || !valId) {
            return res.status(400).json({
                success: false,
                message:
                    "Transaction ID and Validation ID are required.",
            });
        }

        const result = await verifySSLCommerzPayment(
            valId,
            tranId
        );

        return res.status(200).json({
            success: true,
            message: result.alreadyVerified
                ? "IPN already processed."
                : "IPN processed and payment verified.",
        });

    } catch (error) {
        console.error(
            "SSLCommerz IPN Error:",
            error.message
        );

        return res.status(400).json({
            success: false,
            message: "IPN verification failed.",
        });
    }
};


module.exports = {
    sslcommerzSuccessCallback,
    sslcommerzFailCallback,
    sslcommerzCancelCallback,
    sslcommerzIPNCallback,
};

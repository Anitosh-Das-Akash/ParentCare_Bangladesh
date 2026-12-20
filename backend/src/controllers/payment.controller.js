
const mongoose = require("mongoose");

const Payment = require("../models/payment.model");

const {
    createPaymentAttempt,
} = require("../services/payment.service");

const {
    initializeSSLCommerzPayment,
} = require("../services/sslcommerz.service");


// Create Payment Attempt
const createPaymentController = async (req, res) => {
    try {
        const { invoiceId } = req.params;
        const { provider } = req.body;

        if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID.",
            });
        }

        if (!provider) {
            return res.status(400).json({
                success: false,
                message: "Payment provider is required.",
            });
        }

        const payment = await createPaymentAttempt({
            invoiceId,
            customerId: req.user._id,
            provider,
        });

        return res.status(201).json({
            success: true,
            message: "Payment attempt created successfully.",
            payment,
        });

    } catch (error) {
        console.error("Create Payment Error:", error.message);

        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};


// Initialize SSLCommerz Payment
const initializeSSLCommerzPaymentController = async (req, res) => {
    let payment;

    try {
        const { invoiceId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID.",
            });
        }

        payment = await createPaymentAttempt({
            invoiceId,
            customerId: req.user._id,
            provider: "sslcommerz",
        });

        const gatewayResult = await initializeSSLCommerzPayment(
            payment._id
        );

        if (
            !gatewayResult ||
            !gatewayResult.gatewayPageURL ||
            typeof gatewayResult.gatewayPageURL !== "string"
        ) {
            throw new Error(
                "Payment gateway did not return a valid payment URL."
            );
        }

        return res.status(200).json({
            success: true,
            message: "SSLCommerz payment session created successfully.",
            payment: gatewayResult.payment || payment,
            gatewayPageURL: gatewayResult.gatewayPageURL,
        });

    } catch (error) {
        console.error(
            "SSLCommerz Initialization Error:",
            error.message
        );

        let latestPayment = null;

        if (payment) {
            // If no transaction ID was reserved, the gateway request
            // was never started. Release this local attempt safely.
            await Payment.findOneAndUpdate(
                {
                    _id: payment._id,
                    status: "initiated",
                    $or: [
                        { transactionId: "" },
                        { transactionId: null },
                    ],
                },
                {
                    $set: {
                        status: "failed",
                        failureReason:
                            error.message ||
                            "Payment initialization failed before contacting the gateway.",
                    },
                }
            ).catch((dbError) => {
                console.error(
                    "Payment Attempt Cleanup Error:",
                    dbError.message
                );
            });

            latestPayment = await Payment.findById(
                payment._id
            )
                .select("status failureReason transactionId")
                .lean()
                .catch((dbError) => {
                    console.error(
                        "Payment Lookup Error:",
                        dbError.message
                    );

                    return null;
                });
        }

        const isUncertain =
            latestPayment &&
            ["initiated", "pending"].includes(latestPayment.status) &&
            Boolean(latestPayment.transactionId);

        return res.status(502).json({
            success: false,
            paymentStatus: latestPayment?.status || "unknown",
            requiresVerification: Boolean(isUncertain),
            message: isUncertain
                ? "We could not confirm the gateway initialization result. Please check your invoice before trying again."
                : error.message ||
                  "Unable to initialize SSLCommerz payment.",
        });
    }
};


module.exports = {
    createPaymentController,
    initializeSSLCommerzPaymentController,
};

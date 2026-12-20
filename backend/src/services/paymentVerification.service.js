
const mongoose = require("mongoose");

const Payment = require("../models/payment.model");
const Invoice = require("../models/invoice.model");

const {
    validateSSLCommerzTransaction,
} = require("./sslcommerzValidation.service");


// Convert BDT amount into integer paisa
const toPaisa = (value) => {
    const amount = Number(value);

    if (!Number.isFinite(amount) || amount < 0) {
        throw new Error("Invalid payment amount.");
    }

    return Math.round(amount * 100);
};


const verifySSLCommerzPayment = async (valId, tranId) => {
    if (
        typeof valId !== "string" ||
        !valId.trim() ||
        typeof tranId !== "string" ||
        !tranId.trim()
    ) {
        throw new Error(
            "Validation ID and transaction ID are required."
        );
    }

    const normalizedValId = valId.trim();
    const normalizedTranId = tranId.trim();

    // Verify directly with SSLCommerz
    const validationData =
        await validateSSLCommerzTransaction(normalizedValId);

    const gatewayStatus = String(
        validationData.status || ""
    ).toUpperCase();

    if (!["VALID", "VALIDATED"].includes(gatewayStatus)) {
        throw new Error(
            "SSLCommerz transaction is not valid."
        );
    }

    // Verify transaction and validation IDs
    if (
        String(validationData.tran_id || "") !==
        normalizedTranId
    ) {
        throw new Error("Transaction ID mismatch.");
    }

    if (
        String(validationData.val_id || "") !==
        normalizedValId
    ) {
        throw new Error("Validation ID mismatch.");
    }

    // Fail closed: risk_level must explicitly be 0
    if (
        validationData.risk_level === undefined ||
        validationData.risk_level === null ||
        String(validationData.risk_level) !== "0"
    ) {
        throw new Error(
            "Payment requires manual risk review."
        );
    }

    // Find local payment
    const payment = await Payment.findOne({
        transactionId: normalizedTranId,
        provider: "sslcommerz",
    });

    if (!payment) {
        throw new Error("Payment not found.");
    }

    // Find associated invoice
    const invoice = await Invoice.findById(payment.invoice);

    if (!invoice) {
        throw new Error("Invoice not found.");
    }

    // Ensure the payment and invoice belong to the same customer.
    if (
        !payment.customer ||
        !invoice.customer ||
        payment.customer.toString() !== invoice.customer.toString()
    ) {
        throw new Error(
            "Payment customer does not match invoice customer."
        );
    }

    // Verify amount
    const gatewayAmount = toPaisa(validationData.amount);

    if (
        gatewayAmount !== toPaisa(payment.amount) ||
        gatewayAmount !== toPaisa(invoice.totalAmount)
    ) {
        throw new Error("Payment amount mismatch.");
    }

    // Verify currency
    const gatewayCurrency = String(
        validationData.currency || ""
    ).toUpperCase();

    if (
        gatewayCurrency !==
            String(payment.currency).toUpperCase() ||
        gatewayCurrency !==
            String(invoice.currency).toUpperCase()
    ) {
        throw new Error("Payment currency mismatch.");
    }

    // Idempotency
    if (payment.status === "success") {
        return {
            success: true,
            alreadyVerified: true,
            payment,
        };
    }

    // A previously failed attempt may still be verified
    // if SSLCommerz independently confirms VALID/VALIDATED.
    const eligibleStatuses = [
        "initiated",
        "pending",
        "failed",
    ];

    if (!eligibleStatuses.includes(payment.status)) {
        throw new Error(
            "Payment is not eligible for verification."
        );
    }

    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {

            // Re-read payment inside transaction
            const currentPayment = await Payment.findById(
                payment._id
            ).session(session);

            if (!currentPayment) {
                throw new Error("Payment not found.");
            }

            if (currentPayment.status === "success") {
                return;
            }

            if (!eligibleStatuses.includes(currentPayment.status)) {
                throw new Error(
                    "Payment status changed during verification."
                );
            }

            // Verify invoice still exists and is eligible
            const currentInvoice = await Invoice.findById(
                currentPayment.invoice
            ).session(session);

            if (!currentInvoice) {
                throw new Error("Invoice not found.");
            }

            if (
                !currentPayment.customer ||
                !currentInvoice.customer ||
                currentPayment.customer.toString() !==
                    currentInvoice.customer.toString()
            ) {
                throw new Error(
                    "Payment customer does not match invoice customer."
                );
            }

            if (
                toPaisa(currentPayment.amount) !== gatewayAmount ||
                String(currentPayment.currency).toUpperCase() !==
                    gatewayCurrency
            ) {
                throw new Error(
                    "Payment details changed during verification."
                );
            }

            if (
                toPaisa(currentInvoice.totalAmount) !==
                    gatewayAmount ||
                String(currentInvoice.currency).toUpperCase() !==
                    gatewayCurrency
            ) {
                throw new Error(
                    "Invoice details changed during verification."
                );
            }

            if (
                !["pending", "overdue", "failed"].includes(
                    currentInvoice.paymentStatus
                )
            ) {
                throw new Error(
                    "Invoice cannot be paid currently."
                );
            }

            // Ensure no other successful payment exists
            const anotherSuccessfulPayment =
                await Payment.findOne({
                    invoice: currentInvoice._id,
                    status: "success",
                    _id: {
                        $ne: currentPayment._id,
                    },
                }).session(session);

            if (anotherSuccessfulPayment) {
                throw new Error(
                    "Another successful payment already exists."
                );
            }

            const paidAt = new Date();

            // Atomically claim the invoice for this payment.
            // A competing successful payment cannot claim it.
            const updatedInvoice = await Invoice.findOneAndUpdate(
                {
                    _id: currentInvoice._id,
                    paymentStatus: {
                        $in: ["pending", "overdue", "failed"],
                    },
                },
                {
                    $set: {
                        paymentStatus: "paid",
                        paidAt,
                        paymentMethod: "sslcommerz",
                        transactionId: normalizedTranId,
                    },
                },
                {
                    new: true,
                    session,
                    runValidators: true,
                }
            );

            if (!updatedInvoice) {
                throw new Error(
                    "Invoice was already paid or its status changed."
                );
            }

            // Update payment only from eligible states.
            // If this fails, the invoice update rolls back too.
            const updatedPayment = await Payment.findOneAndUpdate(
                {
                    _id: currentPayment._id,
                    status: {
                        $in: eligibleStatuses,
                    },
                },
                {
                    $set: {
                        status: "success",
                        providerTransactionId:
                            validationData.bank_tran_id || "",
                        gatewaySessionId:
                            validationData.sessionkey ||
                            currentPayment.gatewaySessionId,
                        paidAt,
                        failureReason: "",
                        gatewayResponse: {
                            status: gatewayStatus,
                            tran_id: normalizedTranId,
                            val_id: normalizedValId,
                            bank_tran_id:
                                validationData.bank_tran_id || null,
                            amount: validationData.amount,
                            currency: gatewayCurrency,
                            risk_level: validationData.risk_level,
                        },
                    },
                },
                {
                    new: true,
                    session,
                    runValidators: true,
                }
            );

            if (!updatedPayment) {
                throw new Error(
                    "Payment status changed during verification."
                );
            }
        });

        // Confirm final database state
        const verifiedPayment = await Payment.findById(
            payment._id
        ).populate("invoice");

        if (!verifiedPayment || verifiedPayment.status !== "success") {
            throw new Error(
                "Payment verification could not be completed."
            );
        }

        return {
            success: true,
            alreadyVerified: payment.status === "success",
            payment: verifiedPayment,
        };

    } finally {
        await session.endSession();
    }
};


module.exports = {
    verifySSLCommerzPayment,
};

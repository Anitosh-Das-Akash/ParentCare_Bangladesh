const mongoose = require("mongoose");
const Payment = require("../models/payment.model");
const Invoice = require("../models/invoice.model");

const createPaymentAttempt = async ({ invoiceId, customerId, provider }) => {
    const allowedProviders = ["bkash", "nagad", "sslcommerz", "manual"];

    if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
        throw new Error("Invalid invoice ID.");
    }

    if (!mongoose.Types.ObjectId.isValid(customerId)) {
        throw new Error("Invalid customer ID.");
    }

    if (!allowedProviders.includes(provider)) {
        throw new Error("Invalid payment provider.");
    }

    const invoice = await Invoice.findById(invoiceId);

    if (!invoice) {
        throw new Error("Invoice not found.");
    }

    if (
        !invoice.customer ||
        invoice.customer.toString() !== customerId.toString()
    ) {
        throw new Error("You are not authorized to pay this invoice.");
    }

    if (invoice.paymentStatus === "paid") {
        throw new Error("Invoice has already been paid.");
    }

    if (["refunded", "disputed"].includes(invoice.paymentStatus)) {
        throw new Error("This invoice cannot be paid currently.");
    }

    const amount = Number(invoice.totalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Invoice has an invalid payment amount.");
    }

    if (invoice.currency !== "BDT") {
        throw new Error("Unsupported invoice currency.");
    }

    const successfulPayment = await Payment.findOne({
        invoice: invoice._id,
        status: "success",
    });

    if (successfulPayment) {
        throw new Error("A successful payment already exists for this invoice.");
    }

    const activePayment = await Payment.findOne({
        invoice: invoice._id,
        status: { $in: ["initiated", "pending"] },
    });

    if (activePayment) {
        throw new Error(
            "An active payment attempt already exists. Please wait or contact support."
        );
    }

    try {
        return await Payment.create({
            invoice: invoice._id,
            customer: customerId,
            amount,
            currency: invoice.currency,
            provider,
            status: "initiated",
        });
    } catch (error) {
        if (error.code === 11000) {
            throw new Error(
                "An active payment attempt already exists for this invoice."
            );
        }

        throw error;
    }
};

module.exports = {
    createPaymentAttempt,
};

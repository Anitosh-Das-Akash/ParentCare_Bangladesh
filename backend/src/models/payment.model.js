
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
    {
        invoice: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Invoice",
            required: true,
        },

        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        amount: {
            type: Number,
            required: true,
            min: 0.01,
        },

        currency: {
            type: String,
            enum: ["BDT"],
            default: "BDT",
        },

        provider: {
            type: String,
            enum: [
                "bkash",
                "nagad",
                "sslcommerz",
                "manual",
            ],
            required: true,
        },

        status: {
            type: String,
            enum: [
                "initiated",
                "pending",
                "success",
                "failed",
                "cancelled",
                "refunded",
            ],
            default: "initiated",
        },

        transactionId: {
            type: String,
            trim: true,
            default: "",
        },

        providerTransactionId: {
            type: String,
            trim: true,
            default: "",
        },

        gatewaySessionId: {
            type: String,
            trim: true,
            default: "",
        },

        failureReason: {
            type: String,
            trim: true,
            default: "",
        },

        paidAt: {
            type: Date,
            default: null,
        },

        gatewayResponse: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);


// 1. Invoice payment history
paymentSchema.index({
    invoice: 1,
    createdAt: -1,
});


// 2. Customer payment history
paymentSchema.index({
    customer: 1,
    createdAt: -1,
});


// 3. Transaction ID must be unique
paymentSchema.index(
    {
        transactionId: 1,
    },
    {
        unique: true,
        partialFilterExpression: {
            transactionId: {
                $type: "string",
                $gt: "",
            },
        },
    }
);


// 4. Provider transaction ID must be unique
paymentSchema.index(
    {
        provider: 1,
        providerTransactionId: 1,
    },
    {
        unique: true,
        partialFilterExpression: {
            providerTransactionId: {
                $type: "string",
                $gt: "",
            },
        },
    }
);


// 5. Only one active payment attempt per invoice
paymentSchema.index(
    {
        invoice: 1,
    },
    {
        unique: true,
        partialFilterExpression: {
            status: {
                $in: ["initiated", "pending"],
            },
        },
    }
);


const Payment = mongoose.model("Payment", paymentSchema);

module.exports = Payment;

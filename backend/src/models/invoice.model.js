
const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
    {
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "CaregiverBooking",
            required: true,
        },

        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        caregiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Caregiver",
            required: true,
        },

        // Visits included in this invoice
        visits: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "CaregiverVisit",
                required: true,
            },
        ],

        periodStart: {
            type: Date,
            required: true,
        },

        periodEnd: {
            type: Date,
            required: true,
        },

        billingType: {
            type: String,
            enum: [
                "hourly",
                "daily",
                "weekly",
                "monthly",
                "custom",
                "final_settlement",
            ],
            required: true,
        },

        subtotal: {
            type: Number,
            required: true,
            min: 0,
        },

        commissionRate: {
            type: Number,
            required: true,
            min: 0,
            max: 100,
            default: 0,
        },

        platformCommission: {
            type: Number,
            required: true,
            min: 0,
        },

        caregiverPayout: {
            type: Number,
            required: true,
            min: 0,
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0,
        },

        currency: {
            type: String,
            enum: ["BDT"],
            default: "BDT",
        },

        paymentStatus: {
            type: String,
            enum: [
                "pending",
                "paid",
                "overdue",
                "failed",
                "refunded",
                "disputed",
            ],
            default: "pending",
        },

        issuedAt: {
            type: Date,
            default: Date.now,
        },

        dueDate: {
            type: Date,
            required: true,
        },

        paidAt: {
            type: Date,
            default: null,
        },

        paymentMethod: {
            type: String,
            default: "",
        },

        transactionId: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

// Validate invoice data
invoiceSchema.pre("validate", function () {
    if (
        this.periodStart &&
        this.periodEnd &&
        this.periodEnd <= this.periodStart
    ) {
        this.invalidate(
            "periodEnd",
            "Invoice period end must be after start date."
        );
    }

    if (
        this.issuedAt &&
        this.dueDate &&
        this.dueDate < this.issuedAt
    ) {
        this.invalidate(
            "dueDate",
            "Due date cannot be before invoice issue date."
        );
    }

    const amounts = [
        this.subtotal,
        this.platformCommission,
        this.caregiverPayout,
        this.totalAmount,
    ];

    if (
        amounts.every(
            (amount) =>
                typeof amount === "number" &&
                Number.isFinite(amount)
        )
    ) {
        if (this.platformCommission > this.subtotal) {
            this.invalidate(
                "platformCommission",
                "Commission cannot exceed subtotal."
            );
        }

        const expectedCommission = Number(
            (
                this.subtotal *
                this.commissionRate /
                100
            ).toFixed(2)
        );

        if (
            Math.round(this.platformCommission * 100) !==
            Math.round(expectedCommission * 100)
        ) {
            this.invalidate(
                "platformCommission",
                "Commission calculation is incorrect."
            );
        }

        if (
            Math.round(this.totalAmount * 100) !==
            Math.round(this.subtotal * 100)
        ) {
            this.invalidate(
                "totalAmount",
                "Total amount must match subtotal."
            );
        }

        const expectedPayout = Number(
            (
                this.subtotal -
                this.platformCommission
            ).toFixed(2)
        );

        if (
            Math.round(this.caregiverPayout * 100) !==
            Math.round(expectedPayout * 100)
        ) {
            this.invalidate(
                "caregiverPayout",
                "Caregiver payout calculation is incorrect."
            );
        }
    }

    // Prevent duplicate visit IDs inside one invoice
    const visitIds = this.visits.map((id) => id.toString());

    if (new Set(visitIds).size !== visitIds.length) {
        this.invalidate(
            "visits",
            "Duplicate visits are not allowed."
        );
    }
});

// Prevent duplicate invoices for the same booking period
invoiceSchema.index(
    {
        booking: 1,
        periodStart: 1,
        periodEnd: 1,
    },
    {
        unique: true,
    }
);

const Invoice = mongoose.model("Invoice", invoiceSchema);

module.exports = Invoice;

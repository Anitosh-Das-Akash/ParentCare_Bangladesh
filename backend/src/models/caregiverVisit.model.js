
const mongoose = require("mongoose");

const caregiverVisitSchema = new mongoose.Schema(
    {
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "CaregiverBooking",
            required: true,
        },

        caregiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Caregiver",
            required: true,
        },

        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        checkInAt: {
            type: Date,
            required: true,
        },

        checkOutAt: {
            type: Date,
            default: null,
        },

        durationMinutes: {
            type: Number,
            min: 0,
            default: 0,
        },

        serviceReport: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: "",
        },

        status: {
            type: String,
            enum: [
                "checked_in",
                "awaiting_confirmation",
                "confirmed",
                "disputed",
            ],
            default: "checked_in",
        },

        confirmedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        confirmedAt: {
            type: Date,
            default: null,
        },

        invoice: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Invoice",
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Validate working session
caregiverVisitSchema.pre("validate", function () {
    if (
        this.checkOutAt &&
        this.checkInAt &&
        this.checkOutAt <= this.checkInAt
    ) {
        this.invalidate(
            "checkOutAt",
            "Check-out must be after check-in."
        );
    }

    if (this.status !== "checked_in" && !this.checkOutAt) {
        this.invalidate(
            "checkOutAt",
            "Check-out is required before confirmation."
        );
    }

    if (this.status === "confirmed" && (!this.confirmedBy || !this.confirmedAt)) {
        this.invalidate(
            "confirmedBy",
            "Confirmed visits must have confirmation details."
        );
    }

    if (this.invoice && this.status !== "confirmed") {
        this.invalidate(
            "invoice",
            "Only confirmed visits can be invoiced."
        );
    }
});

// Prevent multiple active check-ins for the same booking and caregiver
caregiverVisitSchema.index(
    {
        booking: 1,
        caregiver: 1,
    },
    {
        unique: true,
        partialFilterExpression: {
            status: "checked_in",
        },
    }
);

// Improve invoice calculation queries
caregiverVisitSchema.index({
    booking: 1,
    status: 1,
    invoice: 1,
});

const CaregiverVisit = mongoose.model(
    "CaregiverVisit",
    caregiverVisitSchema
);

module.exports = CaregiverVisit;

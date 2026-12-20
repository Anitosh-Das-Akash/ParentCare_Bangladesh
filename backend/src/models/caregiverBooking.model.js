const mongoose = require("mongoose");

const caregiverBookingSchema = new mongoose.Schema(
    {
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        careRecipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        caregiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Caregiver",
            required: true,
        },

        bookingType: {
            type: String,
            enum: ["hourly", "daily", "weekly", "monthly", "custom"],
            required: true,
        },

        startDate: {
            type: Date,
            required: true,
        },

        endDate: {
            type: Date,
            required: true,
        },

        hoursPerDay: {
            type: Number,
            min: 1,
            max: 24,
            default: null,
        },

        // Admin-approved rate saved at booking time
        agreedRate: {
            type: Number,
            required: true,
            min: 0,
        },

        rateUnit: {
            type: String,
            enum: ["hour", "day", "week", "month", "custom"],
            required: true,
        },

        estimatedTotal: {
            type: Number,
            required: true,
            min: 0,
        },

        currency: {
            type: String,
            enum: ["BDT"],
            default: "BDT",
        },

        serviceAddress: {
            type: String,
            required: true,
            trim: true,
        },

        careNotes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: "",
        },

        status: {
            type: String,
            enum: [
                "requested",
                "accepted",
                "rejected",
                "cancelled",
                "in_progress",
                "awaiting_confirmation",
                "completed",
                "disputed",
            ],
            default: "requested",
        },
    },
    {
        timestamps: true,
    }
);


// Booking Validation
caregiverBookingSchema.pre("validate", function () {

    // End date cannot be before start date.
    // Both dates are included in the booking period.
    if (
        this.endDate &&
        this.startDate &&
        this.endDate < this.startDate
    ) {
        this.invalidate(
            "endDate",
            "End date cannot be before start date."
        );
    }

    // Hourly booking validation
    if (
        this.bookingType === "hourly" &&
        (!this.hoursPerDay ||
            this.hoursPerDay < 1 ||
            this.hoursPerDay > 24)
    ) {
        this.invalidate(
            "hoursPerDay",
            "Valid hours per day is required for hourly bookings."
        );
    }

    // Booking type and rate unit matching
    const expectedRateUnits = {
        hourly: "hour",
        daily: "day",
        weekly: "week",
        monthly: "month",
        custom: "custom",
    };

    if (
        expectedRateUnits[this.bookingType] &&
        this.rateUnit !== expectedRateUnits[this.bookingType]
    ) {
        this.invalidate(
            "rateUnit",
            "Rate unit does not match booking type."
        );
    }
});


const CaregiverBooking = mongoose.model(
    "CaregiverBooking",
    caregiverBookingSchema
);

module.exports = CaregiverBooking;
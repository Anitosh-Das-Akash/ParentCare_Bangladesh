
const mongoose = require("mongoose");

const caregiverSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },

        bio: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: "",
        },

        experienceYears: {
            type: Number,
            min: 0,
            default: 0,
        },

        skills: {
            type: [String],
            default: [],
        },

        serviceAreas: {
            type: [String],
            default: [],
        },

        education: {
            type: String,
            trim: true,
            default: "",
        },

        // Admin-controlled caregiver service rates
        rates: {
            hourly: {
                type: Number,
                min: 0,
                default: null,
            },

            daily: {
                type: Number,
                min: 0,
                default: null,
            },

            weekly: {
                type: Number,
                min: 0,
                default: null,
            },

            monthly: {
                type: Number,
                min: 0,
                default: null,
            },
        },

        rateUpdatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        rateUpdatedAt: {
            type: Date,
            default: null,
        },

        verificationStatus: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
        },

        isAvailable: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Caregiver", caregiverSchema);

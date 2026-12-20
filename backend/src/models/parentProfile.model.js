const mongoose = require("mongoose");

const parentProfileSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },

        dateOfBirth: {
            type: Date,
        },

        gender: {
            type: String,
            enum: ["male", "female", "other"],
        },

        address: {
            type: String,
            trim: true,
        },

        district: {
            type: String,
            trim: true,
        },

        city: {
            type: String,
            trim: true,
        },

        profilePhoto: {
            type: String,
            default: "",
        },

        careNotes: {
            type: String,
            trim: true,
        },
    },
    {
        timestamps: true,
    }
);

const ParentProfile = mongoose.model(
    "ParentProfile",
    parentProfileSchema
);

module.exports = ParentProfile;
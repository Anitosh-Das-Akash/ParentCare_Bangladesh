
const mongoose = require("mongoose");

const parentLinkSchema = new mongoose.Schema(
    {
        // User who sends the link request
        familyMember: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Person whose care will be managed
        parent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Relationship between family member and parent
        relationship: {
            type: String,
            enum: [
                "father",
                "mother",
                "father_in_law",
                "mother_in_law",
                "grandfather",
                "grandmother",
                "guardian",
                "other",
            ],
            required: true,
        },

        // Link request status
        status: {
            type: String,
            enum: [
                "pending",
                "accepted",
                "rejected",
                "cancelled",
            ],
            default: "pending",
        },

        // Request creation time
        requestedAt: {
            type: Date,
            default: Date.now,
        },

        // Parent response time
        respondedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Prevent duplicate relationships
parentLinkSchema.index(
    {
        familyMember: 1,
        parent: 1,
    },
    {
        unique: true,
    }
);

const ParentLink = mongoose.model(
    "ParentLink",
    parentLinkSchema
);

module.exports = ParentLink;

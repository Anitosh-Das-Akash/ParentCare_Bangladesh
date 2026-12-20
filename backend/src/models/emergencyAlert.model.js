const mongoose = require("mongoose");

const emergencyAlertSchema = new mongoose.Schema({
    careRecipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    trustedContact: { type: mongoose.Schema.Types.ObjectId, ref: "TrustedContact", default: null },
    emergencyType: { type: String, enum: ["medical", "fall", "other"], default: "other" },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    location: {
        latitude: { type: Number, min: -90, max: 90, default: null },
        longitude: { type: Number, min: -180, max: 180, default: null },
        address: { type: String, trim: true, maxlength: 500, default: "" },
    },
    status: { type: String, enum: ["active", "acknowledged", "resolved", "cancelled"], default: "active", index: true },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    acknowledgedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    resolvedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
}, { timestamps: true });

emergencyAlertSchema.index({ careRecipient: 1, createdAt: -1 });
module.exports = mongoose.model("EmergencyAlert", emergencyAlertSchema);

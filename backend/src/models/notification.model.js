const mongoose = require("mongoose");
const notificationSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["emergency", "booking", "visit", "invoice", "medicine", "system"], default: "system" },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    relatedModel: { type: String, default: null, enum: ["EmergencyAlert", "CaregiverBooking", "CaregiverVisit", "Invoice", "Medicine", null] },
    relatedId: { type: mongoose.Schema.Types.ObjectId, default: null },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
}, { timestamps: true });
notificationSchema.index({ user: 1, createdAt: -1 });
module.exports = mongoose.model("Notification", notificationSchema);

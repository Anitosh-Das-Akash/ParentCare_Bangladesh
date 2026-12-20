const mongoose = require("mongoose");
const EmergencyAlert = require("../models/emergencyAlert.model");
const TrustedContact = require("../models/trustedContact.model");
const ParentLink = require("../models/parentLink.model");
const Caregiver = require("../models/caregiver.model");
const CaregiverBooking = require("../models/caregiverBooking.model");
const { createNotifications } = require("../services/notification.service");

const isFamily = async (userId, recipientId) => !!(await ParentLink.exists({
    familyMember: userId, parent: recipientId, status: "accepted",
}));

const canAccessRecipient = async (user, recipientId) => {
    if (String(user._id) === String(recipientId)) return true;
    if (await isFamily(user._id, recipientId)) return true;
    if (user.role === "caregiver") {
        const profile = await Caregiver.findOne({ user: user._id });
        if (!profile) return false;
        return !!(await CaregiverBooking.exists({
            caregiver: profile._id, careRecipient: recipientId,
            status: { $in: ["accepted", "in_progress", "awaiting_confirmation"] },
        }));
    }
    return false;
};

const triggerEmergency = async (req, res) => {
    try {
        const { careRecipientId, emergencyType = "other", message = "", location = {} } = req.body;
        if (!mongoose.isValidObjectId(careRecipientId)) return res.status(400).json({ success: false, message: "Valid care recipient ID is required." });
        if (!["medical", "fall", "other"].includes(emergencyType)) return res.status(400).json({ success: false, message: "Invalid emergency type." });
        if (!(await canAccessRecipient(req.user, careRecipientId))) return res.status(403).json({ success: false, message: "You are not authorized to trigger an alert for this person." });
        const latitude = location.latitude == null ? null : Number(location.latitude);
        const longitude = location.longitude == null ? null : Number(location.longitude);
        if ((latitude == null) !== (longitude == null) || (latitude != null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
            return res.status(400).json({ success: false, message: "A valid latitude and longitude pair is required." });
        }
        const trustedContact = await TrustedContact.findOne({ user: careRecipientId, status: "accepted", isPhoneVerified: true, availability: { $ne: "unavailable" } }).sort({ priority: 1, createdAt: 1 });
        const alert = await EmergencyAlert.create({
            careRecipient: careRecipientId, triggeredBy: req.user._id,
            trustedContact: trustedContact?._id || null, emergencyType,
            message: String(message).trim().slice(0, 1000),
            location: { latitude, longitude, address: String(location.address || "").trim().slice(0, 500) },
        });
        const linkedFamily = await ParentLink.find({ parent: careRecipientId, status: "accepted" }).select("familyMember");
        await createNotifications(
            [careRecipientId, ...linkedFamily.map((link) => link.familyMember), req.user._id],
            { type: "emergency", title: "Emergency SOS Alert", message: `A ${emergencyType} emergency alert has been created. Please check the Emergency SOS page immediately.`, relatedModel: "EmergencyAlert", relatedId: alert._id }
        );
        const populated = await EmergencyAlert.findById(alert._id)
            .populate("careRecipient", "name phone")
            .populate("triggeredBy", "name role")
            .populate("trustedContact", "name phone address district");
        return res.status(201).json({ success: true, message: "Emergency alert recorded. Contact the trusted person or local emergency services directly; automatic SMS/calls are not configured yet.", alert: populated });
    } catch (error) {
        console.error("Trigger Emergency Error:", error);
        return res.status(500).json({ success: false, message: "Could not create emergency alert." });
    }
};

const getMyEmergencyAlerts = async (req, res) => {
    try {
        const familyLinks = await ParentLink.find({ familyMember: req.user._id, status: "accepted" }).select("parent");
        const recipientIds = [req.user._id, ...familyLinks.map((link) => link.parent)];
        if (req.user.role === "caregiver") {
            const profile = await Caregiver.findOne({ user: req.user._id });
            if (profile) {
                const bookings = await CaregiverBooking.find({ caregiver: profile._id, status: { $in: ["accepted", "in_progress", "awaiting_confirmation"] } }).select("careRecipient");
                recipientIds.push(...bookings.map((booking) => booking.careRecipient));
            }
        }
        const alerts = await EmergencyAlert.find({ careRecipient: { $in: recipientIds } })
            .sort({ createdAt: -1 }).limit(100)
            .populate("careRecipient", "name phone")
            .populate("triggeredBy", "name role")
            .populate("trustedContact", "name phone address district")
            .populate("acknowledgedBy", "name");
        return res.status(200).json({ success: true, alerts });
    } catch (error) {
        console.error("Get Emergency Alerts Error:", error);
        return res.status(500).json({ success: false, message: "Could not load emergency alerts." });
    }
};

const updateEmergencyStatus = async (req, res) => {
    try {
        const { alertId } = req.params;
        const { action } = req.body;
        if (!mongoose.isValidObjectId(alertId) || !["acknowledge", "resolve", "cancel"].includes(action)) return res.status(400).json({ success: false, message: "Invalid alert or action." });
        const alert = await EmergencyAlert.findById(alertId);
        if (!alert) return res.status(404).json({ success: false, message: "Emergency alert not found." });
        const authorized = await canAccessRecipient(req.user, alert.careRecipient);
        if (!authorized) return res.status(403).json({ success: false, message: "You are not authorized to update this alert." });
        if (["resolved", "cancelled"].includes(alert.status)) return res.status(409).json({ success: false, message: "This alert is already closed." });
        if (action === "cancel" && String(alert.triggeredBy) !== String(req.user._id) && String(alert.careRecipient) !== String(req.user._id) && !(await isFamily(req.user._id, alert.careRecipient))) {
            return res.status(403).json({ success: false, message: "Only the person who triggered the alert or their family can cancel it." });
        }
        if (action === "acknowledge") { alert.status = "acknowledged"; alert.acknowledgedBy = req.user._id; alert.acknowledgedAt = new Date(); }
        if (action === "resolve") { alert.status = "resolved"; alert.resolvedBy = req.user._id; alert.resolvedAt = new Date(); }
        if (action === "cancel") { alert.status = "cancelled"; alert.cancelledAt = new Date(); }
        await alert.save();
        const linkedFamily = await ParentLink.find({ parent: alert.careRecipient, status: "accepted" }).select("familyMember");
        await createNotifications(
            [alert.careRecipient, alert.triggeredBy, ...linkedFamily.map((link) => link.familyMember)],
            { type: "emergency", title: "Emergency Alert Updated", message: `An emergency alert was ${{ acknowledge: "acknowledged", resolve: "resolved", cancel: "cancelled" }[action]}.`, relatedModel: "EmergencyAlert", relatedId: alert._id }
        );
        const actionMessages = { acknowledge: "acknowledged", resolve: "resolved", cancel: "cancelled" };
        return res.status(200).json({ success: true, message: `Alert ${actionMessages[action]} successfully.`, alert });
    } catch (error) {
        console.error("Update Emergency Alert Error:", error);
        return res.status(500).json({ success: false, message: "Could not update emergency alert." });
    }
};

module.exports = { triggerEmergency, getMyEmergencyAlerts, updateEmergencyStatus };

const mongoose = require("mongoose");
const Notification = require("../models/notification.model");

const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
        const unreadCount = await Notification.countDocuments({ user: req.user._id, isRead: false });
        return res.status(200).json({ success: true, notifications, unreadCount });
    } catch (error) {
        console.error("Get Notifications Error:", error);
        return res.status(500).json({ success: false, message: "Could not load notifications." });
    }
};

const markNotificationRead = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.notificationId)) return res.status(400).json({ success: false, message: "Invalid notification ID." });
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.notificationId, user: req.user._id },
            { $set: { isRead: true, readAt: new Date() } },
            { new: true }
        );
        if (!notification) return res.status(404).json({ success: false, message: "Notification not found." });
        return res.status(200).json({ success: true, notification });
    } catch (error) {
        console.error("Mark Notification Read Error:", error);
        return res.status(500).json({ success: false, message: "Could not update notification." });
    }
};

const markAllNotificationsRead = async (req, res) => {
    try {
        await Notification.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
        return res.status(200).json({ success: true, message: "All notifications marked as read." });
    } catch (error) {
        console.error("Mark All Notifications Read Error:", error);
        return res.status(500).json({ success: false, message: "Could not update notifications." });
    }
};

module.exports = { getMyNotifications, markNotificationRead, markAllNotificationsRead };

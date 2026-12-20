const Notification = require("../models/notification.model");

const createNotification = async ({ user, type = "system", title, message, relatedModel = null, relatedId = null }) => {
    if (!user || !title || !message) return null;
    return Notification.create({ user, type, title, message, relatedModel, relatedId });
};

const createNotifications = async (users, payload) => {
    const uniqueIds = [...new Set((users || []).filter(Boolean).map((id) => String(id)))];
    if (!uniqueIds.length) return [];
    return Notification.insertMany(uniqueIds.map((user) => ({ user, ...payload })));
};

module.exports = { createNotification, createNotifications };

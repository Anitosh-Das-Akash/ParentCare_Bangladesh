const express = require("express");
const authMiddleware = require("../middlewares/auth.middleware");
const { getMyNotifications, markNotificationRead, markAllNotificationsRead } = require("../controllers/notification.controller");
const router = express.Router();
router.use(authMiddleware);
router.get("/", getMyNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:notificationId/read", markNotificationRead);
module.exports = router;

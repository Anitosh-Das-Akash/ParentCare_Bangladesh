const express = require("express");
const authMiddleware = require("../middlewares/auth.middleware");
const { triggerEmergency, getMyEmergencyAlerts, updateEmergencyStatus } = require("../controllers/emergency.controller");
const router = express.Router();
router.use(authMiddleware);
router.post("/alerts", triggerEmergency);
router.get("/alerts/my-alerts", getMyEmergencyAlerts);
router.patch("/alerts/:alertId/status", updateEmergencyStatus);
module.exports = router;

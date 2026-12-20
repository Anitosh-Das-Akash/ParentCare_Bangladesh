const express = require("express");

const {
    getCaregiverApplications,
    updateCaregiverVerification,
    updateCaregiverRates,
} = require("../controllers/admin.controller");

const authMiddleware = require("../middlewares/auth.middleware");
const adminMiddleware = require("../middlewares/admin.middleware");

const router = express.Router();

// List caregiver applications for review and rate management.
router.get("/caregivers", authMiddleware, adminMiddleware, getCaregiverApplications);

// Approve or reject a caregiver profile.
router.patch(
    "/caregivers/:caregiverId/verification",
    authMiddleware,
    adminMiddleware,
    updateCaregiverVerification
);

// Update caregiver rates (Admin only)
router.patch(
    "/caregivers/:caregiverId/rates",
    authMiddleware,
    adminMiddleware,
    updateCaregiverRates
);

module.exports = router;
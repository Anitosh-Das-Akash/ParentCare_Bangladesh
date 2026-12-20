
const express = require("express");

const {
    getAvailableCaregivers,
    createCaregiverProfile,
    getMyCaregiverProfile,
    updateCaregiverProfile,
} = require("../controllers/caregiver.controller");

const authMiddleware = require("../middlewares/auth.middleware");

const router = express.Router();

// Browse approved and available caregivers
router.get("/available", authMiddleware, getAvailableCaregivers);

// Create Caregiver Profile
router.post(
    "/profile",
    authMiddleware,
    createCaregiverProfile
);

// Get My Caregiver Profile
router.get(
    "/profile/me",
    authMiddleware,
    getMyCaregiverProfile
);

// Update Caregiver Profile
router.put(
    "/profile",
    authMiddleware,
    updateCaregiverProfile
);
module.exports = router;

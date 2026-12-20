const express = require("express");

const {
    createCaregiverBooking,
    getMyCaregiverBookings,
    respondToCaregiverBooking,
    startCaregiverBooking,
    completeCaregiverBooking,
    confirmCaregiverBooking,
} = require("../controllers/caregiverBooking.controller");

const authMiddleware = require("../middlewares/auth.middleware");

const router = express.Router();

// Create Caregiver Booking Request
router.post(
    "/",
    authMiddleware,
    createCaregiverBooking
);


// Get My Caregiver Bookings
router.get(
    "/my-bookings",
    authMiddleware,
    getMyCaregiverBookings
);

// Accept or Reject Booking Request
router.patch(
    "/:bookingId/respond",
    authMiddleware,
    respondToCaregiverBooking
);

// Start Caregiver Service
router.patch(
    "/:bookingId/start",
    authMiddleware,
    startCaregiverBooking
);
// Complete Caregiver Service
router.patch(
    "/:bookingId/complete",
    authMiddleware,
    completeCaregiverBooking
);

// Confirm Caregiver Service Completion
router.patch(
    "/:bookingId/confirm",
    authMiddleware,
    confirmCaregiverBooking
);
module.exports = router;
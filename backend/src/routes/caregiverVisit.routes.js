
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/auth.middleware");

const {
    checkIn,
    checkOut,
    confirmVisit,
    getBookingVisits,
} = require("../controllers/caregiverVisit.controller");

// Caregiver Check-in
router.post(
    "/:bookingId/check-in",
    authMiddleware,
    checkIn
);

// Caregiver Check-out
router.patch(
    "/:visitId/check-out",
    authMiddleware,
    checkOut
);

// Customer or Family Member Confirms Visit
router.patch(
    "/:visitId/confirm",
    authMiddleware,
    confirmVisit
);

// Get All Visits for a Booking
router.get(
    "/booking/:bookingId",
    authMiddleware,
    getBookingVisits
);

module.exports = router;

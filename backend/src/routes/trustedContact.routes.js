const express = require("express");

const {
    addTrustedContact,
    getMyTrustedContacts,
    respondToInvitation,
    generatePhoneOTP,
    verifyPhoneOTP
} = require("../controllers/trustedContact.controller");

const authMiddleware = require("../middlewares/auth.middleware");

const router = express.Router();

// Add Trusted Contact
router.post("/", authMiddleware, addTrustedContact);

// Get My Trusted Contacts
router.get("/me", authMiddleware, getMyTrustedContacts);


// Accept or Reject Trusted Contact Invitation
router.post("/respond", respondToInvitation);

// Generate Phone Verification OTP
router.post("/generate-otp", authMiddleware, generatePhoneOTP);

// Verify Phone Verification OTP
router.post("/verify-otp", authMiddleware, verifyPhoneOTP);

module.exports = router;
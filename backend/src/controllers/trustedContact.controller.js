const TrustedContact = require("../models/trustedContact.model");
const crypto = require("crypto");

// Add Trusted Contact
const addTrustedContact = async (req, res) => {
  try {
    const {
      name,
      phone,
      relationship,
      address,
      district,
      city,
      priority,
      availability,
    } = req.body;

    if (!name || !phone || !relationship || !address || !district) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields.",
      });
    }

    const invitationToken = crypto.randomBytes(32).toString("hex");

    const invitationTokenHash = crypto
      .createHash("sha256")
      .update(invitationToken)
      .digest("hex");

    const trustedContact = await TrustedContact.create({
      user: req.user._id,
      name,
      phone,
      relationship,
      address,
      district,
      city,
      priority,
      availability,
      invitationTokenHash,
      invitationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return res.status(201).json({
      success: true,
      message: "Trusted Contact added successfully.",
      trustedContact,
      invitationToken,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get My Trusted Contacts
const getMyTrustedContacts = async (req, res) => {
  try {
    const trustedContacts = await TrustedContact.find({
      user: req.user._id,
    }).sort({ priority: 1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      trustedContacts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Respond to Trusted Contact Invitation
const respondToInvitation = async (req, res) => {
    try {
        const { token, action } = req.body;

        if (!token || !["accept", "reject"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Valid token and action are required.",
            });
        }

        // Hash the received invitation token
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // Find invitation
        const trustedContact = await TrustedContact.findOne({
            invitationTokenHash: tokenHash,
            status: "pending",
        });

        if (!trustedContact) {
            return res.status(404).json({
                success: false,
                message: "Invalid or already used invitation.",
            });
        }

        // Check invitation expiration
        if (
            !trustedContact.invitationExpiresAt ||
            trustedContact.invitationExpiresAt <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Invitation has expired.",
            });
        }

        // Update consent status
        trustedContact.status =
            action === "accept" ? "accepted" : "rejected";

        trustedContact.respondedAt = new Date();

        // Remove invitation token after response
        trustedContact.invitationTokenHash = null;
        trustedContact.invitationExpiresAt = null;

        await trustedContact.save();

        return res.status(200).json({
            success: true,
            message:
                action === "accept"
                    ? "Trusted Contact invitation accepted."
                    : "Trusted Contact invitation rejected.",
            status: trustedContact.status,
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};
// Generate Phone Verification OTP
const generatePhoneOTP = async (req, res) => {
    try {
        const { contactId } = req.body;

        if (!contactId) {
            return res.status(400).json({
                success: false,
                message: "Contact ID is required.",
            });
        }

        const trustedContact = await TrustedContact.findOne({
            _id: contactId,
            user: req.user._id,
            status: "accepted",
        });

        if (!trustedContact) {
            return res.status(404).json({
                success: false,
                message: "Accepted Trusted Contact not found.",
            });
        }

        if (trustedContact.isPhoneVerified) {
            return res.status(400).json({
                success: false,
                message: "Phone number is already verified.",
            });
        }

        // Generate a 6-digit OTP
        const otp = crypto
            .randomInt(100000, 1000000)
            .toString();

        // Hash OTP before saving
        const otpHash = crypto
            .createHash("sha256")
            .update(otp)
            .digest("hex");

        trustedContact.phoneVerificationOTPHash = otpHash;

        // OTP expires after 5 minutes
        trustedContact.phoneVerificationExpiresAt =
            new Date(Date.now() + 5 * 60 * 1000);

        await trustedContact.save();

        return res.status(200).json({
            success: true,
            message: "Phone verification OTP generated.",
            ...(process.env.NODE_ENV === "development" && {
                developmentOTP: otp,
            }),
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};


const verifyPhoneOTP = async (req, res) => {
    try {
        const { contactId, otp } = req.body;

        if (!contactId || !otp) {
            return res.status(400).json({
                success: false,
                message: "Contact ID and OTP are required.",
            });
        }

        if (!/^\d{6}$/.test(String(otp))) {
            return res.status(400).json({
                success: false,
                message: "OTP must be a 6-digit number.",
            });
        }

        const contact = await TrustedContact.findOne({
            _id: contactId,
            user: req.user._id,
            status: "accepted",
        });

        if (!contact) {
            return res.status(404).json({
                success: false,
                message: "Accepted trusted contact not found.",
            });
        }

        if (contact.isPhoneVerified) {
            return res.status(400).json({
                success: false,
                message: "Phone number is already verified.",
            });
        }

        if (!contact.phoneVerificationOTPHash ||
            !contact.phoneVerificationExpiresAt) {
            return res.status(400).json({
                success: false,
                message: "Please generate a new OTP first.",
            });
        }

        if (contact.phoneVerificationExpiresAt < new Date()) {
            contact.phoneVerificationOTPHash = null;
            contact.phoneVerificationExpiresAt = null;
            contact.phoneVerificationAttempts = 0;
            await contact.save();

            return res.status(400).json({
                success: false,
                message: "OTP has expired. Please generate a new one.",
            });
        }

        if (contact.phoneVerificationAttempts >= 5) {
            return res.status(429).json({
                success: false,
                message: "Maximum OTP attempts reached. Generate a new OTP.",
            });
        }

        const submittedHash = crypto
            .createHash("sha256")
            .update(String(otp))
            .digest("hex");

        contact.phoneVerificationAttempts += 1;

        if (submittedHash !== contact.phoneVerificationOTPHash) {
            await contact.save();

            return res.status(400).json({
                success: false,
                message: "Invalid OTP.",
                remainingAttempts:
                    5 - contact.phoneVerificationAttempts,
            });
        }

        contact.isPhoneVerified = true;
        contact.phoneVerifiedAt = new Date();
        contact.phoneVerificationOTPHash = null;
        contact.phoneVerificationExpiresAt = null;
        contact.phoneVerificationAttempts = 0;

        await contact.save();

        return res.status(200).json({
            success: true,
            message: "Trusted contact phone number verified successfully.",
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Phone verification failed.",
            error: error.message,
        });
    }
};

module.exports = {
  addTrustedContact,
  getMyTrustedContacts,
    respondToInvitation,
    generatePhoneOTP,
    verifyPhoneOTP,
};

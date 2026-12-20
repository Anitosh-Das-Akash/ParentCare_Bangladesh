const mongoose = require("mongoose");

const trustedContactSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    relationship: {
      type: String,
      required: true,
      trim: true,
    },

    address: {
      type: String,
      required: true,
      trim: true,
    },

    district: {
      type: String,
      required: true,
      trim: true,
    },

    city: {
      type: String,
      trim: true,
    },

    priority: {
      type: Number,
      default: 1,
      min: 1,
    },

    availability: {
      type: String,
      enum: ["available", "limited", "unavailable"],
      default: "available",
    },

    status: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: "pending",
    },

    isPhoneVerified: {
      type: Boolean,
      default: false,
    },

    phoneVerificationOTPHash: {
      type: String,
      default: null,
    },
    phoneVerificationAttempts: {
      type: Number,
      default: 0,
    },

    phoneVerificationExpiresAt: {
      type: Date,
      default: null,
    },

    phoneVerifiedAt: {
      type: Date,
      default: null,
    },

    invitationTokenHash: {
      type: String,
      default: null,
    },

    invitationExpiresAt: {
      type: Date,
      default: null,
    },

    respondedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const TrustedContact = mongoose.model("TrustedContact", trustedContactSchema);

module.exports = TrustedContact;

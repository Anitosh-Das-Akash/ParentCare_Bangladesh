const express = require("express");

const {
    saveParentProfile,
    getMyParentProfile,
} = require("../controllers/parentProfile.controller");

const authMiddleware = require("../middlewares/auth.middleware");

const router = express.Router();

// Create or Update Parent Profile
router.post("/", authMiddleware, saveParentProfile);

// Get My Parent Profile
router.get("/me", authMiddleware, getMyParentProfile);

module.exports = router;
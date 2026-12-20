
const express = require("express");

const {
    registerUser,
    loginUser,
    getMe,
    logoutUser,
} = require("../controllers/auth.controller");

const authMiddleware = require("../middlewares/auth.middleware");

const router = express.Router();

// User Registration
router.post("/register", registerUser);

// User Login
router.post("/login", loginUser);

// Get Current Logged-in User
router.get("/me", authMiddleware, getMe);

// User Logout
router.post("/logout", authMiddleware, logoutUser);

module.exports = router;

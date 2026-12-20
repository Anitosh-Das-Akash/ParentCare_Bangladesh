
const express = require("express");

const {
    sendParentLinkRequest,
    acceptParentLinkRequest,
    rejectParentLinkRequest,
    getMyParentLinkRequests,
} = require("../controllers/parentLink.controller");

const authMiddleware = require("../middlewares/auth.middleware");

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Send a relationship request
router.post(
    "/request",
    sendParentLinkRequest
);

// Accept a relationship request
router.patch(
    "/accept/:requestId",
    acceptParentLinkRequest
);

// Reject a relationship request
router.patch(
    "/reject/:requestId",
    rejectParentLinkRequest
);

// Get sent and received requests
router.get(
    "/my-requests",
    getMyParentLinkRequests
);

module.exports = router;

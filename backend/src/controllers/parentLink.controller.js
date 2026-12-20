
const User = require("../models/user.model");
const ParentLink = require("../models/parentLink.model");

// Allowed relationship types
const allowedRelationships = [
    "father",
    "mother",
    "father_in_law",
    "mother_in_law",
    "grandfather",
    "grandmother",
    "guardian",
    "other",
];

// Send Parent Link Request
const sendParentLinkRequest = async (req, res) => {
    try {
        const { parentEmail, relationship } = req.body;

        // Validate required fields
        if (!parentEmail || !relationship) {
            return res.status(400).json({
                success: false,
                message: "Parent email and relationship are required.",
            });
        }

        // Validate relationship
        if (!allowedRelationships.includes(relationship)) {
            return res.status(400).json({
                success: false,
                message: "Invalid relationship type.",
            });
        }

        // Normalize email
        const normalizedEmail = parentEmail
            .trim()
            .toLowerCase();

        // Find parent account
        const parent = await User.findOne({
            email: normalizedEmail,
            isActive: true,
        });

        if (!parent) {
            return res.status(404).json({
                success: false,
                message: "Parent account not found.",
            });
        }

        // Prevent self-linking
        if (parent._id.equals(req.user._id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot link your own account.",
            });
        }

        // Check existing relationship
        const existingLink = await ParentLink.findOne({
            familyMember: req.user._id,
            parent: parent._id,
        });

        if (existingLink) {
            return res.status(409).json({
                success: false,
                message: "A link request or relationship already exists.",
            });
        }

        // Create link request
        const linkRequest = await ParentLink.create({
            familyMember: req.user._id,
            parent: parent._id,
            relationship,
        });

        return res.status(201).json({
            success: true,
            message: "Parent link request sent successfully.",
            linkRequest: {
                id: linkRequest._id,
                familyMember: linkRequest.familyMember,
                parent: linkRequest.parent,
                relationship: linkRequest.relationship,
                status: linkRequest.status,
                requestedAt: linkRequest.requestedAt,
            },
        });

    } catch (error) {
        // Handle duplicate key error
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This relationship already exists.",
            });
        }

        console.error("Send Parent Link Request Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error.",
        });
    }
};

const acceptParentLinkRequest = async (req, res) => {
    try {
        const { requestId } = req.params;

        // Find the request
        const linkRequest = await ParentLink.findById(requestId);

        if (!linkRequest) {
            return res.status(404).json({
                success: false,
                message: "Link request not found.",
            });
        }

        // Only the requested parent can accept
        if (!linkRequest.parent.equals(req.user._id)) {
            return res.status(403).json({
                success: false,
                message: "You cannot accept this request.",
            });
        }

        // Only pending requests can be accepted
        if (linkRequest.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: "This request has already been processed.",
            });
        }

        linkRequest.status = "accepted";
        linkRequest.respondedAt = new Date();

        await linkRequest.save();

        return res.status(200).json({
            success: true,
            message: "Parent link request accepted successfully.",
            linkRequest,
        });

    } catch (error) {
        console.error("Accept Parent Link Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error.",
        });
    }
};


// Reject Parent Link Request
const rejectParentLinkRequest = async (req, res) => {
    try {
        const { requestId } = req.params;

        // Find the request
        const linkRequest = await ParentLink.findById(requestId);

        if (!linkRequest) {
            return res.status(404).json({
                success: false,
                message: "Link request not found.",
            });
        }

        // Only the requested parent can reject
        if (!linkRequest.parent.equals(req.user._id)) {
            return res.status(403).json({
                success: false,
                message: "You cannot reject this request.",
            });
        }

        // Only pending requests can be rejected
        if (linkRequest.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: "This request has already been processed.",
            });
        }

        linkRequest.status = "rejected";
        linkRequest.respondedAt = new Date();

        await linkRequest.save();

        return res.status(200).json({
            success: true,
            message: "Parent link request rejected successfully.",
            linkRequest,
        });

    } catch (error) {
        console.error("Reject Parent Link Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error.",
        });
    }
};

const getMyParentLinkRequests = async (req, res) => {
    try {
        // Requests sent by the logged-in user
        const sentRequests = await ParentLink.find({
            familyMember: req.user._id,
        })
            .populate("parent", "name email phone")
            .sort({ createdAt: -1 });

        // Requests received by the logged-in user
        const receivedRequests = await ParentLink.find({
            parent: req.user._id,
        })
            .populate("familyMember", "name email phone")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Parent link requests retrieved successfully.",
            sentRequests,
            receivedRequests,
        });

    } catch (error) {
        console.error("Get Parent Link Requests Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error.",
        });
    }
};



module.exports = {
    sendParentLinkRequest,
    acceptParentLinkRequest,
    rejectParentLinkRequest,
    getMyParentLinkRequests,
};

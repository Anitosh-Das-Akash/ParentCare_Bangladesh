
const Caregiver = require("../models/caregiver.model");


// Browse approved and available caregivers.
const getAvailableCaregivers = async (req, res) => {
    try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const filter = {
            verificationStatus: "approved",
            isAvailable: true,
        };

        if (typeof req.query.serviceArea === "string" && req.query.serviceArea.trim()) {
            const escaped = req.query.serviceArea.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.serviceAreas = { $elemMatch: { $regex: escaped, $options: "i" } };
        }

        if (typeof req.query.skill === "string" && req.query.skill.trim()) {
            const escaped = req.query.skill.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.skills = { $elemMatch: { $regex: escaped, $options: "i" } };
        }

        const [caregivers, total] = await Promise.all([
            Caregiver.find(filter)
                .select("bio experienceYears skills serviceAreas education rates verificationStatus isAvailable")
                .populate("user", "name")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Caregiver.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            caregivers,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error("Browse Caregivers Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch available caregivers.",
        });
    }
};

// Create Caregiver Profile
const createCaregiverProfile = async (req, res) => {
    try {
        const {
            bio,
            experienceYears,
            skills,
            serviceAreas,
            education,
        } = req.body;

        if (req.user.role !== "caregiver") {
            return res.status(403).json({
                success: false,
                message: "Only caregiver accounts can create a caregiver profile.",
            });
        }

        const existingProfile = await Caregiver.findOne({
            user: req.user._id,
        });

        if (existingProfile) {
            return res.status(409).json({
                success: false,
                message: "Caregiver profile already exists.",
            });
        }

        if (
            experienceYears !== undefined &&
            (!Number.isFinite(Number(experienceYears)) ||
                Number(experienceYears) < 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Experience years must be a valid non-negative number.",
            });
        }

        const caregiver = await Caregiver.create({
            user: req.user._id,
            bio,
            experienceYears,
            skills,
            serviceAreas,
            education,
        });

        return res.status(201).json({
            success: true,
            message: "Caregiver profile created successfully.",
            caregiver,
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to create caregiver profile.",
            error: error.message,
        });
    }
};

// Get My Caregiver Profile
const getMyCaregiverProfile = async (req, res) => {
    try {
        if (req.user.role !== "caregiver") {
            return res.status(403).json({
                success: false,
                message: "Only caregiver accounts can access this profile.",
            });
        }

        const caregiver = await Caregiver.findOne({
            user: req.user._id,
        }).populate("user", "name email phone");

        if (!caregiver) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        return res.status(200).json({
            success: true,
            caregiver,
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch caregiver profile.",
        });
    }
};

// Update Caregiver Profile
const updateCaregiverProfile = async (req, res) => {
    try {
        if (req.user.role !== "caregiver") {
            return res.status(403).json({
                success: false,
                message: "Only caregiver accounts can update this profile.",
            });
        }

        // Protect Admin-controlled fields
        const restrictedFields = [
            "rates",
            "rateUpdatedBy",
            "rateUpdatedAt",
            "verificationStatus",
            "isAvailable",
            "user",
        ];

        const attemptedRestrictedFields = restrictedFields.filter(
            (field) => Object.prototype.hasOwnProperty.call(req.body, field)
        );

        if (attemptedRestrictedFields.length > 0) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to update restricted caregiver fields.",
                restrictedFields: attemptedRestrictedFields,
            });
        }

        const {
            bio,
            experienceYears,
            skills,
            serviceAreas,
            education,
        } = req.body;

        if (
            experienceYears !== undefined &&
            (!Number.isFinite(Number(experienceYears)) ||
                Number(experienceYears) < 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Experience years must be a valid non-negative number.",
            });
        }

        const caregiver = await Caregiver.findOneAndUpdate(
            {
                user: req.user._id,
            },
            {
                $set: {
                    ...(bio !== undefined && { bio }),
                    ...(experienceYears !== undefined && {
                        experienceYears: Number(experienceYears),
                    }),
                    ...(skills !== undefined && { skills }),
                    ...(serviceAreas !== undefined && { serviceAreas }),
                    ...(education !== undefined && { education }),
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        );

        if (!caregiver) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Caregiver profile updated successfully.",
            caregiver,
        });

    } catch (error) {
        console.error("Update caregiver profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update caregiver profile.",
        });
    }
};

module.exports = {
    getAvailableCaregivers,
    createCaregiverProfile,
    getMyCaregiverProfile,
    updateCaregiverProfile,
};
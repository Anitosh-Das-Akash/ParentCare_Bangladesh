const mongoose = require("mongoose");
const Caregiver = require("../models/caregiver.model");

// List caregiver profiles for Admin review and rate management.
const getCaregiverApplications = async (req, res) => {
    try {
        const status = req.query.status;
        const filter = {};
        if (["pending", "approved", "rejected"].includes(status)) {
            filter.verificationStatus = status;
        }

        const caregivers = await Caregiver.find(filter)
            .populate("user", "name email phone isActive")
            .populate("rateUpdatedBy", "name email")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: caregivers.length,
            caregivers,
        });
    } catch (error) {
        console.error("Get Caregiver Applications Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch caregiver applications.",
        });
    }
};

// Approve or reject a caregiver profile (Admin only).
const updateCaregiverVerification = async (req, res) => {
    try {
        const { caregiverId } = req.params;
        const { verificationStatus } = req.body;

        if (!mongoose.Types.ObjectId.isValid(caregiverId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid caregiver ID.",
            });
        }

        if (!["approved", "rejected", "pending"].includes(verificationStatus)) {
            return res.status(400).json({
                success: false,
                message: "Verification status must be approved, rejected or pending.",
            });
        }

        const caregiver = await Caregiver.findByIdAndUpdate(
            caregiverId,
            { $set: { verificationStatus } },
            { new: true, runValidators: true }
        ).populate("user", "name email phone");

        if (!caregiver) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: `Caregiver ${verificationStatus} successfully.`,
            caregiver,
        });
    } catch (error) {
        console.error("Update Caregiver Verification Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update caregiver verification status.",
        });
    }
};

// Update Caregiver Rates (Admin Only)
const updateCaregiverRates = async (req, res) => {
    try {
        const { caregiverId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(caregiverId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid caregiver ID.",
            });
        }

        const { hourly, daily, weekly, monthly } = req.body;

        // At least one rate must be provided
        const ratesToUpdate = {
            hourly,
            daily,
            weekly,
            monthly,
        };

        const providedRates = Object.entries(ratesToUpdate).filter(
            ([, value]) => value !== undefined
        );

        if (providedRates.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one caregiver rate must be provided.",
            });
        }

        // Validate provided rates
        for (const [rateType, value] of providedRates) {
            if (
                typeof value !== "number" ||
                !Number.isFinite(value) ||
                value <= 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: `${rateType} rate must be a valid number greater than zero.`,
                });
            }
        }

        // Build update object
        const updateFields = {};

        for (const [rateType, value] of providedRates) {
            updateFields[`rates.${rateType}`] = value;
        }

        updateFields.rateUpdatedBy = req.user._id;
        updateFields.rateUpdatedAt = new Date();

        // Update caregiver rates
        const caregiver = await Caregiver.findByIdAndUpdate(
            caregiverId,
            {
                $set: updateFields,
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        ).populate("rateUpdatedBy", "name email");

        if (!caregiver) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Caregiver rates updated successfully.",
            caregiver,
        });

    } catch (error) {
        console.error("Update Caregiver Rates Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update caregiver rates.",
        });
    }
};

module.exports = {
    getCaregiverApplications,
    updateCaregiverVerification,
    updateCaregiverRates,
};
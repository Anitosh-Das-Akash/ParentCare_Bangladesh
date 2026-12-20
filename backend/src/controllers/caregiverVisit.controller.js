
const mongoose = require("mongoose");

const CaregiverVisit = require("../models/caregiverVisit.model");
const Caregiver = require("../models/caregiver.model");
const CaregiverBooking = require("../models/caregiverBooking.model");
const ParentLink = require("../models/parentLink.model");

// Caregiver Check-in
const checkIn = async (req, res) => {
    try {
        const { bookingId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID.",
            });
        }

        const caregiver = await Caregiver.findOne({
            user: req.user._id,
        });

        if (!caregiver) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        const booking = await CaregiverBooking.findOne({
            _id: bookingId,
            caregiver: caregiver._id,
            status: "in_progress",
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Active booking not found.",
            });
        }

        const existingVisit = await CaregiverVisit.findOne({
            booking: booking._id,
            caregiver: caregiver._id,
            status: "checked_in",
        });

        if (existingVisit) {
            return res.status(409).json({
                success: false,
                message: "You already have an active visit.",
            });
        }

        const visit = await CaregiverVisit.create({
            booking: booking._id,
            caregiver: caregiver._id,
            customer: booking.customer,
            checkInAt: new Date(),
        });

        return res.status(201).json({
            success: true,
            message: "Check-in successful.",
            visit,
        });

    } catch (error) {
        console.error("Caregiver Check-in Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to check in.",
        });
    }
};


// Caregiver Check-out
const checkOut = async (req, res) => {
    try {
        const { visitId } = req.params;
        const { serviceReport = "" } = req.body;

        if (!mongoose.Types.ObjectId.isValid(visitId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid visit ID.",
            });
        }

        if (
            typeof serviceReport !== "string" ||
            serviceReport.length > 2000
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid service report.",
            });
        }

        const caregiver = await Caregiver.findOne({
            user: req.user._id,
        });

        if (!caregiver) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        const visit = await CaregiverVisit.findOne({
            _id: visitId,
            caregiver: caregiver._id,
            status: "checked_in",
        });

        if (!visit) {
            return res.status(404).json({
                success: false,
                message: "Active visit not found.",
            });
        }

        const checkOutAt = new Date();

        if (checkOutAt <= visit.checkInAt) {
            return res.status(400).json({
                success: false,
                message: "Invalid check-out time.",
            });
        }

        const durationMinutes = Math.round(
            (checkOutAt - visit.checkInAt) / 60000
        );

        visit.checkOutAt = checkOutAt;
        visit.durationMinutes = durationMinutes;
        visit.serviceReport = serviceReport.trim();
        visit.status = "awaiting_confirmation";

        await visit.save();

        return res.status(200).json({
            success: true,
            message: "Check-out successful. Waiting for customer confirmation.",
            visit,
        });

    } catch (error) {
        console.error("Caregiver Check-out Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to check out.",
        });
    }
};


// Customer or Accepted Family Member Confirms Visit
const confirmVisit = async (req, res) => {
    try {
        const { visitId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(visitId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid visit ID.",
            });
        }

        const visit = await CaregiverVisit.findOne({
            _id: visitId,
            status: "awaiting_confirmation",
        });

        if (!visit) {
            return res.status(404).json({
                success: false,
                message: "Visit awaiting confirmation not found.",
            });
        }

        const booking = await CaregiverBooking.findById(
            visit.booking
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found.",
            });
        }

        const isCustomer =
            visit.customer.toString() === req.user._id.toString();

        let isAuthorizedFamilyMember = false;

        if (!isCustomer) {
            const parentLink = await ParentLink.findOne({
                familyMember: req.user._id,
                parent: booking.careRecipient,
                status: "accepted",
            });

            isAuthorizedFamilyMember = !!parentLink;
        }

        if (!isCustomer && !isAuthorizedFamilyMember) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to confirm this visit.",
            });
        }

        // Atomic confirmation prevents two simultaneous confirmations
        const confirmedVisit = await CaregiverVisit.findOneAndUpdate(
            {
                _id: visitId,
                status: "awaiting_confirmation",
            },
            {
                $set: {
                    status: "confirmed",
                    confirmedBy: req.user._id,
                    confirmedAt: new Date(),
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        );

        if (!confirmedVisit) {
            return res.status(409).json({
                success: false,
                message: "Visit has already been processed.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Visit confirmed successfully.",
            visit: confirmedVisit,
        });

    } catch (error) {
        console.error("Confirm Visit Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to confirm visit.",
        });
    }
};


// Get Visits for a Booking
const getBookingVisits = async (req, res) => {
    try {
        const { bookingId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID.",
            });
        }

        const booking = await CaregiverBooking.findById(bookingId);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found.",
            });
        }

        const caregiver = await Caregiver.findOne({
            user: req.user._id,
        });

        const isCustomer =
            booking.customer.toString() === req.user._id.toString();

        const isCaregiver =
            caregiver &&
            booking.caregiver.toString() === caregiver._id.toString();

        let isAuthorizedFamilyMember = false;

        if (!isCustomer && !isCaregiver) {
            const parentLink = await ParentLink.findOne({
                familyMember: req.user._id,
                parent: booking.careRecipient,
                status: "accepted",
            });

            isAuthorizedFamilyMember = !!parentLink;
        }

        if (
            !isCustomer &&
            !isCaregiver &&
            !isAuthorizedFamilyMember
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view these visits.",
            });
        }

        const visits = await CaregiverVisit.find({
            booking: booking._id,
        })
            .populate("caregiver", "user")
            .populate("confirmedBy", "name email")
            .sort({ checkInAt: 1 });

        return res.status(200).json({
            success: true,
            count: visits.length,
            visits,
        });

    } catch (error) {
        console.error("Get Booking Visits Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch booking visits.",
        });
    }
};


module.exports = {
    checkIn,
    checkOut,
    confirmVisit,
    getBookingVisits,
};

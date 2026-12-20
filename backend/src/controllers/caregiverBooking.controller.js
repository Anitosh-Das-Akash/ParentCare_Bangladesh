const mongoose = require("mongoose");

const CaregiverBooking = require("../models/caregiverBooking.model");
const Caregiver = require("../models/caregiver.model");
const ParentLink = require("../models/parentLink.model");
const CaregiverVisit = require("../models/caregiverVisit.model");

// Allowed booking types and matching rate units
const bookingRateUnits = {
    hourly: "hour",
    daily: "day",
    weekly: "week",
    monthly: "month",
    custom: "custom",
};

const {
    normalizeBookingDate,
    getInclusiveDays,
    calculateEstimatedTotal,
} = require("../utils/bookingPricing");

// Check whether a booking has unfinished visits
const hasUnfinishedVisits = async (bookingId) => {
    return CaregiverVisit.exists({
        booking: bookingId,
        status: {
            $in: [
                "checked_in",
                "awaiting_confirmation",
                "disputed",
            ],
        },
    });
};


// 1. Create Caregiver Booking Request

const createCaregiverBooking = async (req, res) => {
    try {
        const {
            careRecipient,
            caregiver,
            bookingType,
            startDate,
            endDate,
            hoursPerDay,
            serviceAddress,
            careNotes,
        } = req.body;

        // Validate required fields
        if (
            !careRecipient ||
            !caregiver ||
            !bookingType ||
            !startDate ||
            !endDate ||
            !serviceAddress
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required booking information.",
            });
        }

        // Validate service address
        if (
            typeof serviceAddress !== "string" ||
            !serviceAddress.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid service address.",
            });
        }

        // Validate care notes
        if (
            careNotes !== undefined &&
            typeof careNotes !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Care notes must be text.",
            });
        }

        // Validate ObjectIds
        if (
            !isValidObjectId(careRecipient) ||
            !isValidObjectId(caregiver)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid care recipient or caregiver ID.",
            });
        }

        // Validate booking type
        if (
            !Object.prototype.hasOwnProperty.call(
                bookingRateUnits,
                bookingType
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking type.",
            });
        }

        // Custom booking requires separate admin pricing approval
        if (bookingType === "custom") {
            return res.status(400).json({
                success: false,
                message: "Custom bookings require admin pricing and approval. This option is not available yet.",
            });
        }

        // Validate booking dates
        const bookingStart = normalizeBookingDate(startDate);
        const bookingEnd = normalizeBookingDate(endDate);

        // Same-day bookings are allowed.
        if (
            !bookingStart ||
            !bookingEnd ||
            bookingEnd < bookingStart
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid booking dates. End date cannot be before start date.",
            });
        }

        // Validate hourly booking hours
        let selectedHoursPerDay = null;

        if (bookingType === "hourly") {
            if (
                typeof hoursPerDay !== "number" ||
                !Number.isFinite(hoursPerDay) ||
                hoursPerDay < 1 ||
                hoursPerDay > 24
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide valid working hours.",
                });
            }

            selectedHoursPerDay = hoursPerDay;
        }

        // Check caregiver profile
        const caregiverProfile = await Caregiver.findById(caregiver);

        if (!caregiverProfile) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        // Check caregiver verification
        if (caregiverProfile.verificationStatus !== "approved") {
            return res.status(403).json({
                success: false,
                message: "This caregiver is not verified yet.",
            });
        }

        // Check caregiver availability
        if (!caregiverProfile.isAvailable) {
            return res.status(400).json({
                success: false,
                message: "This caregiver is currently unavailable.",
            });
        }

        // Check whether customer is booking for themselves
        const isSelf =
            careRecipient.toString() === req.user._id.toString();

        let hasAcceptedLink = false;

        // Check accepted ParentLink authorization
        if (!isSelf) {
            hasAcceptedLink = await ParentLink.exists({
                familyMember: req.user._id,
                parent: careRecipient,
                status: "accepted",
            });
        }

        if (!isSelf && !hasAcceptedLink) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to book care for this person.",
            });
        }

        // Get admin-approved rate from caregiver profile
        const agreedRate = caregiverProfile.rates?.[bookingType];

        if (
            typeof agreedRate !== "number" ||
            !Number.isFinite(agreedRate) ||
            agreedRate <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: `Admin-approved ${bookingType} rate is not available for this caregiver.`,
            });
        }

        // Rate unit is determined by backend
        const rateUnit = bookingRateUnits[bookingType];

        // Calculate estimated total on the server
        const estimatedTotal = calculateEstimatedTotal({
            bookingType,
            rate: agreedRate,
            startDate: bookingStart,
            endDate: bookingEnd,
            hoursPerDay: selectedHoursPerDay,
        });

        if (
            !Number.isFinite(estimatedTotal) ||
            estimatedTotal <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Unable to calculate booking price.",
            });
        }

        // Create booking using server-controlled pricing
        const booking = await CaregiverBooking.create({
            customer: req.user._id,
            careRecipient,
            caregiver,
            bookingType,
            startDate: bookingStart,
            endDate: bookingEnd,
            hoursPerDay: selectedHoursPerDay,
            agreedRate,
            rateUnit,
            estimatedTotal,
            currency: "BDT",
            serviceAddress: serviceAddress.trim(),
            careNotes: careNotes?.trim() || "",
        });

        return res.status(201).json({
            success: true,
            message: "Caregiver booking request created successfully.",
            booking,
        });

    } catch (error) {
        console.error("Create Caregiver Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create caregiver booking.",
        });
    }
};


// 2. Get My Caregiver Bookings

const getMyCaregiverBookings = async (req, res) => {
    try {
        const caregiverProfile = await Caregiver.findOne({
            user: req.user._id,
        });

        const conditions = [
            { customer: req.user._id },
        ];

        if (caregiverProfile) {
            conditions.push({
                caregiver: caregiverProfile._id,
            });
        }

        const bookings = await CaregiverBooking.find({
            $or: conditions,
        })
            .populate("customer", "name email phone")
            .populate("careRecipient", "name email phone")
            .populate({
                path: "caregiver",
                populate: {
                    path: "user",
                    select: "name email phone",
                },
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: bookings.length,
            bookings,
        });

    } catch (error) {
        console.error("Get Caregiver Bookings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch caregiver bookings.",
        });
    }
};


// 3. Respond to Booking Request

const respondToCaregiverBooking = async (req, res) => {
    try {
        const { bookingId } = req.params;
        const { action } = req.body;

        if (!isValidObjectId(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID.",
            });
        }

        if (!["accept", "reject"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking action.",
            });
        }

        const caregiverProfile = await Caregiver.findOne({
            user: req.user._id,
        });

        if (!caregiverProfile) {
            return res.status(403).json({
                success: false,
                message: "Only caregivers can respond to booking requests.",
            });
        }

        const booking = await CaregiverBooking.findOneAndUpdate(
            {
                _id: bookingId,
                caregiver: caregiverProfile._id,
                status: "requested",
            },
            {
                $set: {
                    status: action === "accept" ? "accepted" : "rejected",
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking request not found or already processed.",
            });
        }

        return res.status(200).json({
            success: true,
            message: `Booking request ${action}ed successfully.`,
            booking,
        });

    } catch (error) {
        console.error("Respond to Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to respond to booking request.",
        });
    }
};


// 4. Start Caregiver Booking Service

const startCaregiverBooking = async (req, res) => {
    try {
        const { bookingId } = req.params;

        if (!isValidObjectId(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID.",
            });
        }

        const caregiverProfile = await Caregiver.findOne({
            user: req.user._id,
        });

        if (!caregiverProfile) {
            return res.status(403).json({
                success: false,
                message: "Only caregivers can start a service.",
            });
        }

        const booking = await CaregiverBooking.findOneAndUpdate(
            {
                _id: bookingId,
                caregiver: caregiverProfile._id,
                status: "accepted",
            },
            {
                $set: {
                    status: "in_progress",
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found or cannot be started.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Caregiver service started successfully.",
            booking,
        });

    } catch (error) {
        console.error("Start Caregiver Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to start caregiver service.",
        });
    }
};


// 5. Complete Caregiver Booking Service

const completeCaregiverBooking = async (req, res) => {
    try {
        const { bookingId } = req.params;

        if (!isValidObjectId(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID.",
            });
        }

        const caregiverProfile = await Caregiver.findOne({
            user: req.user._id,
        });

        if (!caregiverProfile) {
            return res.status(403).json({
                success: false,
                message: "Only caregivers can complete a service.",
            });
        }

        const hasPendingVisits = await hasUnfinishedVisits(bookingId);

        if (hasPendingVisits) {
            return res.status(400).json({
                success: false,
                message: "Please resolve all unfinished visits before completing this booking.",
            });
        }

        const booking = await CaregiverBooking.findOneAndUpdate(
            {
                _id: bookingId,
                caregiver: caregiverProfile._id,
                status: "in_progress",
            },
            {
                $set: {
                    status: "awaiting_confirmation",
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found or is not in progress.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Service finished. Waiting for customer confirmation.",
            booking,
        });

    } catch (error) {
        console.error("Complete Caregiver Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to complete caregiver service.",
        });
    }
};


// 6. Confirm Booking
// Invoice generation is handled separately through confirmed visits.

const confirmCaregiverBooking = async (req, res) => {
    try {
        const { bookingId } = req.params;

        if (!isValidObjectId(bookingId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID.",
            });
        }

        const existingBooking = await CaregiverBooking.findById(bookingId);

        if (!existingBooking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found.",
            });
        }

        // Check customer authorization
        const isCustomer =
            existingBooking.customer.toString() ===
            req.user._id.toString();

        let isAuthorizedFamilyMember = false;

        // Check accepted ParentLink authorization
        if (!isCustomer) {
            isAuthorizedFamilyMember = await ParentLink.exists({
                familyMember: req.user._id,
                parent: existingBooking.careRecipient,
                status: "accepted",
            });
        }

        if (!isCustomer && !isAuthorizedFamilyMember) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to confirm this booking.",
            });
        }

        // Check booking status
        if (existingBooking.status !== "awaiting_confirmation") {
            return res.status(400).json({
                success: false,
                message: "This booking is not waiting for confirmation.",
            });
        }

        // Check unfinished visits
        const hasPendingVisits = await hasUnfinishedVisits(bookingId);

        if (hasPendingVisits) {
            return res.status(400).json({
                success: false,
                message: "All visits must be confirmed or resolved before confirming this booking.",
            });
        }

        // Confirm booking
        const booking = await CaregiverBooking.findOneAndUpdate(
            {
                _id: bookingId,
                customer: existingBooking.customer,
                status: "awaiting_confirmation",
            },
            {
                $set: {
                    status: "completed",
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        );

        if (!booking) {
            return res.status(409).json({
                success: false,
                message: "Booking has already been confirmed or changed.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking confirmed successfully. Invoice will be generated through the visit billing system.",
            booking,
        });

    } catch (error) {
        console.error("Confirm Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to confirm booking.",
        });
    }
};


// Export Controllers

module.exports = {
    normalizeBookingDate,
    getInclusiveDays,
    calculateEstimatedTotal,
    createCaregiverBooking,
    getMyCaregiverBookings,
    respondToCaregiverBooking,
    startCaregiverBooking,
    completeCaregiverBooking,
    confirmCaregiverBooking,
};
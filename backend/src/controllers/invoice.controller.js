const mongoose = require("mongoose");

const Invoice = require("../models/invoice.model");
const Caregiver = require("../models/caregiver.model");
const CaregiverBooking = require("../models/caregiverBooking.model");
const ParentLink = require("../models/parentLink.model");

const {
    createHourlyInvoice,
    createDailyInvoice,
    createWeeklyInvoice,
    createMonthlyInvoice,
} = require("../services/invoiceCalculation.service");


// Shared authorization for invoice creation
const authorizeInvoiceCreation = async (booking, userId) => {
    const isCustomer =
        booking.customer.toString() === userId.toString();

    if (isCustomer) {
        return true;
    }

    const parentLink = await ParentLink.findOne({
        familyMember: userId,
        parent: booking.careRecipient,
        status: "accepted",
    });

    return Boolean(parentLink);
};


// Shared invoice creation error handler
const handleInvoiceCreationError = (res, error, billingType) => {
    console.error(
        `Create ${billingType} Invoice Error:`,
        error
    );

    if (
        error.code === "WEEKLY_BILLING_REVIEW_REQUIRED" ||
        error.code === "MONTHLY_BILLING_REVIEW_REQUIRED"
    ) {
        return res.status(409).json({
            success: false,
            requiresReview: true,
            message: error.message,
            incompleteDates: error.incompleteDates || [],
        });
    }

    if (
        error.message?.includes("already been invoiced") ||
        error.message?.includes("billing period has not ended")
    ) {
        return res.status(409).json({
            success: false,
            message: error.message,
        });
    }

    const validationMessages = [
        "Invalid",
        "No uninvoiced confirmed visits",
        "No service visits",
        "No completed",
        "No confirmed",
        "No uninvoiced",
        "Invalid invoice",
        "Invalid confirmed visit",
    ];

    const isValidationError = validationMessages.some(
        (message) => error.message?.includes(message)
    );

    if (isValidationError) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }

    return res.status(500).json({
        success: false,
        message: `Failed to create ${billingType.toLowerCase()} invoice.`,
    });
};


// Shared booking validation and authorization
const getAuthorizedBooking = async (
    bookingId,
    userId,
    expectedType
) => {
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        return {
            error: {
                status: 400,
                message: "Invalid booking ID.",
            },
        };
    }

    const booking = await CaregiverBooking.findById(bookingId);

    if (!booking) {
        return {
            error: {
                status: 404,
                message: "Booking not found.",
            },
        };
    }

    if (booking.bookingType !== expectedType) {
        return {
            error: {
                status: 400,
                message: `This API only supports ${expectedType} bookings.`,
            },
        };
    }

    const isAuthorized = await authorizeInvoiceCreation(
        booking,
        userId
    );

    if (!isAuthorized) {
        return {
            error: {
                status: 403,
                message: "You are not authorized to create this invoice.",
            },
        };
    }

    return { booking };
};


// Create Hourly Invoice
const createHourlyInvoiceController = async (req, res) => {
    try {
        const { bookingId } = req.params;

        const result = await getAuthorizedBooking(
            bookingId,
            req.user._id,
            "hourly"
        );

        if (result.error) {
            return res.status(result.error.status).json({
                success: false,
                message: result.error.message,
            });
        }

        const invoiceResult = await createHourlyInvoice(
            result.booking
        );

        return res.status(201).json({
            success: true,
            message: "Hourly invoice created successfully.",
            invoice: invoiceResult.invoice,
            billingSummary: {
                totalMinutes: invoiceResult.totalMinutes,
                totalHours: invoiceResult.totalHours,
                subtotal: invoiceResult.invoice.subtotal,
                currency: invoiceResult.invoice.currency,
            },
        });

    } catch (error) {
        return handleInvoiceCreationError(res, error, "Hourly");
    }
};


// Create Daily Invoice
const createDailyInvoiceController = async (req, res) => {
    try {
        const { bookingId } = req.params;

        const result = await getAuthorizedBooking(
            bookingId,
            req.user._id,
            "daily"
        );

        if (result.error) {
            return res.status(result.error.status).json({
                success: false,
                message: result.error.message,
            });
        }

        const invoiceResult = await createDailyInvoice(
            result.booking
        );

        return res.status(201).json({
            success: true,
            message: "Daily invoice created successfully.",
            invoice: invoiceResult.invoice,
            billingSummary: {
                completedDays: invoiceResult.completedDays,
                serviceDates: invoiceResult.serviceDates,
                subtotal: invoiceResult.invoice.subtotal,
                currency: invoiceResult.invoice.currency,
            },
        });

    } catch (error) {
        return handleInvoiceCreationError(res, error, "Daily");
    }
};


// Create Weekly Invoice
const createWeeklyInvoiceController = async (req, res) => {
    try {
        const { bookingId } = req.params;

        const result = await getAuthorizedBooking(
            bookingId,
            req.user._id,
            "weekly"
        );

        if (result.error) {
            return res.status(result.error.status).json({
                success: false,
                message: result.error.message,
            });
        }

        const invoiceResult = await createWeeklyInvoice(
            result.booking
        );

        return res.status(201).json({
            success: true,
            message: "Weekly invoice created successfully.",
            invoice: invoiceResult.invoice,
            billingSummary: {
                completedDays: invoiceResult.completedDays,
                serviceDates: invoiceResult.serviceDates,
                dailyRate: invoiceResult.dailyRate,
                subtotal: invoiceResult.invoice.subtotal,
                isPartialPeriod: invoiceResult.isPartialPeriod,
                currency: invoiceResult.invoice.currency,
            },
        });

    } catch (error) {
        return handleInvoiceCreationError(res, error, "Weekly");
    }
};


// Create Monthly Invoice
const createMonthlyInvoiceController = async (req, res) => {
    try {
        const { bookingId } = req.params;

        const result = await getAuthorizedBooking(
            bookingId,
            req.user._id,
            "monthly"
        );

        if (result.error) {
            return res.status(result.error.status).json({
                success: false,
                message: result.error.message,
            });
        }

        const invoiceResult = await createMonthlyInvoice(
            result.booking
        );

        return res.status(201).json({
            success: true,
            message: "Monthly invoice created successfully.",
            invoice: invoiceResult.invoice,
            billingSummary: {
                billingType: invoiceResult.billingType,
                completedDays: invoiceResult.completedDays,
                serviceDates: invoiceResult.serviceDates,
                dailyRate: invoiceResult.dailyRate,
                periodStart: invoiceResult.invoice.periodStart,
                periodEnd: invoiceResult.invoice.periodEnd,
                subtotal: invoiceResult.invoice.subtotal,
                currency: invoiceResult.invoice.currency,
            },
        });

    } catch (error) {
        return handleInvoiceCreationError(res, error, "Monthly");
    }
};


// Get Customer and Linked Family Member Invoices
const getMyInvoices = async (req, res) => {
    try {
        // Find all accepted ParentLinks for this family member
        const parentLinks = await ParentLink.find({
            familyMember: req.user._id,
            status: "accepted",
        }).select("parent");

        const parentIds = parentLinks.map(
            (link) => link.parent
        );

        // Find bookings belonging to linked parents
        const accessibleBookings = parentIds.length
            ? await CaregiverBooking.find({
                careRecipient: { $in: parentIds },
            }).select("_id")
            : [];

        const accessibleBookingIds = accessibleBookings.map(
            (booking) => booking._id
        );

        // Customer can see own invoices.
        // Family member can also see invoices of linked parents.
        const invoices = await Invoice.find({
            $or: [
                { customer: req.user._id },
                { booking: { $in: accessibleBookingIds } },
            ],
        })
            .populate({
                path: "booking",
                populate: {
                    path: "careRecipient",
                    select: "name email phone",
                },
            })
            .populate("customer", "name email phone")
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
            count: invoices.length,
            invoices,
        });

    } catch (error) {
        console.error("Get My Invoices Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch invoices.",
        });
    }
};


// Get Caregiver Invoices
const getMyCaregiverInvoices = async (req, res) => {
    try {
        const caregiverProfile = await Caregiver.findOne({
            user: req.user._id,
        });

        if (!caregiverProfile) {
            return res.status(404).json({
                success: false,
                message: "Caregiver profile not found.",
            });
        }

        const invoices = await Invoice.find({
            caregiver: caregiverProfile._id,
        })
            .populate("booking")
            .populate("customer", "name email phone")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: invoices.length,
            invoices,
        });

    } catch (error) {
        console.error("Get Caregiver Invoices Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch caregiver invoices.",
        });
    }
};


// Get Invoice Details
const getInvoiceDetails = async (req, res) => {
    try {
        const { invoiceId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID.",
            });
        }

        const invoice = await Invoice.findById(invoiceId)
            .populate("customer", "name email phone")
            .populate({
                path: "booking",
                populate: {
                    path: "careRecipient",
                    select: "name email phone",
                },
            })
            .populate({
                path: "caregiver",
                populate: {
                    path: "user",
                    select: "name email phone",
                },
            });

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Invoice not found.",
            });
        }

        // Customer authorization
        const isCustomer =
            invoice.customer?._id?.toString() ===
            req.user._id.toString();

        // Caregiver authorization
        const caregiverUserId =
            invoice.caregiver?.user?._id?.toString();

        const isCaregiver =
            caregiverUserId === req.user._id.toString();

        // Accepted family member authorization
        const careRecipientId =
            invoice.booking?.careRecipient?._id?.toString() ||
            invoice.booking?.careRecipient?.toString();

        let isAuthorizedFamilyMember = false;

        if (careRecipientId) {
            const parentLink = await ParentLink.findOne({
                familyMember: req.user._id,
                parent: careRecipientId,
                status: "accepted",
            });

            isAuthorizedFamilyMember = Boolean(parentLink);
        }

        if (
            !isCustomer &&
            !isCaregiver &&
            !isAuthorizedFamilyMember
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view this invoice.",
            });
        }

        return res.status(200).json({
            success: true,
            invoice,
        });

    } catch (error) {
        console.error("Get Invoice Details Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch invoice details.",
        });
    }
};


module.exports = {
    createHourlyInvoiceController,
    createDailyInvoiceController,
    createWeeklyInvoiceController,
    createMonthlyInvoiceController,
    getMyInvoices,
    getMyCaregiverInvoices,
    getInvoiceDetails,
};
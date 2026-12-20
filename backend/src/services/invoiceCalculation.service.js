const CaregiverVisit = require("../models/caregiverVisit.model");
const Invoice = require("../models/invoice.model");

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;


// Get service date according to Bangladesh time
const getDhakaServiceDate = (date) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);

    const values = {};

    parts.forEach((part) => {
        if (part.type !== "literal") {
            values[part.type] = part.value;
        }
    });

    return `${values.year}-${values.month}-${values.day}`;
};


// Add calendar days to a YYYY-MM-DD date
const addDaysToDateKey = (dateKey, days) => {
    const [year, month, day] = dateKey.split("-").map(Number);

    const date = new Date(
        Date.UTC(year, month - 1, day + days)
    );

    return [
        date.getUTCFullYear(),
        String(date.getUTCMonth() + 1).padStart(2, "0"),
        String(date.getUTCDate()).padStart(2, "0"),
    ].join("-");
};


// Convert Bangladesh midnight to UTC Date
const dhakaMidnightToUTC = (dateKey) => {
    const [year, month, day] = dateKey.split("-").map(Number);

    return new Date(
        Date.UTC(year, month - 1, day) - DHAKA_OFFSET_MS
    );
};


// Calculate inclusive number of calendar days
const getDaysBetween = (startKey, endKey) => {
    const [startYear, startMonth, startDay] =
        startKey.split("-").map(Number);

    const [endYear, endMonth, endDay] =
        endKey.split("-").map(Number);

    const start = Date.UTC(
        startYear,
        startMonth - 1,
        startDay
    );

    const end = Date.UTC(
        endYear,
        endMonth - 1,
        endDay
    );

    return Math.floor((end - start) / DAY_MS) + 1;
};


// Get booking's inclusive date range in Bangladesh time
const getBookingDateRange = (booking) => {
    const startKey = getDhakaServiceDate(booking.startDate);
    const endKey = getDhakaServiceDate(booking.endDate);

    if (endKey < startKey) {
        throw new Error("Invalid booking date range.");
    }

    return {
        startKey,
        endKey,
        start: dhakaMidnightToUTC(startKey),
        endExclusive: dhakaMidnightToUTC(
            addDaysToDateKey(endKey, 1)
        ),
        totalDays: getDaysBetween(startKey, endKey),
    };
};


// Validate admin-approved booking rate
const validateBookingRate = (booking, expectedType, expectedUnit) => {
    if (!booking || booking.bookingType !== expectedType) {
        throw new Error(`Invalid ${expectedType} booking.`);
    }

    if (
        booking.rateUnit !== expectedUnit ||
        typeof booking.agreedRate !== "number" ||
        !Number.isFinite(booking.agreedRate) ||
        booking.agreedRate <= 0
    ) {
        throw new Error(`Invalid ${expectedType} rate.`);
    }
};


// Check whether a visit is fully completed and billable
const isBillableVisit = (visit) => {
    return (
        visit.status === "confirmed" &&
        !visit.invoice &&
        visit.checkOutAt &&
        Number.isFinite(visit.durationMinutes) &&
        visit.durationMinutes > 0
    );
};


// Get period start and end dates for weekly/monthly billing
const getBillingPeriod = (
    bookingStartKey,
    totalBookingDays,
    periodIndex
) => {
    const offset = periodIndex * 7;

    const periodStartKey = addDaysToDateKey(
        bookingStartKey,
        offset
    );

    const remainingDays = totalBookingDays - offset;
    const periodLength = Math.min(7, remainingDays);

    const periodEndKey = addDaysToDateKey(
        periodStartKey,
        periodLength
    );

    return {
        periodStartKey,
        periodEndKey,
        periodLength,
        periodStart: dhakaMidnightToUTC(periodStartKey),
        periodEnd: dhakaMidnightToUTC(periodEndKey),
    };
};


// Group visits according to Bangladesh service date
const groupVisitsByServiceDate = (visits) => {
    const visitsByDate = new Map();

    for (const visit of visits) {
        const serviceDate = getDhakaServiceDate(
            visit.checkInAt
        );

        if (!visitsByDate.has(serviceDate)) {
            visitsByDate.set(serviceDate, []);
        }

        visitsByDate.get(serviceDate).push(visit);
    }

    return visitsByDate;
};


// Get completed and billable service days
const getCompletedServiceDays = (visitsByDate) => {
    const completedDays = [];
    const incompleteDates = [];

    for (const [serviceDate, visits] of visitsByDate) {
        const isCompletedDay = visits.every(
            (visit) => isBillableVisit(visit)
        );

        if (isCompletedDay) {
            completedDays.push({
                serviceDate,
                visits,
            });
        } else {
            incompleteDates.push(serviceDate);
        }
    }

    return {
        completedDays,
        incompleteDates,
    };
};


// Create review error for incomplete or disputed service days
const createBillingReviewError = (
    billingType,
    incompleteDates
) => {
    const error = new Error(
        `${billingType} invoice requires review. Some service days are incomplete, disputed, or already invoiced.`
    );

    error.code = `${billingType.toUpperCase()}_BILLING_REVIEW_REQUIRED`;
    error.incompleteDates = incompleteDates;

    return error;
};


// Calculate invoice from confirmed hourly visits
const calculateHourlyInvoice = async (booking) => {
    validateBookingRate(booking, "hourly", "hour");

    const dateRange = getBookingDateRange(booking);

    const visits = await CaregiverVisit.find({
        booking: booking._id,
        status: "confirmed",
        invoice: null,
        checkInAt: {
            $gte: dateRange.start,
            $lt: dateRange.endExclusive,
        },
    }).sort({ checkInAt: 1 });

    if (visits.length === 0) {
        throw new Error("No uninvoiced confirmed visits found.");
    }

    const totalMinutes = visits.reduce((total, visit) => {
        if (
            !visit.checkOutAt ||
            !Number.isFinite(visit.durationMinutes) ||
            visit.durationMinutes <= 0
        ) {
            throw new Error("Invalid confirmed visit duration.");
        }

        return total + visit.durationMinutes;
    }, 0);

    const subtotal = Number(
        ((totalMinutes / 60) * booking.agreedRate).toFixed(2)
    );

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
        throw new Error("Invalid invoice subtotal.");
    }

    return {
        visits,
        totalMinutes,
        subtotal,
        periodStart: visits[0].checkInAt,
        periodEnd: visits.reduce(
            (latest, visit) =>
                visit.checkOutAt > latest
                    ? visit.checkOutAt
                    : latest,
            visits[0].checkOutAt
        ),
    };
};


// Calculate invoice from confirmed daily service days
const calculateDailyInvoice = async (booking) => {
    validateBookingRate(booking, "daily", "day");

    const dateRange = getBookingDateRange(booking);

    const allVisits = await CaregiverVisit.find({
        booking: booking._id,
        checkInAt: {
            $gte: dateRange.start,
            $lt: dateRange.endExclusive,
        },
    }).sort({ checkInAt: 1 });

    if (allVisits.length === 0) {
        throw new Error("No service visits found.");
    }

    const visitsByDate = groupVisitsByServiceDate(allVisits);

    const {
        completedDays,
    } = getCompletedServiceDays(visitsByDate);

    if (completedDays.length === 0) {
        throw new Error(
            "No completed, confirmed, uninvoiced service days found."
        );
    }

    const billableVisits = completedDays.flatMap(
        (day) => day.visits
    );

    const subtotal = Number(
        (completedDays.length * booking.agreedRate).toFixed(2)
    );

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
        throw new Error("Invalid daily invoice subtotal.");
    }

    const periodStart = billableVisits.reduce(
        (earliest, visit) =>
            visit.checkInAt < earliest
                ? visit.checkInAt
                : earliest,
        billableVisits[0].checkInAt
    );

    const periodEnd = billableVisits.reduce(
        (latest, visit) =>
            visit.checkOutAt > latest
                ? visit.checkOutAt
                : latest,
        billableVisits[0].checkOutAt
    );

    return {
        visits: billableVisits,
        completedDays: completedDays.length,
        serviceDates: completedDays.map(
            (day) => day.serviceDate
        ),
        subtotal,
        periodStart,
        periodEnd,
    };
};


// Calculate invoice from confirmed weekly service days
const calculateWeeklyInvoice = async (booking) => {
    validateBookingRate(booking, "weekly", "week");

    const dateRange = getBookingDateRange(booking);

    const {
        startKey: bookingStartKey,
        totalDays: totalBookingDays,
    } = dateRange;

    const totalPeriods = Math.ceil(totalBookingDays / 7);

    const existingInvoices = await Invoice.find({
        booking: booking._id,
        billingType: "weekly",
    }).select("periodStart");

    const invoicedPeriodStarts = new Set(
        existingInvoices.map((invoice) =>
            getDhakaServiceDate(invoice.periodStart)
        )
    );

    let selectedPeriod = null;

    for (let index = 0; index < totalPeriods; index++) {
        const period = getBillingPeriod(
            bookingStartKey,
            totalBookingDays,
            index
        );

        if (invoicedPeriodStarts.has(period.periodStartKey)) {
            continue;
        }

        selectedPeriod = period;
        break;
    }

    if (!selectedPeriod) {
        throw new Error(
            "No uninvoiced weekly billing period found."
        );
    }

    const {
        periodStartKey,
        periodEndKey,
        periodLength,
        periodStart,
        periodEnd,
    } = selectedPeriod;

    const todayKey = getDhakaServiceDate(new Date());

    if (todayKey < periodEndKey) {
        throw new Error(
            "The weekly billing period has not ended yet."
        );
    }

    const periodVisits = await CaregiverVisit.find({
        booking: booking._id,
        checkInAt: {
            $gte: periodStart,
            $lt: periodEnd,
        },
    }).sort({ checkInAt: 1 });

    if (periodVisits.length === 0) {
        throw new Error(
            "No service visits found in this weekly billing period."
        );
    }

    const visitsByDate = groupVisitsByServiceDate(periodVisits);

    const {
        completedDays,
        incompleteDates,
    } = getCompletedServiceDays(visitsByDate);

    if (completedDays.length === 0) {
        if (incompleteDates.length > 0) {
            throw createBillingReviewError(
                "Weekly",
                incompleteDates
            );
        }

        throw new Error(
            "No completed, confirmed weekly service days found."
        );
    }

    const billableVisits = completedDays.flatMap(
        (day) => day.visits
    );

    // Fixed weekly daily rate: Admin weekly rate / 7
    const dailyRate = booking.agreedRate / 7;

    // Charge only completed and confirmed service days
    const subtotal = Number(
        (completedDays.length * dailyRate).toFixed(2)
    );

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
        throw new Error("Invalid weekly invoice subtotal.");
    }

    return {
        visits: billableVisits,
        completedDays: completedDays.length,
        serviceDates: completedDays.map(
            (day) => day.serviceDate
        ),
        incompleteDates,
        dailyRate: Number(dailyRate.toFixed(2)),
        subtotal,
        periodStart,
        periodEnd,
        periodStartKey,
        periodEndKey,
        isPartialPeriod: periodLength < 7,
    };
};


// Calculate invoice from confirmed monthly service days
const calculateMonthlyInvoice = async (booking) => {
    validateBookingRate(booking, "monthly", "month");

    const dateRange = getBookingDateRange(booking);

    const {
        startKey: bookingStartKey,
        totalDays: totalBookingDays,
    } = dateRange;

    const totalPeriods = Math.ceil(totalBookingDays / 7);

    const existingInvoices = await Invoice.find({
        booking: booking._id,
        billingType: {
            $in: ["monthly", "final_settlement"],
        },
    }).select("periodStart periodEnd");

    const invoicedPeriods = new Set(
        existingInvoices.map((invoice) =>
            `${getDhakaServiceDate(invoice.periodStart)}_${getDhakaServiceDate(invoice.periodEnd)}`
        )
    );

    const todayKey = getDhakaServiceDate(new Date());

    let selectedPeriod = null;

    // Monthly booking invoices are settled in seven-day periods.
    // The final period may contain fewer than seven days.
    for (let index = 0; index < totalPeriods; index++) {
        const period = getBillingPeriod(
            bookingStartKey,
            totalBookingDays,
            index
        );

        const periodKey =
            `${period.periodStartKey}_${period.periodEndKey}`;

        if (invoicedPeriods.has(periodKey)) {
            continue;
        }

        if (todayKey < period.periodEndKey) {
            throw new Error(
                "The monthly billing period has not ended yet."
            );
        }

        selectedPeriod = {
            ...period,
            billingType: period.periodLength < 7
                ? "final_settlement"
                : "monthly",
        };

        break;
    }

    if (!selectedPeriod) {
        throw new Error(
            "No uninvoiced monthly billing period found."
        );
    }

    const {
        periodStart,
        periodEnd,
        periodLength,
        billingType,
    } = selectedPeriod;

    const periodVisits = await CaregiverVisit.find({
        booking: booking._id,
        checkInAt: {
            $gte: periodStart,
            $lt: periodEnd,
        },
    }).sort({ checkInAt: 1 });

    if (periodVisits.length === 0) {
        throw new Error(
            "No service visits found in this monthly billing period."
        );
    }

    const visitsByDate = groupVisitsByServiceDate(periodVisits);

    const {
        completedDays,
        incompleteDates,
    } = getCompletedServiceDays(visitsByDate);

    if (completedDays.length === 0) {
        if (incompleteDates.length > 0) {
            throw createBillingReviewError(
                "Monthly",
                incompleteDates
            );
        }

        throw new Error(
            "No completed, confirmed monthly service days found."
        );
    }

    const billableVisits = completedDays.flatMap(
        (day) => day.visits
    );

    // Fixed monthly daily rate: Admin monthly rate / 30
    const dailyRate = booking.agreedRate / 30;

    // Charge only completed and confirmed service days
    const subtotal = Number(
        (completedDays.length * dailyRate).toFixed(2)
    );

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
        throw new Error("Invalid monthly invoice subtotal.");
    }

    return {
        visits: billableVisits,
        completedDays: completedDays.length,
        serviceDates: completedDays.map(
            (day) => day.serviceDate
        ),
        incompleteDates,
        dailyRate: Number(dailyRate.toFixed(2)),
        subtotal,
        periodStart,
        periodEnd,
        periodLength,
        billingType,
    };
};


// Common invoice amount calculation
const calculateInvoiceAmounts = (subtotal) => {
    const commissionRate = 0;

    const platformCommission = Number(
        (subtotal * commissionRate / 100).toFixed(2)
    );

    const caregiverPayout = Number(
        (subtotal - platformCommission).toFixed(2)
    );

    return {
        commissionRate,
        platformCommission,
        caregiverPayout,
    };
};


// Create invoice and claim its visits
const saveInvoiceWithVisits = async (
    booking,
    calculation,
    billingType
) => {
    const visitIds = calculation.visits.map(
        (visit) => visit._id
    );

    const {
        commissionRate,
        platformCommission,
        caregiverPayout,
    } = calculateInvoiceAmounts(calculation.subtotal);

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);

    const invoice = new Invoice({
        booking: booking._id,
        customer: booking.customer,
        caregiver: booking.caregiver,
        visits: visitIds,
        periodStart: calculation.periodStart,
        periodEnd: calculation.periodEnd,
        billingType,
        subtotal: calculation.subtotal,
        commissionRate,
        platformCommission,
        caregiverPayout,
        totalAmount: calculation.subtotal,
        currency: booking.currency || "BDT",
        dueDate,
    });

    // Claim visits before saving invoice to prevent duplicate billing.
    const claimResult = await CaregiverVisit.updateMany(
        {
            _id: { $in: visitIds },
            booking: booking._id,
            status: "confirmed",
            invoice: null,
            checkOutAt: { $ne: null },
            durationMinutes: { $gt: 0 },
        },
        {
            $set: {
                invoice: invoice._id,
            },
        }
    );

    if (claimResult.modifiedCount !== visitIds.length) {
        await CaregiverVisit.updateMany(
            {
                _id: { $in: visitIds },
                invoice: invoice._id,
            },
            {
                $set: { invoice: null },
            }
        );

        throw new Error(
            "Some visits have already been invoiced. Please retry."
        );
    }

    try {
        await invoice.save();

        return invoice;
    } catch (error) {
        // Release claimed visits if invoice saving fails.
        await CaregiverVisit.updateMany(
            {
                _id: { $in: visitIds },
                invoice: invoice._id,
            },
            {
                $set: { invoice: null },
            }
        );

        throw error;
    }
};


// Create hourly invoice
const createHourlyInvoice = async (booking) => {
    const calculation = await calculateHourlyInvoice(booking);

    const invoice = await saveInvoiceWithVisits(
        booking,
        calculation,
        "hourly"
    );

    return {
        invoice,
        totalMinutes: calculation.totalMinutes,
        totalHours: Number(
            (calculation.totalMinutes / 60).toFixed(2)
        ),
    };
};


// Create daily invoice
const createDailyInvoice = async (booking) => {
    const calculation = await calculateDailyInvoice(booking);

    const invoice = await saveInvoiceWithVisits(
        booking,
        calculation,
        "daily"
    );

    return {
        invoice,
        completedDays: calculation.completedDays,
        serviceDates: calculation.serviceDates,
    };
};


// Create weekly invoice
const createWeeklyInvoice = async (booking) => {
    const calculation = await calculateWeeklyInvoice(booking);

    const invoice = await saveInvoiceWithVisits(
        booking,
        calculation,
        "weekly"
    );

    return {
        invoice,
        completedDays: calculation.completedDays,
        serviceDates: calculation.serviceDates,
        dailyRate: calculation.dailyRate,
        subtotal: calculation.subtotal,
        isPartialPeriod: calculation.isPartialPeriod,
    };
};


// Create monthly invoice
const createMonthlyInvoice = async (booking) => {
    const calculation = await calculateMonthlyInvoice(booking);

    const invoice = await saveInvoiceWithVisits(
        booking,
        calculation,
        calculation.billingType
    );

    return {
        invoice,
        completedDays: calculation.completedDays,
        serviceDates: calculation.serviceDates,
        dailyRate: calculation.dailyRate,
        subtotal: calculation.subtotal,
        billingType: calculation.billingType,
    };
};


module.exports = {
    calculateHourlyInvoice,
    createHourlyInvoice,
    calculateDailyInvoice,
    createDailyInvoice,
    calculateWeeklyInvoice,
    createWeeklyInvoice,
    calculateMonthlyInvoice,
    createMonthlyInvoice,
};
const DAY_MS = 24 * 60 * 60 * 1000;

// Convert booking date to a consistent UTC calendar date.
const normalizeBookingDate = (value) => {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const date = new Date(`${value}T00:00:00.000Z`);
        return date.toISOString().slice(0, 10) === value ? date : null;
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;

    return new Date(Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate()
    ));
};

const getInclusiveDays = (startDate, endDate) => {
    if (!(startDate instanceof Date) || !(endDate instanceof Date)) return 0;
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return 0;
    if (endDate < startDate) return 0;
    return Math.floor((endDate.getTime() - startDate.getTime()) / DAY_MS) + 1;
};

// Rates are supplied by the backend from the Admin-approved caregiver profile.
const calculateEstimatedTotal = ({ bookingType, rate, startDate, endDate, hoursPerDay }) => {
    const totalDays = getInclusiveDays(startDate, endDate);
    const numericRate = Number(rate);
    if (!totalDays || !Number.isFinite(numericRate) || numericRate <= 0) return null;

    let total;
    switch (bookingType) {
        case "hourly": {
            const hours = Number(hoursPerDay);
            if (!Number.isFinite(hours) || hours <= 0) return null;
            total = totalDays * hours * numericRate;
            break;
        }
        case "daily":
            total = totalDays * numericRate;
            break;
        case "weekly":
            total = totalDays * (numericRate / 7);
            break;
        case "monthly":
            total = totalDays * (numericRate / 30);
            break;
        default:
            return null;
    }

    if (!Number.isFinite(total)) return null;
    return Math.round((total + Number.EPSILON) * 100) / 100;
};

module.exports = { normalizeBookingDate, getInclusiveDays, calculateEstimatedTotal };

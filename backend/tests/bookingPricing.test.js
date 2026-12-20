const test = require("node:test");
const assert = require("node:assert/strict");

const {
    normalizeBookingDate,
    getInclusiveDays,
    calculateEstimatedTotal,
} = require("../src/utils/bookingPricing");

test("booking date normalization accepts valid calendar dates", () => {
    const date = normalizeBookingDate("2027-01-01");
    assert.equal(date.toISOString(), "2027-01-01T00:00:00.000Z");
});

test("booking date normalization rejects impossible calendar dates", () => {
    assert.equal(normalizeBookingDate("2027-02-30"), null);
});

test("booking date range counts both start and end dates", () => {
    const start = normalizeBookingDate("2027-01-01");
    const sameDayEnd = normalizeBookingDate("2027-01-01");
    const twoDayEnd = normalizeBookingDate("2027-01-02");

    assert.equal(getInclusiveDays(start, sameDayEnd), 1);
    assert.equal(getInclusiveDays(start, twoDayEnd), 2);
});

test("hourly estimate uses days multiplied by hours and admin rate", () => {
    assert.equal(calculateEstimatedTotal({
        bookingType: "hourly",
        rate: 87.5,
        startDate: normalizeBookingDate("2027-01-01"),
        endDate: normalizeBookingDate("2027-01-01"),
        hoursPerDay: 8,
    }), 700);
});

test("daily estimate charges every inclusive calendar day", () => {
    assert.equal(calculateEstimatedTotal({
        bookingType: "daily",
        rate: 700,
        startDate: normalizeBookingDate("2027-01-01"),
        endDate: normalizeBookingDate("2027-01-02"),
    }), 1400);
});

test("weekly estimate prorates by a fixed seven-day basis", () => {
    assert.equal(calculateEstimatedTotal({
        bookingType: "weekly",
        rate: 4900,
        startDate: normalizeBookingDate("2027-01-01"),
        endDate: normalizeBookingDate("2027-01-08"),
    }), 5600);
});

test("monthly estimate prorates by a fixed thirty-day basis", () => {
    assert.equal(calculateEstimatedTotal({
        bookingType: "monthly",
        rate: 21000,
        startDate: normalizeBookingDate("2027-01-01"),
        endDate: normalizeBookingDate("2027-01-31"),
    }), 21700);
});


test("booking date range rejects an end date before the start date", () => {
    const start = normalizeBookingDate("2027-01-02");
    const end = normalizeBookingDate("2027-01-01");
    assert.equal(getInclusiveDays(start, end), 0);
    assert.equal(calculateEstimatedTotal({
        bookingType: "daily", rate: 500, startDate: start, endDate: end,
    }), null);
});

test("pricing rejects non-positive or invalid Admin rates", () => {
    const startDate = normalizeBookingDate("2027-01-01");
    const endDate = normalizeBookingDate("2027-01-01");
    assert.equal(calculateEstimatedTotal({ bookingType: "daily", rate: 0, startDate, endDate }), null);
    assert.equal(calculateEstimatedTotal({ bookingType: "daily", rate: "bad", startDate, endDate }), null);
});

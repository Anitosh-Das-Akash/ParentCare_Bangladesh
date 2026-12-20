
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/auth.middleware");

const {
    createHourlyInvoiceController,
    createDailyInvoiceController,
    createWeeklyInvoiceController,
    createMonthlyInvoiceController,
    getMyInvoices,
    getMyCaregiverInvoices,
    getInvoiceDetails,
} = require("../controllers/invoice.controller");


// Create invoices
router.post(
    "/hourly/:bookingId",
    authMiddleware,
    createHourlyInvoiceController
);

router.post(
    "/daily/:bookingId",
    authMiddleware,
    createDailyInvoiceController
);

router.post(
    "/weekly/:bookingId",
    authMiddleware,
    createWeeklyInvoiceController
);

router.post(
    "/monthly/:bookingId",
    authMiddleware,
    createMonthlyInvoiceController
);


// Get invoices
router.get(
    "/my-invoices",
    authMiddleware,
    getMyInvoices
);

router.get(
    "/caregiver/my-invoices",
    authMiddleware,
    getMyCaregiverInvoices
);

router.get(
    "/:invoiceId",
    authMiddleware,
    getInvoiceDetails
);

module.exports = router;


const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/auth.middleware");

const {
    createPaymentController,
    initializeSSLCommerzPaymentController,
} = require("../controllers/payment.controller");

const {
    sslcommerzSuccessCallback,
    sslcommerzFailCallback,
    sslcommerzCancelCallback,
    sslcommerzIPNCallback,
} = require("../controllers/sslcommerzCallback.controller");


// SSLCommerz Public Callbacks
router.post(
    "/sslcommerz/success",
    sslcommerzSuccessCallback
);

router.post(
    "/sslcommerz/fail",
    sslcommerzFailCallback
);

router.post(
    "/sslcommerz/cancel",
    sslcommerzCancelCallback
);

router.post(
    "/sslcommerz/ipn",
    sslcommerzIPNCallback
);


// Create General Payment Attempt
router.post(
    "/:invoiceId",
    authMiddleware,
    createPaymentController
);


// Initialize SSLCommerz Payment
router.post(
    "/:invoiceId/sslcommerz",
    authMiddleware,
    initializeSSLCommerzPaymentController
);


module.exports = router;

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/auth.routes");
const parentLinkRoutes = require("./routes/parentLink.routes");
const parentProfileRoutes = require("./routes/parentProfile.routes");
const trustedContactRoutes = require("./routes/trustedContact.routes");
const caregiverRoutes = require("./routes/caregiver.routes");
const caregiverBookingRoutes = require("./routes/caregiverBooking.routes");
const invoiceRoutes = require("./routes/invoice.routes");
const caregiverVisitRoutes = require("./routes/caregiverVisit.routes");
const paymentRoutes = require("./routes/payment.routes");
const adminRoutes = require("./routes/admin.routes");
const medicineRoutes = require("./routes/medicine.routes");
const emergencyRoutes = require("./routes/emergency.routes");
const notificationRoutes = require("./routes/notification.routes");

const app = express();

// Global Middlewares
// Profile photos are stored as small data URLs; cap request bodies to 3 MB.
app.use(express.json({ limit: "3mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow server-to-server and local health-check requests without Origin.
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(new Error("Origin is not allowed by CORS."));
        },
        credentials: true,
    })
);

// Health Check Route
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to ParentCare Bangladesh API",
    });
});

// Authentication Routes
app.use("/api/auth", authRoutes);

// Parent-Child Linking Routes
app.use("/api/parent-links", parentLinkRoutes);

// Parent Profile Routes
app.use("/api/parent-profile", parentProfileRoutes);

// Trusted Contact Routes
app.use("/api/trusted-contacts", trustedContactRoutes);

// Caregiver Routes
app.use("/api/caregivers", caregiverRoutes);

// Caregiver Booking Routes
app.use("/api/caregiver-bookings", caregiverBookingRoutes);

// Invoice Routes
app.use("/api/invoices", invoiceRoutes);

// Caregiver Visit Routes
app.use("/api/caregiver-visits", caregiverVisitRoutes);

// Payment Routes
app.use("/api/payments", paymentRoutes);

// Admin Routes
app.use("/api/admin", adminRoutes);

// Medicine Management Routes
app.use("/api/medicines", medicineRoutes);

// Emergency SOS Routes
app.use("/api/emergency", emergencyRoutes);

// In-app Notification Routes
app.use("/api/notifications", notificationRoutes);

module.exports = app;
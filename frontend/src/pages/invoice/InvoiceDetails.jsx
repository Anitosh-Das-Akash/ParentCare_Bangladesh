
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import { getInvoiceDetails } from "../../services/invoiceService";

import "./InvoiceDetails.css";

const InvoiceDetails = () => {
    const { invoiceId } = useParams();
    const { user } = useAuth();

    const [invoice, setInvoice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [paying, setPaying] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchInvoice = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await getInvoiceDetails(invoiceId);

                setInvoice(response.invoice);
            } catch (error) {
                setError(
                    error.response?.data?.message ||
                    "Failed to load invoice details."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchInvoice();
    }, [invoiceId]);

    const formatDate = (date) => {
        if (!date) return "N/A";

        return new Date(date).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "long",
            year: "numeric",
        });
    };

    const formatAmount = (amount, currency = "BDT") => {
        return new Intl.NumberFormat("en-BD", {
            style: "currency",
            currency,
        }).format(amount || 0);
    };

    const customerId =
        invoice?.customer?._id || invoice?.customer;

    const currentUserId = user?._id || user?.id;

    const isCustomer =
        customerId?.toString() === currentUserId?.toString();

    const payableStatuses = [
        "pending",
        "overdue",
        "failed",
    ];

    const canPay =
        isCustomer &&
        payableStatuses.includes(invoice?.paymentStatus);

    const handlePayment = async () => {
        if (!invoice?._id || paying || !canPay) {
            return;
        }

        try {
            setPaying(true);
            setError("");

            const response = await api.post(
                `/payments/${invoice._id}/sslcommerz`
            );

            const gatewayPageURL =
                response.data?.gatewayPageURL;

            if (
                !gatewayPageURL ||
                typeof gatewayPageURL !== "string"
            ) {
                throw new Error(
                    "Payment gateway URL was not received."
                );
            }

            const gatewayURL = new URL(gatewayPageURL);

            const allowedOrigins = [
                "https://sandbox.sslcommerz.com",
                "https://securepay.sslcommerz.com",
            ];

            if (!allowedOrigins.includes(gatewayURL.origin)) {
                throw new Error(
                    "Invalid payment gateway URL."
                );
            }

            window.location.assign(gatewayURL.toString());

        } catch (error) {
            setError(
                error.response?.data?.message ||
                error.message ||
                "Unable to initialize payment."
            );

            setPaying(false);
        }
    };

    if (loading) {
        return (
            <div className="invoice-details-message">
                Loading invoice details...
            </div>
        );
    }

    if (error && !invoice) {
        return (
            <div className="invoice-details-message invoice-details-error">
                {error}

                <div>
                    <Link to="/invoices">
                        Back to Invoices
                    </Link>
                </div>
            </div>
        );
    }

    if (!invoice) return null;

    const caregiverName =
        invoice.caregiver?.user?.name || "N/A";

    const customerName =
        invoice.customer?.name || "N/A";

    return (
        <div className="invoice-details-page">

            <div className="invoice-details-header">
                <div>
                    <Link
                        to="/invoices"
                        className="invoice-back-link"
                    >
                        ← Back to Invoices
                    </Link>

                    <h1>Invoice Details</h1>

                    <p>
                        Invoice #
                        {invoice._id.slice(-8).toUpperCase()}
                    </p>
                </div>

                <span
                    className={`invoice-status status-${invoice.paymentStatus}`}
                >
                    {invoice.paymentStatus}
                </span>
            </div>

            {error && (
                <div className="invoice-payment-error">
                    {error}
                </div>
            )}

            <div className="invoice-details-grid">

                <section className="invoice-details-card">
                    <h2>Invoice Information</h2>

                    <div className="invoice-detail-row">
                        <span>Billing Type</span>
                        <strong>{invoice.billingType}</strong>
                    </div>

                    <div className="invoice-detail-row">
                        <span>Invoice Date</span>
                        <strong>{formatDate(invoice.issuedAt)}</strong>
                    </div>

                    <div className="invoice-detail-row">
                        <span>Due Date</span>
                        <strong>{formatDate(invoice.dueDate)}</strong>
                    </div>

                    <div className="invoice-detail-row">
                        <span>Service Period</span>
                        <strong>
                            {formatDate(invoice.periodStart)}
                            {" - "}
                            {formatDate(invoice.periodEnd)}
                        </strong>
                    </div>

                    <div className="invoice-detail-row">
                        <span>Currency</span>
                        <strong>{invoice.currency}</strong>
                    </div>
                </section>

                <section className="invoice-details-card">
                    <h2>People Information</h2>

                    <div className="invoice-person">
                        <span>Customer</span>
                        <strong>{customerName}</strong>
                        <small>{invoice.customer?.email || ""}</small>
                        <small>{invoice.customer?.phone || ""}</small>
                    </div>

                    <div className="invoice-person">
                        <span>Caregiver</span>
                        <strong>{caregiverName}</strong>
                        <small>
                            {invoice.caregiver?.user?.email || ""}
                        </small>
                        <small>
                            {invoice.caregiver?.user?.phone || ""}
                        </small>
                    </div>
                </section>

            </div>

            <section className="invoice-details-card invoice-amount-card">
                <h2>Payment Summary</h2>

                <div className="invoice-detail-row">
                    <span>Service Subtotal</span>
                    <strong>
                        {formatAmount(invoice.subtotal, invoice.currency)}
                    </strong>
                </div>

                <div className="invoice-detail-row">
                    <span>
                        Platform Commission ({invoice.commissionRate}%)
                    </span>
                    <strong>
                        {formatAmount(
                            invoice.platformCommission,
                            invoice.currency
                        )}
                    </strong>
                </div>

                <div className="invoice-detail-row">
                    <span>Caregiver Payout</span>
                    <strong>
                        {formatAmount(
                            invoice.caregiverPayout,
                            invoice.currency
                        )}
                    </strong>
                </div>

                <div className="invoice-detail-row invoice-total-row">
                    <span>Total Amount to Pay</span>
                    <strong>
                        {formatAmount(
                            invoice.totalAmount,
                            invoice.currency
                        )}
                    </strong>
                </div>

                <div className="invoice-detail-row">
                    <span>Payment Method</span>
                    <strong>
                        {invoice.paymentMethod || "Not paid yet"}
                    </strong>
                </div>

                {invoice.transactionId && (
                    <div className="invoice-detail-row">
                        <span>Transaction ID</span>
                        <strong>{invoice.transactionId}</strong>
                    </div>
                )}

                {invoice.paidAt && (
                    <div className="invoice-detail-row">
                        <span>Paid At</span>
                        <strong>{formatDate(invoice.paidAt)}</strong>
                    </div>
                )}
            </section>

            {canPay && (
                <div className="invoice-payment-action">
                    <p>
                        Please complete your payment to settle
                        this invoice.
                    </p>

                    <button
                        type="button"
                        onClick={handlePayment}
                        disabled={paying}
                        className="invoice-pay-btn"
                    >
                        {paying
                            ? "Connecting to SSLCommerz..."
                            : "Pay Now"}
                    </button>
                </div>
            )}

            {invoice.paymentStatus === "paid" && (
                <div className="invoice-paid-message">
                    Payment completed successfully.
                </div>
            )}

        </div>
    );
};

export default InvoiceDetails;

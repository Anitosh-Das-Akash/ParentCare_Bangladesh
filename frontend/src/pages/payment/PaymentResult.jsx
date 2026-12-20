
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getInvoiceDetails } from "../../services/invoiceService";

import "./PaymentResult.css";

const PaymentResult = () => {
    const [searchParams] = useSearchParams();

    const statusFromURL = searchParams.get("status");
    const invoiceId = searchParams.get("invoiceId");

    const [invoice, setInvoice] = useState(null);
    const [loading, setLoading] = useState(Boolean(invoiceId));
    const [error, setError] = useState("");

    useEffect(() => {
        let isMounted = true;

        const verifyPaymentStatus = async () => {
            if (!invoiceId) {
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                setError("");

                const response = await getInvoiceDetails(invoiceId);

                if (isMounted) {
                    setInvoice(response.invoice);
                }
            } catch (error) {
                if (isMounted) {
                    setError(
                        error.response?.data?.message ||
                        "Unable to verify payment status."
                    );
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        verifyPaymentStatus();

        return () => {
            isMounted = false;
        };
    }, [invoiceId]);

    if (loading) {
        return (
            <div className="payment-result-page">
                <div className="payment-result-card payment-pending">
                    <div className="payment-result-icon">
                        …
                    </div>

                    <h1>Verifying Payment...</h1>

                    <p>
                        Please wait while we verify your payment
                        with ParentCare.
                    </p>
                </div>
            </div>
        );
    }

    // Database status is authoritative.
    // Never trust the URL alone for payment confirmation.
    const databaseStatus = invoice?.paymentStatus;

    const resultConfig = {
        paid: {
            icon: "✓",
            title: "Payment Successful!",
            message:
                "Your payment has been verified successfully. Thank you for using ParentCare.",
            className: "payment-success",
        },

        failed: {
            icon: "✕",
            title: "Payment Failed",
            message:
                "Your payment was not completed. You can check your invoice before trying again.",
            className: "payment-failed",
        },

        pending: {
            icon: "…",
            title: "Payment Verification Pending",
            message:
                "We could not confirm your payment yet. Please check your invoice before attempting another payment.",
            className: "payment-pending",
        },

        overdue: {
            icon: "!",
            title: "Payment Not Completed",
            message:
                "This invoice is still unpaid and overdue. You can return to your invoice to make a payment.",
            className: "payment-failed",
        },
    };

    let result;

    if (invoiceId && !invoice) {
        result = {
            icon: "?",
            title: "Unable to Verify Payment",
            message:
                error ||
                "We could not retrieve your invoice. Please check your invoice directly.",
            className: "payment-unknown",
        };
    } else if (!invoiceId) {
        result = {
            icon: "?",
            title: "Payment Status Unavailable",
            message:
                "An invoice reference was not provided. Please check your invoices.",
            className: "payment-unknown",
        };
    } else {
        result = resultConfig[databaseStatus] || {
            icon: "…",
            title: "Payment Status Requires Review",
            message:
                "Your payment status could not be confirmed. Please contact ParentCare support before trying again.",
            className: "payment-pending",
        };
    }

    return (
        <div className="payment-result-page">
            <div className={`payment-result-card ${result.className}`}>

                <div className="payment-result-icon">
                    {result.icon}
                </div>

                <h1>{result.title}</h1>

                <p>{result.message}</p>

                {statusFromURL === "success" &&
                    databaseStatus !== "paid" && (
                        <p>
                            The gateway returned a success callback,
                            but the invoice is not marked as paid yet.
                        </p>
                    )}

                {invoice && (
                    <div className="payment-result-invoice-info">
                        <p>
                            Invoice #
                            {invoice._id.slice(-8).toUpperCase()}
                        </p>

                        <p>
                            Amount:{" "}
                            {new Intl.NumberFormat("en-BD", {
                                style: "currency",
                                currency: invoice.currency || "BDT",
                            }).format(invoice.totalAmount || 0)}
                        </p>

                        <p>
                            Status: {invoice.paymentStatus}
                        </p>
                    </div>
                )}

                <div className="payment-result-actions">

                    {invoiceId && (
                        <Link
                            to={`/invoices/${invoiceId}`}
                            className="payment-result-primary-btn"
                        >
                            View Invoice
                        </Link>
                    )}

                    <Link
                        to="/invoices"
                        className="payment-result-secondary-btn"
                    >
                        My Invoices
                    </Link>

                    <Link
                        to="/dashboard"
                        className="payment-result-home-link"
                    >
                        Back to Dashboard
                    </Link>

                </div>

                <div className="payment-result-note">
                    If your payment was deducted but the invoice
                    has not been updated, do not pay again immediately.
                    Contact ParentCare support for verification.
                </div>

            </div>
        </div>
    );
};

export default PaymentResult;

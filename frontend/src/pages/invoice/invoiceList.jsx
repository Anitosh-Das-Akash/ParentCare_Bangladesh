
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

import {
    getMyInvoices,
    getMyCaregiverInvoices,
} from "../../services/invoiceService";

import "./invoiceList.css";

const InvoiceList = () => {
    const { user } = useAuth();

    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const isCaregiver = user?.role === "caregiver";

    useEffect(() => {
        const fetchInvoices = async () => {
            try {
                setLoading(true);
                setError("");

                const response = isCaregiver
                    ? await getMyCaregiverInvoices()
                    : await getMyInvoices();

                setInvoices(response.invoices || []);
            } catch (error) {
                setError(
                    error.response?.data?.message ||
                    "Failed to load invoices."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchInvoices();
    }, [isCaregiver]);

    const formatDate = (date) => {
        if (!date) return "N/A";

        return new Date(date).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const formatAmount = (amount, currency = "BDT") => {
        return new Intl.NumberFormat("en-BD", {
            style: "currency",
            currency,
        }).format(amount || 0);
    };

    if (loading) {
        return (
            <div className="invoice-message">
                Loading invoices...
            </div>
        );
    }

    if (error) {
        return (
            <div className="invoice-message invoice-error">
                {error}
            </div>
        );
    }

    return (
        <div className="invoice-page">
            <div className="invoice-header">
                <div>
                    <h1>My Invoices</h1>
                    <p>
                        View and manage your service invoices.
                    </p>
                </div>

                <span className="invoice-count">
                    {invoices.length} Invoices
                </span>
            </div>

            {invoices.length === 0 ? (
                <div className="invoice-empty">
                    <h3>No invoices found</h3>
                    <p>
                        Your invoices will appear here after a
                        completed service is billed.
                    </p>
                </div>
            ) : (
                <div className="invoice-list">
                    {invoices.map((invoice) => (
                        <div
                            className="invoice-card"
                            key={invoice._id}
                        >
                            <div className="invoice-card-top">
                                <div>
                                    <span className="invoice-label">
                                        Invoice ID
                                    </span>

                                    <h3>
                                        #{invoice._id.slice(-8).toUpperCase()}
                                    </h3>
                                </div>

                                <span
                                    className={`invoice-status status-${invoice.paymentStatus}`}
                                >
                                    {invoice.paymentStatus}
                                </span>
                            </div>

                            <div className="invoice-info">
                                <div>
                                    <span>Billing Type</span>
                                    <strong>
                                        {invoice.billingType}
                                    </strong>
                                </div>

                                <div>
                                    <span>Invoice Date</span>
                                    <strong>
                                        {formatDate(invoice.issuedAt)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Due Date</span>
                                    <strong>
                                        {formatDate(invoice.dueDate)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Total Amount</span>
                                    <strong>
                                        {formatAmount(
                                            invoice.totalAmount,
                                            invoice.currency
                                        )}
                                    </strong>
                                </div>
                            </div>

                            <div className="invoice-card-footer">
                                <span>
                                    {formatDate(invoice.periodStart)}
                                    {" - "}
                                    {formatDate(invoice.periodEnd)}
                                </span>

                                <Link
                                    to={`/invoices/${invoice._id}`}
                                    className="invoice-view-btn"
                                >
                                    View Details
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default InvoiceList;

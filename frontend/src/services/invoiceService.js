
import api from "./api";

// Get all invoices of the logged-in customer
export const getMyInvoices = async () => {
    const response = await api.get("/invoices/my-invoices");
    return response.data;
};

// Get all invoices of the logged-in caregiver
export const getMyCaregiverInvoices = async () => {
    const response = await api.get("/invoices/caregiver/my-invoices");
    return response.data;
};

// Get invoice details
export const getInvoiceDetails = async (invoiceId) => {
    const response = await api.get(`/invoices/${invoiceId}`);
    return response.data;
};

// Create hourly invoice
export const createHourlyInvoice = async (bookingId) => {
    const response = await api.post(`/invoices/hourly/${bookingId}`);
    return response.data;
};

// Create daily invoice
export const createDailyInvoice = async (bookingId) => {
    const response = await api.post(`/invoices/daily/${bookingId}`);
    return response.data;
};

// Create weekly invoice
export const createWeeklyInvoice = async (bookingId) => {
    const response = await api.post(`/invoices/weekly/${bookingId}`);
    return response.data;
};

// Create monthly invoice
export const createMonthlyInvoice = async (bookingId) => {
    const response = await api.post(`/invoices/monthly/${bookingId}`);
    return response.data;
};

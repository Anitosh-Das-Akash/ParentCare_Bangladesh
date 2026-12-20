import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./components/layout/Navbar";
import Hero from "./components/layout/Hero";
import About from "./components/layout/About";
import Services from "./components/layout/Services";
import HowItWorks from "./components/layout/HowItWorks";
import Footer from "./components/layout/Footer";

import Register from "./pages/auth/Register";
import Login from "./pages/auth/Login";
import Dashboard from "./pages/Dashboard";

import ProtectedRoute from "./components/common/ProtectedRoute";
import ParentLink from "./pages/parent-link/ParentLink";
import ParentProfile from "./pages/parent-profile/ParentProfile";
import TrustedContact from "./pages/trusted-contact/TrustedContact";
import TrustedContactInvitation from "./pages/trusted-contact/TrustedContactInvitation";
import CaregiverProfile from "./pages/caregiver/CaregiverProfile";
import CaregiverServices from "./pages/booking/CaregiverServices";
import AdminDashboard from "./pages/admin/AdminDashboard";
import MedicineManagement from "./pages/medicine/MedicineManagement";
import EmergencySOS from "./pages/emergency/EmergencySOS";
import Notifications from "./pages/notifications/Notifications";

// Invoice
import InvoiceList from "./pages/invoice/invoiceList";

import InvoiceDetails from "./pages/invoice/InvoiceDetails";

// Payment
import PaymentResult from "./pages/payment/PaymentResult";

// Home Page
function Home() {
  return (
    <div>
      <Navbar />
      <Hero />
      <About />
      <Services />
      <HowItWorks />
      <Footer />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Home />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />

          <Route path="/parent-link" element={<ParentLink />} />

          <Route path="/parent-profile" element={<ParentProfile />} />

          <Route path="/trusted-contact" element={<TrustedContact />} />

          <Route
            path="/trusted-contact/invitation"
            element={<TrustedContactInvitation />}
          />

          <Route path="/caregiver-profile" element={<CaregiverProfile />} />
          <Route path="/caregiver-services" element={<CaregiverServices />} />
          <Route path="/medicines" element={<MedicineManagement />} />
          <Route path="/emergency" element={<EmergencySOS />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/admin" element={<AdminDashboard />} />

          {/* Invoice Routes */}
          <Route path="/invoices" element={<InvoiceList />} />

          <Route path="/invoices/:invoiceId" element={<InvoiceDetails />} />

          <Route path="/payment/result" element={<PaymentResult />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

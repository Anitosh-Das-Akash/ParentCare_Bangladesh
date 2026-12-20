import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/layout/Navbar";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import "./CaregiverServices.css";

const money = (value) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const inclusiveDays = (start, end) => {
  if (!start || !end) return 0;
  const first = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime()) || last < first) return 0;
  return Math.floor((last - first) / 86400000) + 1;
};

export default function CaregiverServices() {
  const { user } = useAuth();
  const [caregivers, setCaregivers] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [visitsByBooking, setVisitsByBooking] = useState({});
  const [filters, setFilters] = useState({ serviceArea: "", skill: "" });
  const [form, setForm] = useState({
    caregiver: "",
    careRecipient: "self",
    bookingType: "hourly",
    startDate: "",
    endDate: "",
    hoursPerDay: 8,
    serviceAddress: "",
    careNotes: "",
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedCaregiver = caregivers.find((item) => item._id === form.caregiver);
  const selectedRate = selectedCaregiver?.rates?.[form.bookingType];
  const estimate = useMemo(() => {
    const days = inclusiveDays(form.startDate, form.endDate);
    const rate = Number(selectedRate);
    if (!days || !Number.isFinite(rate) || rate <= 0) return null;
    if (form.bookingType === "hourly") return days * Number(form.hoursPerDay || 0) * rate;
    if (form.bookingType === "daily") return days * rate;
    if (form.bookingType === "weekly") return (days * rate) / 7;
    if (form.bookingType === "monthly") return (days * rate) / 30;
    return null;
  }, [form, selectedRate]);

  const loadPage = async (query = filters) => {
    setLoading(true);
    setError("");
    try {
      const [caregiverResponse, linkResponse, bookingResponse] = await Promise.all([
        api.get("/caregivers/available", { params: query }),
        api.get("/parent-links/my-requests"),
        api.get("/caregiver-bookings/my-bookings"),
      ]);
      setCaregivers(caregiverResponse.data.caregivers || []);
      const accepted = (linkResponse.data.sentRequests || []).filter((link) => link.status === "accepted" && link.parent);
      setFamilyMembers(accepted.map((link) => ({
        id: link.parent._id,
        name: link.parent.name,
        relationship: link.relationship,
      })));
      const currentBookings = bookingResponse.data.bookings || [];
      setBookings(currentBookings);
      const visitEntries = await Promise.all(currentBookings.map(async (booking) => {
        try {
          const visitResponse = await api.get(`/caregiver-visits/booking/${booking._id}`);
          return [booking._id, visitResponse.data.visits || []];
        } catch {
          return [booking._id, []];
        }
      }));
      setVisitsByBooking(Object.fromEntries(visitEntries));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load caregiver services. Please sign in again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage({ serviceArea: "", skill: "" });
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: name === "hoursPerDay" ? Number(value) : value }));
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    if (!form.caregiver) {
      setError("Please select an approved caregiver.");
      return;
    }
    if (!selectedRate || Number(selectedRate) <= 0) {
      setError(`The admin has not configured a ${form.bookingType} rate for this caregiver yet.`);
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        caregiver: form.caregiver,
        careRecipient: form.careRecipient === "self" ? (user?._id || user?.id) : form.careRecipient,
        bookingType: form.bookingType,
        startDate: form.startDate,
        endDate: form.endDate,
        serviceAddress: form.serviceAddress,
        careNotes: form.careNotes,
      };
      if (form.bookingType === "hourly") payload.hoursPerDay = Number(form.hoursPerDay);
      if (!payload.careRecipient) {
        setError("Could not identify the care recipient account. Please sign in again.");
        setSubmitting(false);
        return;
      }
      await api.post("/caregiver-bookings", payload);
      setMessage("Booking request submitted. The caregiver must accept it before service starts.");
      await loadPage();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Booking request could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  };

  const bookingAction = async (bookingId, action, body = undefined) => {
    setError("");
    setMessage("");
    try {
      await api.patch(`/caregiver-bookings/${bookingId}/${action}`, body);
      setMessage(`Booking ${action} action completed.`);
      await loadPage();
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not ${action} this booking.`);
    }
  };

  const visitAction = async (bookingId, visitId, action, body = undefined) => {
    setError("");
    setMessage("");
    try {
      if (action === "check-in") {
        await api.post(`/caregiver-visits/${bookingId}/check-in`);
      } else if (action === "check-out") {
        await api.patch(`/caregiver-visits/${visitId}/check-out`, body || {});
      } else {
        await api.patch(`/caregiver-visits/${visitId}/confirm`);
      }
      setMessage(`Visit ${action} completed.`);
      await loadPage();
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not ${action} visit.`);
    }
  };

  return (
    <>
      <Navbar />
      <main className="caregiver-services-page">
        <header className="services-heading">
          <div>
            <p className="eyebrow">PARENTCARE SERVICES</p>
            <h1>Find a caregiver</h1>
            <p>Choose an approved caregiver and request hourly, daily, weekly or monthly support.</p>
          </div>
          <Link to="/dashboard">Back to Dashboard</Link>
        </header>

        {message && <div className="notice success-notice" role="status">{message}</div>}
        {error && <div className="notice error-notice" role="alert">{error}</div>}

        <section className="caregiver-search-panel">
          <div className="section-title"><h2>Available caregivers</h2><p>Rates are set and approved by ParentCare Admin.</p></div>
          <form className="caregiver-filters" onSubmit={(event) => { event.preventDefault(); loadPage(filters); }}>
            <label>Service area<input value={filters.serviceArea} onChange={(event) => setFilters((v) => ({ ...v, serviceArea: event.target.value }))} placeholder="e.g. Sylhet" /></label>
            <label>Skill<input value={filters.skill} onChange={(event) => setFilters((v) => ({ ...v, skill: event.target.value }))} placeholder="e.g. Elderly care" /></label>
            <button type="submit">Search</button>
          </form>
          {loading ? <p>Loading caregivers...</p> : caregivers.length === 0 ? <p>No approved caregivers found. Try a different search.</p> : (
            <div className="caregiver-card-grid">
              {caregivers.map((caregiver) => (
                <article className={`caregiver-card ${form.caregiver === caregiver._id ? "selected" : ""}`} key={caregiver._id}>
                  <div className="caregiver-card-top"><h3>{caregiver.user?.name || "Caregiver"}</h3><span className="verified-badge">Verified</span></div>
                  <p>{caregiver.bio || "Experienced caregiver providing family support."}</p>
                  <p><strong>Experience:</strong> {caregiver.experienceYears || 0} years</p>
                  <p><strong>Skills:</strong> {(caregiver.skills || []).join(", ") || "Not specified"}</p>
                  <p><strong>Areas:</strong> {(caregiver.serviceAreas || []).join(", ") || "Not specified"}</p>
                  <div className="rate-list">
                    {Object.entries(caregiver.rates || {}).filter(([, rate]) => Number(rate) > 0).map(([unit, rate]) => <span key={unit}>{unit}: {money(rate)}</span>)}
                  </div>
                  <button type="button" onClick={() => setForm((v) => ({ ...v, caregiver: caregiver._id }))}>
                    {form.caregiver === caregiver._id ? "Selected" : "Select caregiver"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="booking-form-panel">
          <div className="section-title"><h2>Request a booking</h2><p>Your final invoice is created after confirmed service.</p></div>
          <form onSubmit={submitBooking} className="booking-form-grid">
            <label>Care recipient<select name="careRecipient" value={form.careRecipient} onChange={updateForm}><option value="self">Myself</option>{familyMembers.map((member) => <option value={member.id} key={member.id}>{member.name} ({member.relationship.replaceAll("_", " ")})</option>)}</select></label>
            <label>Booking type<select name="bookingType" value={form.bookingType} onChange={updateForm}><option value="hourly">Hourly</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
            <label>Start date<input type="date" name="startDate" value={form.startDate} onChange={updateForm} required /></label>
            <label>End date<input type="date" name="endDate" min={form.startDate || undefined} value={form.endDate} onChange={updateForm} required /></label>
            {form.bookingType === "hourly" && <label>Hours per day<input type="number" name="hoursPerDay" min="1" max="24" value={form.hoursPerDay} onChange={updateForm} required /></label>}
            <label className="full-width">Service address<input name="serviceAddress" value={form.serviceAddress} onChange={updateForm} placeholder="Full service address" required /></label>
            <label className="full-width">Care notes<textarea name="careNotes" maxLength="1000" value={form.careNotes} onChange={updateForm} placeholder="Share relevant care requirements (optional)" /></label>
            <div className="estimate-box full-width"><span>Estimated amount (admin rate)</span><strong>{estimate === null ? "Select caregiver and dates" : money(estimate)}</strong><small>Estimate only. Final billing is calculated from confirmed service visits.</small></div>
            <button className="submit-booking full-width" type="submit" disabled={submitting}>{submitting ? "Submitting..." : "Send booking request"}</button>
          </form>
        </section>

        <section className="booking-list-panel">
          <div className="section-title"><h2>My bookings</h2><p>Track requests and service progress.</p></div>
          {bookings.length === 0 ? <p>No bookings yet.</p> : <div className="booking-list">{bookings.map((booking) => {
            const isCaregiver = (booking.caregiver?.user?._id || booking.caregiver?.user)?.toString() === (user?._id || user?.id)?.toString();
            const bookingVisits = visitsByBooking[booking._id] || [];
            const canCheckIn = !bookingVisits.some((visit) => ["checked_in", "awaiting_confirmation", "disputed"].includes(visit.status));
            return <article className="booking-row" key={booking._id}>
              <div><h3>{booking.caregiver?.user?.name || "Caregiver service"}</h3><p>{booking.bookingType} · {new Date(booking.startDate).toLocaleDateString()} – {new Date(booking.endDate).toLocaleDateString()}</p><p>Care recipient: {booking.careRecipient?.name || "—"}</p></div>
              <div className="booking-status"><span>{booking.status.replaceAll("_", " ")}</span>
                {booking.status === "requested" && isCaregiver && <>
                  <button type="button" onClick={() => bookingAction(booking._id, "respond", { action: "accept" })}>Accept</button>
                  <button type="button" className="secondary-action" onClick={() => bookingAction(booking._id, "respond", { action: "reject" })}>Reject</button>
                </>}
                {booking.status === "accepted" && isCaregiver && <button type="button" onClick={() => bookingAction(booking._id, "start")}>Start service</button>}
                {booking.status === "in_progress" && isCaregiver && canCheckIn && <button type="button" onClick={() => visitAction(booking._id, null, "check-in")}>Check in</button>}
                {booking.status === "in_progress" && isCaregiver && bookingVisits.length > 0 && bookingVisits.every((visit) => visit.status === "confirmed") && <button type="button" onClick={() => bookingAction(booking._id, "complete")}>Finish service</button>}
                {booking.status === "awaiting_confirmation" && !isCaregiver && <button type="button" onClick={() => bookingAction(booking._id, "confirm")}>Confirm booking</button>}
              </div>
              {bookingVisits.length > 0 && <div className="booking-visits">{bookingVisits.map((visit) => <div className="visit-row" key={visit._id}>
                <span>{new Date(visit.checkInAt).toLocaleString()} · {visit.status.replaceAll("_", " ")}{visit.durationMinutes ? ` · ${visit.durationMinutes} minutes` : ""}</span>
                {isCaregiver && visit.status === "checked_in" && <button type="button" onClick={() => visitAction(booking._id, visit._id, "check-out", { serviceReport: window.prompt("Write a short service report:") || "" })}>Check out</button>}
                {!isCaregiver && visit.status === "awaiting_confirmation" && <button type="button" onClick={() => visitAction(booking._id, visit._id, "confirm")}>Confirm visit</button>}
              </div>)}</div>}
            </article>;
          })}</div>}
        </section>
      </main>
    </>
  );
}

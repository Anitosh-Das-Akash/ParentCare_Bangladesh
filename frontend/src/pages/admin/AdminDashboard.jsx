import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/layout/Navbar";
import api from "../../services/api";
import "./AdminDashboard.css";

const emptyRates = { hourly: "", daily: "", weekly: "", monthly: "" };

export default function AdminDashboard() {
  const [caregivers, setCaregivers] = useState([]);
  const [filter, setFilter] = useState("pending");
  const [rateForms, setRateForms] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadCaregivers = async (status = filter) => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/caregivers", { params: { status } });
      const records = response.data.caregivers || [];
      setCaregivers(records);
      setRateForms(Object.fromEntries(records.map((item) => [item._id, {
        hourly: item.rates?.hourly ?? "",
        daily: item.rates?.daily ?? "",
        weekly: item.rates?.weekly ?? "",
        monthly: item.rates?.monthly ?? "",
      }])));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load caregiver applications. Admin access is required.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCaregivers("pending");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateVerification = async (caregiverId, verificationStatus) => {
    setBusyId(caregiverId);
    setMessage("");
    setError("");
    try {
      await api.patch(`/admin/caregivers/${caregiverId}/verification`, { verificationStatus });
      setMessage(`Caregiver ${verificationStatus}.`);
      await loadCaregivers();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update caregiver status.");
    } finally {
      setBusyId("");
    }
  };

  const saveRates = async (caregiverId) => {
    const form = rateForms[caregiverId] || emptyRates;
    const payload = {};
    Object.entries(form).forEach(([key, value]) => {
      if (value !== "" && value !== null && value !== undefined) payload[key] = Number(value);
    });
    if (Object.keys(payload).length === 0) {
      setError("Enter at least one rate before saving.");
      return;
    }
    if (Object.values(payload).some((value) => !Number.isFinite(value) || value <= 0)) {
      setError("All provided rates must be greater than zero.");
      return;
    }
    setBusyId(caregiverId);
    setMessage("");
    setError("");
    try {
      await api.patch(`/admin/caregivers/${caregiverId}/rates`, payload);
      setMessage("Caregiver rates updated.");
      await loadCaregivers();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save caregiver rates.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <>
      <Navbar />
      <main className="admin-page">
        <header className="admin-heading"><div><p className="admin-eyebrow">PARENTCARE ADMIN</p><h1>Caregiver management</h1><p>Review caregiver applications and manage admin-approved service rates.</p></div><Link to="/dashboard">Back to Dashboard</Link></header>
        {message && <div className="admin-notice admin-success" role="status">{message}</div>}
        {error && <div className="admin-notice admin-error" role="alert">{error}</div>}
        <section className="admin-panel">
          <div className="admin-toolbar"><h2>Caregiver profiles</h2><label>Filter status<select value={filter} onChange={(event) => { setFilter(event.target.value); loadCaregivers(event.target.value); }}><option value="pending">Pending review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label></div>
          {loading ? <p>Loading caregiver profiles...</p> : caregivers.length === 0 ? <p>No caregiver profiles in this category.</p> : <div className="admin-caregiver-list">{caregivers.map((caregiver) => <article className="admin-caregiver-card" key={caregiver._id}>
            <div className="admin-caregiver-info"><div><h3>{caregiver.user?.name || "Caregiver"}</h3><p>{caregiver.user?.email || "No email"} · {caregiver.user?.phone || "No phone"}</p></div><span className={`admin-status status-${caregiver.verificationStatus}`}>{caregiver.verificationStatus}</span></div>
            <p>{caregiver.bio || "No bio provided."}</p><p><strong>Experience:</strong> {caregiver.experienceYears || 0} years · <strong>Skills:</strong> {(caregiver.skills || []).join(", ") || "—"}</p><p><strong>Service areas:</strong> {(caregiver.serviceAreas || []).join(", ") || "—"}</p>
            <div className="admin-rate-grid">{["hourly", "daily", "weekly", "monthly"].map((unit) => <label key={unit}>{unit} rate (BDT)<input type="number" min="0.01" step="0.01" value={rateForms[caregiver._id]?.[unit] ?? ""} onChange={(event) => setRateForms((current) => ({ ...current, [caregiver._id]: { ...(current[caregiver._id] || emptyRates), [unit]: event.target.value } }))} placeholder="Not set" /></label>)}</div>
            <div className="admin-actions"><button type="button" disabled={busyId === caregiver._id} onClick={() => saveRates(caregiver._id)}>Save rates</button>{caregiver.verificationStatus !== "approved" && <button type="button" disabled={busyId === caregiver._id} onClick={() => updateVerification(caregiver._id, "approved")}>Approve</button>}{caregiver.verificationStatus !== "rejected" && <button className="admin-secondary" type="button" disabled={busyId === caregiver._id} onClick={() => updateVerification(caregiver._id, "rejected")}>Reject</button>}</div>
            {caregiver.rateUpdatedBy && <small>Last rate update by {caregiver.rateUpdatedBy.name || "Admin"}</small>}
          </article>)}</div>}
        </section>
      </main>
    </>
  );
}

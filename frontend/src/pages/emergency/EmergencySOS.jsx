import { useEffect, useState } from "react";
import Navbar from "../../components/layout/Navbar";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

const EmergencySOS = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [recipientId, setRecipientId] = useState(user?._id || user?.id || "");
  const [emergencyType, setEmergencyType] = useState("medical");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const loadAlerts = async () => {
    try {
      const { data } = await api.get("/emergency/alerts/my-alerts");
      setAlerts(data.alerts || []);
    } catch (error) {
      setNotice(error.response?.data?.message || "Could not load emergency alerts.");
    }
  };
  useEffect(() => { if (user) { setRecipientId(user._id || user.id || ""); loadAlerts(); } }, [user]);

  const triggerSOS = async (event) => {
    event.preventDefault();
    if (!window.confirm("Are you sure you want to trigger an emergency alert?")) return;
    setBusy(true); setNotice("");
    try {
      const { data } = await api.post("/emergency/alerts", { careRecipientId: recipientId, emergencyType, message });
      setNotice(data.message || "Emergency alert created."); setMessage(""); await loadAlerts();
    } catch (error) { setNotice(error.response?.data?.message || "Could not trigger SOS."); }
    finally { setBusy(false); }
  };

  const updateStatus = async (alertId, action) => {
    try { await api.patch(`/emergency/alerts/${alertId}/status`, { action }); await loadAlerts(); }
    catch (error) { setNotice(error.response?.data?.message || "Could not update alert."); }
  };

  return <><Navbar /><main style={{ maxWidth: 900, margin: "30px auto", padding: 16 }}>
    <h1>Emergency SOS</h1>
    <p>Use this only for a real emergency. This creates an alert in ParentCare; automatic SMS, phone calls and live emergency dispatch are not connected yet.</p>
    {notice && <p role="status" style={{ padding: 12, background: "#fff3cd", borderRadius: 6 }}>{notice}</p>}
    <form onSubmit={triggerSOS} style={{ border: "1px solid #ddd", borderRadius: 10, padding: 18, marginBottom: 28 }}>
      <label>Care recipient User ID<input value={recipientId} onChange={(e) => setRecipientId(e.target.value)} required style={{ display: "block", width: "100%", padding: 10, margin: "6px 0 14px" }} /></label>
      <label>Emergency type<select value={emergencyType} onChange={(e) => setEmergencyType(e.target.value)} style={{ display: "block", padding: 10, margin: "6px 0 14px" }}><option value="medical">Medical emergency</option><option value="fall">Fall / injury</option><option value="other">Other</option></select></label>
      <label>Details (optional)<textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={3} style={{ display: "block", width: "100%", padding: 10, margin: "6px 0 14px" }} /></label>
      <button type="submit" disabled={busy} style={{ background: "#b42318", color: "white", border: 0, borderRadius: 7, padding: "12px 22px", fontWeight: 700, cursor: "pointer" }}>{busy ? "Sending..." : "TRIGGER EMERGENCY SOS"}</button>
    </form>
    <h2>Emergency Alert History</h2>
    {alerts.length === 0 ? <p>No emergency alerts found.</p> : alerts.map((alert) => <article key={alert._id} style={{ border: "1px solid #ddd", borderRadius: 8, padding: 14, marginBottom: 12 }}>
      <strong>{alert.emergencyType.toUpperCase()} — {alert.status.toUpperCase()}</strong>
      <p>For: {alert.careRecipient?.name || "Care recipient"} | Triggered by: {alert.triggeredBy?.name || "User"}</p>
      <p>{alert.message || "No additional details."}</p>
      <small>{new Date(alert.createdAt).toLocaleString()}</small>
      {alert.trustedContact && <p>Trusted contact: {alert.trustedContact.name} — {alert.trustedContact.phone} ({alert.trustedContact.district})</p>}
      {alert.location?.latitude != null && <p>Location: {alert.location.latitude}, {alert.location.longitude}</p>}
      {alert.status === "active" && <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button onClick={() => updateStatus(alert._id, "acknowledge")}>Acknowledge</button><button onClick={() => updateStatus(alert._id, "cancel")}>Cancel</button></div>}
      {alert.status === "acknowledged" && <button onClick={() => updateStatus(alert._id, "resolve")}>Mark Resolved</button>}
    </article>)}
  </main></>;
};
export default EmergencySOS;

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/layout/Navbar";
import api from "../../services/api";

const emptyForm = {
  medicineName: "", dosage: "", instructions: "", frequency: "once_daily",
  scheduleTimes: ["08:00"], startDate: new Date().toISOString().slice(0, 10),
  endDate: "", prescriptionReference: "",
};

export default function MedicineManagement() {
  const { user } = useAuth();
  const [recipientId, setRecipientId] = useState(user?._id || user?.id || "");
  const [recipients, setRecipients] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [logs, setLogs] = useState({});
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setRecipientId(user._id || user.id || "");
    if (user.role !== "caregiver") {
      api.get("/parent-links/my-requests").then(({ data }) => {
        const linked = (data.sentRequests || []).filter((item) => item.status === "accepted" && item.parent?._id)
          .map((item) => ({ id: item.parent._id, name: `${item.parent.name} (Family member link)` }));
        setRecipients([{ id: user._id || user.id, name: "Myself" }, ...linked]);
      }).catch(() => setRecipients([{ id: user._id || user.id, name: "Myself" }]));
    }
  }, [user]);

  const canManage = user?.role !== "caregiver";
  const selectedRecipient = useMemo(() => recipients.find((item) => item.id === recipientId), [recipients, recipientId]);

  const loadMedicines = async () => {
    if (!recipientId) return;
    setLoading(true); setError("");
    try {
      const { data } = await api.get(`/medicines/recipient/${recipientId}`);
      setMedicines(data.medicines || []);
    } catch (err) { setError(err.response?.data?.message || "Unable to load medicine records."); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadMedicines(); }, [recipientId]);

  const addMedicine = async (event) => {
    event.preventDefault(); setError(""); setMessage("");
    try {
      await api.post("/medicines", { ...form, careRecipient: recipientId, startDate: new Date(`${form.startDate}T00:00:00+06:00`), endDate: form.endDate ? new Date(`${form.endDate}T23:59:59+06:00`) : null });
      setForm(emptyForm); setMessage("Medicine added successfully."); await loadMedicines();
    } catch (err) { setError(err.response?.data?.message || "Unable to add medicine."); }
  };

  const updateScheduleTime = (index, value) => setForm((current) => ({ ...current, scheduleTimes: current.scheduleTimes.map((time, i) => i === index ? value : time) }));

  const recordDose = async (medicineId, status, scheduleTime) => {
    const dhakaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const scheduledFor = new Date(`${dhakaDate}T${scheduleTime}:00+06:00`);
    try {
      await api.post(`/medicines/${medicineId}/logs`, { scheduledFor: scheduledFor.toISOString(), status, note: "Recorded from ParentCare dashboard" });
      setMessage(`Dose marked ${status}.`);
      const { data } = await api.get(`/medicines/${medicineId}/logs`);
      setLogs((current) => ({ ...current, [medicineId]: data.logs || [] }));
    } catch (err) { setError(err.response?.data?.message || "Unable to record dose."); }
  };

  const viewHistory = async (medicineId) => {
    try { const { data } = await api.get(`/medicines/${medicineId}/logs`); setLogs((current) => ({ ...current, [medicineId]: data.logs || [] })); }
    catch (err) { setError(err.response?.data?.message || "Unable to load medicine history."); }
  };

  return <><Navbar /><main className="medicine-page" style={{ maxWidth: 1100, margin: "32px auto", padding: "0 20px" }}>
    <h1>Medicine Management</h1>
    <p>Manage prescribed medicines and keep a record of each scheduled dose. All schedule times use Bangladesh time.</p>
    {message && <p role="status" style={{ color: "green" }}>{message}</p>}{error && <p role="alert" style={{ color: "crimson" }}>{error}</p>}
    {user?.role === "caregiver" ? <label>Care recipient user ID <input value={recipientId} onChange={(e) => setRecipientId(e.target.value)} placeholder="Enter care recipient ID" /></label> : <label>Care recipient <select value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>{recipients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}

    {canManage && <section style={{ border: "1px solid #ddd", borderRadius: 10, padding: 20, margin: "24px 0" }}>
      <h2>Add prescribed medicine</h2><p>Only the care recipient or an accepted family member can add or change prescription details.</p>
      <form onSubmit={addMedicine} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
        <label>Medicine name<input required maxLength={120} value={form.medicineName} onChange={(e) => setForm({ ...form, medicineName: e.target.value })} /></label>
        <label>Dosage<input required maxLength={120} placeholder="e.g. 1 tablet" value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} /></label>
        <label>Frequency<select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}><option value="once_daily">Once daily</option><option value="twice_daily">Twice daily</option><option value="three_times_daily">Three times daily</option><option value="custom">Custom</option></select></label>
        <label>Start date<input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
        <label>End date (optional)<input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
        <label>Prescription reference<input value={form.prescriptionReference} onChange={(e) => setForm({ ...form, prescriptionReference: e.target.value })} /></label>
        <label>Instructions<input value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></label>
        <div><strong>Schedule time(s)</strong>{form.scheduleTimes.map((time, index) => <div key={index} style={{ display: "flex", gap: 8, marginTop: 6 }}><input type="time" required value={time} onChange={(e) => updateScheduleTime(index, e.target.value)} />{form.scheduleTimes.length > 1 && <button type="button" onClick={() => setForm({ ...form, scheduleTimes: form.scheduleTimes.filter((_, i) => i !== index) })}>Remove</button>}</div>)}<button type="button" onClick={() => setForm({ ...form, scheduleTimes: [...form.scheduleTimes, "20:00"] })}>Add time</button></div>
        <button type="submit">Save medicine</button>
      </form>
    </section>}

    <section><h2>Medicine list {selectedRecipient ? `— ${selectedRecipient.name}` : ""}</h2>{loading ? <p>Loading...</p> : medicines.length === 0 ? <p>No medicine records found.</p> : medicines.map((medicine) => <article key={medicine._id} style={{ border: "1px solid #ddd", borderRadius: 10, padding: 18, margin: "12px 0" }}>
      <h3>{medicine.medicineName}</h3><p><strong>Dosage:</strong> {medicine.dosage}</p><p><strong>Schedule:</strong> {medicine.scheduleTimes.join(", ")} (Bangladesh time)</p><p><strong>Instructions:</strong> {medicine.instructions || "—"}</p><p><strong>Period:</strong> {new Date(medicine.startDate).toLocaleDateString()} – {medicine.endDate ? new Date(medicine.endDate).toLocaleDateString() : "Ongoing"}</p>
      <div><strong>Record today's dose:</strong>{medicine.scheduleTimes.map((time) => <div key={time} style={{ marginTop: 8 }}>{time} — <button type="button" onClick={() => recordDose(medicine._id, "taken", time)}>Taken</button> <button type="button" onClick={() => recordDose(medicine._id, "skipped", time)}>Skipped</button></div>)}</div> <button type="button" onClick={() => viewHistory(medicine._id)}>View history</button>
      {logs[medicine._id] && <div><h4>Dose history</h4>{logs[medicine._id].length ? logs[medicine._id].map((log) => <p key={log._id}>{new Date(log.scheduledFor).toLocaleString()} — <strong>{log.status}</strong> — recorded by {log.recordedBy?.name || "user"}</p>) : <p>No history yet.</p>}</div>}
    </article>)}</section>
    <p style={{ marginTop: 24, fontSize: 14 }}>Safety: Caregivers can record doses during an active assigned service, but cannot add medicines or change dosage, schedule, or prescription instructions. Missed-dose alerts and automatic reminders require a background scheduler and notification delivery, which are separate follow-up components.</p>
  </main></>;
}

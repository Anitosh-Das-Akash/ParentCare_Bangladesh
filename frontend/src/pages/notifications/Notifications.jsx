import { useEffect, useState } from "react";
import Navbar from "../../components/layout/Navbar";
import api from "../../services/api";

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");

  const loadNotifications = async () => {
    try {
      const { data } = await api.get("/notifications");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load notifications.");
    }
  };
  useEffect(() => { loadNotifications(); }, []);

  const markRead = async (id) => {
    try { await api.patch(`/notifications/${id}/read`); await loadNotifications(); }
    catch (err) { setError(err.response?.data?.message || "Could not update notification."); }
  };
  const markAllRead = async () => {
    try { await api.patch("/notifications/read-all"); await loadNotifications(); }
    catch (err) { setError(err.response?.data?.message || "Could not update notifications."); }
  };

  return <><Navbar /><main style={{ maxWidth: 850, margin: "30px auto", padding: 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <div><h1>Notifications</h1><p>{unreadCount} unread notification(s)</p></div>
      <button onClick={markAllRead} disabled={!unreadCount}>Mark all as read</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {notifications.length === 0 ? <p>You have no notifications.</p> : notifications.map((item) => <article key={item._id} style={{ border: "1px solid #ddd", borderLeft: item.isRead ? "4px solid #bbb" : "4px solid #0d9488", borderRadius: 8, padding: 14, marginBottom: 10, background: item.isRead ? "white" : "#f0fdfa" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><strong>{item.title}</strong>{!item.isRead && <span>New</span>}</div>
      <p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small>
      {!item.isRead && <div><button onClick={() => markRead(item._id)} style={{ marginTop: 8 }}>Mark as read</button></div>}
    </article>)}
  </main></>;
};
export default Notifications;

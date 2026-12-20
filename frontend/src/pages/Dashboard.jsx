
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";

const Dashboard = () => {
  const { user } = useAuth();

  const dashboardItems = [
    {
      title: "Parent Profile",
      description: "Manage personal and care information.",
      link: "/parent-profile",
    },
    {
      title: "Family Connections",
      description: "Connect with your parents and family members.",
      link: "/parent-link",
    },
    {
      title: "Trusted Contact",
      description: "Manage your emergency contacts.",
      link: "/trusted-contact",
    },
    {
      title: "Invoices & Payments",
      description: "View service invoices and payment status.",
      link: "/invoices",
    },
    {
      title: "Caregiver Services",
      description: "Find and manage caregiving services.",
      link: "/caregiver-services",
    },
    {
      title: "Medicine Reminders",
      description: "Manage medicine schedules and reminders.",
      link: "/medicines",
    },
    {
      title: "Emergency SOS",
      description: "Create and track emergency alerts.",
      link: "/emergency",
    },
    {
      title: "Notifications",
      description: "View important updates and emergency alerts.",
      link: "/notifications",
    },
  ];

  return (
    <>
      <Navbar />

      <main className="dashboard-page">
        <section className="dashboard-welcome">
          <h1>Welcome to ParentCare</h1>

          <h2>Hello, {user?.name}!</h2>

          <p>Manage your family care activities from one place.</p>
        </section>

        <section className="dashboard-account">
          <h2>Your Account Information</h2>

          <p>Name: {user?.name}</p>
          <p>Email: {user?.email}</p>
          <p>Phone: {user?.phone || "Not provided"}</p>
          <p>Role: {user?.role}</p>
        </section>

        {user?.role === "admin" && (
          <section className="dashboard-role-card">
            <h2>Admin Dashboard</h2>
            <p>Review caregiver applications and manage approved service rates.</p>
            <Link to="/admin">Open Admin Dashboard</Link>
          </section>
        )}

        {user?.role === "caregiver" && (
          <section className="dashboard-role-card">
            <h2>Caregiver Dashboard</h2>

            <p>
              Manage your caregiver profile and professional
              information.
            </p>

            <Link to="/caregiver-profile">
              Manage Caregiver Profile
            </Link>
          </section>
        )}

        <section className="dashboard-services">
          <h2>Everything you need, in one place</h2>

          <div>
            {dashboardItems.map((item, index) => (
              <article key={index}>
                <h3>{item.title}</h3>

                <p>{item.description}</p>

                {item.link !== "#" ? (
                  <Link to={item.link}>Open</Link>
                ) : (
                  <span>Coming Soon</span>
                )}
              </article>
            ))}
          </div>
        </section>
      </main>
    </>
  );
};

export default Dashboard;

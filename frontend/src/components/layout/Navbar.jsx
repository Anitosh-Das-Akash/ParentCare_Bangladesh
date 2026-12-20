import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

import "./Navbar.css";

function Navbar() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");

      // Clear global authentication state
      setUser(null);

      // Redirect to Login page
      navigate("/login");
    } catch (error) {
      console.error(
        "Logout failed:",
        error.response?.data?.message || error.message,
      );
    }
  };

  return (
    <header className="navbar">
      <div className="navbar-container">
        <div className="navbar-brand">
          <Link to="/" className="brand-name">
            <span className="brand-icon">♥</span>
            ParentCare
          </Link>
        </div>

        <nav className="navbar-links" aria-label="Main navigation">
          <Link to="/#home">Home</Link>
          <Link to="/#about">About Us</Link>
          <Link to="/#services">Services</Link>
          <Link to="/#how-it-works">How It Works</Link>
        </nav>

        <div className="navbar-actions">
          {user ? (
            <>
              <Link to="/dashboard" className="login-btn">
                Dashboard
              </Link>
              <Link to="/parent-link" className="login-btn">
                Family Connections
              </Link>
              <Link to="/parent-profile" className="login-btn">
                Parent Profile
              </Link>

              <button onClick={handleLogout} className="signup-btn">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-btn">
                Login
              </Link>

              <Link to="/register" className="signup-btn">
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;

import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect } from "react";

import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

import "./Navbar.css";

function Navbar() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.pathname === "/" && location.hash) {
      const sectionId = location.hash.replace("#", "");

      const timer = setTimeout(() => {
        const section = document.getElementById(sectionId);

        if (section) {
          section.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }, 150);

      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.hash]);

  const handleSectionNavigation = (sectionId) => {
    if (location.pathname === "/") {
      const section = document.getElementById(sectionId);

      if (section) {
        section.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      } else {
        navigate(`/#${sectionId}`);
      }
    } else {
      navigate(`/#${sectionId}`);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
      setUser(null);
      navigate("/login");
    } catch (error) {
      console.error(
        "Logout failed:",
        error.response?.data?.message || error.message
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
          <button onClick={() => handleSectionNavigation("home")}>
            Home
          </button>

          <button onClick={() => handleSectionNavigation("about")}>
            About Us
          </button>

          <button onClick={() => handleSectionNavigation("services")}>
            Services
          </button>

          <button onClick={() => handleSectionNavigation("how-it-works")}>
            How It Works
          </button>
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
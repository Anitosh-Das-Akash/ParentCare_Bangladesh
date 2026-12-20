
import "./Footer.css";

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">

        <div className="footer-about">
          <h2>
            <span>♥</span> ParentCare
          </h2>

          <p>
            Bringing families closer through
            technology, care and compassion.
            Because distance should never limit love.
          </p>
        </div>

        <div className="footer-links">
          <h3>Quick Links</h3>

          <a href="#home">Home</a>
          <a href="#about">About Us</a>
          <a href="#services">Services</a>
          <a href="#how-it-works">How It Works</a>
        </div>

        <div className="footer-links">
          <h3>Our Services</h3>

          <a href="#services">Health Check-in</a>
          <a href="#services">Medicine Reminders</a>
          <a href="#services">Emergency Support</a>
          <a href="#services">Caregiver Assistance</a>
        </div>

        <div className="footer-contact">
          <h3>Contact Us</h3>

          <p>Email: support@parentcare.com</p>
          <p>Location: Bangladesh</p>
          <p>Made with ❤️ for families</p>
        </div>

      </div>

      <div className="footer-bottom">
        <p>
          © {new Date().getFullYear()} ParentCare.
          All rights reserved.
        </p>
      </div>
    </footer>
  );
}

export default Footer;

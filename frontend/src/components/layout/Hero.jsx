
import { Link } from "react-router-dom";
import "./Hero.css";

function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-container">

        <div className="hero-content">

          <span className="hero-badge">
            Your Family's Care Partner
          </span>

          <h1>
            Distance Should Never
            <span> Limit Your Care.</span>
          </h1>

          <p className="hero-description">
            Stay connected with your parents,
            monitor their well-being, and make
            sure they receive the care they deserve,
            even when you are miles away.
          </p>

          <div className="hero-actions">
            <Link to="/register" className="hero-primary-btn">
              Get Started
            </Link>

            <a href="#how-it-works" className="hero-secondary-btn">
              Learn More
            </a>
          </div>

        <br /><br />
          <div className="hero-trust">
            <span>Family First</span>
            <span>•</span>
            <span>Care with Trust</span>
            <span>•</span>
            <span>Always Connected</span>
          </div>

        </div>

        <div className="hero-image">
          <img
            src="https://images.unsplash.com/photo-1511895426328-dc8714191300?w=900"
            alt="Family spending quality time together"
          />
        </div>

      </div>
    </section>
  );
}

export default Hero;

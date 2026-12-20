
import "./About.css";

function About() {
  return (
    <section className="about" id="about">
      <div className="about-container">

        <div className="about-image">
          <img
            src="https://images.unsplash.com/photo-1516307365426-bea591f05011?w=900"
            alt="An elderly parent spending time with family"
          />
        </div>

        <div className="about-content">
          <span className="about-badge">
            About ParentCare
          </span>

          <h2>
            Caring for Parents,
            <span> No Matter the Distance.</span>
          </h2>

          <p>
            ParentCare is a family care platform designed
            to help people stay connected with their
            parents and ensure their well-being, even
            when they live far away.
          </p>

          <p>
            From daily health check-ins and medicine
            reminders to emergency support, we bring
            essential care services together in one place.
          </p>

          <div className="about-features">
            <div className="about-feature">
              <span>✓</span>
              <p>Daily Well-being Monitoring</p>
            </div>

            <div className="about-feature">
              <span>✓</span>
              <p>Medicine Reminders</p>
            </div>

            <div className="about-feature">
              <span>✓</span>
              <p>Family Connectivity</p>
            </div>

            <div className="about-feature">
              <span>✓</span>
              <p>Emergency Assistance</p>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}

export default About;

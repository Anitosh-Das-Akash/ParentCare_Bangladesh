
import "./Services.css";

const services = [
  {
    icon: "❤️",
    title: "Daily Health Check-in",
    description:
      "Keep track of your parents' daily well-being through regular health updates and check-ins.",
  },
  {
    icon: "💊",
    title: "Medicine Reminders",
    description:
      "Help your parents remember their prescribed medicines with timely reminders.",
  },
  {
    icon: "🚨",
    title: "Emergency Support",
    description:
      "Notify designated family members and emergency contacts when urgent help is needed.",
  },
  {
    icon: "👨‍👩‍👧",
    title: "Family Connectivity",
    description:
      "Stay connected with your parents and receive updates about their everyday activities.",
  },
  {
    icon: "🩺",
    title: "Healthcare Support",
    description:
      "Explore healthcare information, doctor directories and appointment assistance.",
  },
  {
    icon: "🤝",
    title: "Caregiver Assistance",
    description:
      "Connect families with trusted caregivers for additional support when needed.",
  },
];

function Services() {
  return (
    <section className="services" id="services">
      <div className="services-container">

        <div className="services-heading">
          <span className="services-badge">
            Our Services
          </span>

          <h2>
            Everything Your Parents Need,
            <span> In One Place.</span>
          </h2>

          <p>
            We bring essential family care services
            together to make caring for your parents
            easier, safer and more convenient.
          </p>
        </div>

        <div className="services-grid">
          {services.map((service, index) => (
            <div className="service-card" key={index}>
              <div className="service-icon">
                {service.icon}
              </div>

              <h3>{service.title}</h3>

              <p>{service.description}</p>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

export default Services;

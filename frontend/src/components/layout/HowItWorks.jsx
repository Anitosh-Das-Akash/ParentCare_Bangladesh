
import "./HowItWorks.css";

const steps = [
  {
    number: "01",
    title: "Create Your Account",
    description:
      "Register on ParentCare and create your personal family care account.",
    icon: "👤",
  },
  {
    number: "02",
    title: "Connect Your Parents",
    description:
      "Invite your parents and securely connect their accounts with yours.",
    icon: "👨‍👩‍👧",
  },
  {
    number: "03",
    title: "Set Up Their Care",
    description:
      "Configure daily check-ins, medicine schedules and emergency contacts.",
    icon: "❤️",
  },
  {
    number: "04",
    title: "Stay Connected",
    description:
      "Receive updates and stay informed about your parents' well-being.",
    icon: "📱",
  },
];

function HowItWorks() {
  return (
    <section className="how-it-works" id="how-it-works">
      <div className="how-container">

        <div className="how-heading">
          <span className="how-badge">
            Simple Process
          </span>

          <h2>
            How <span>ParentCare</span> Works
          </h2>

          <p>
            Getting started is simple. Follow four
            easy steps to build a connected family
            care experience.
          </p>
        </div>

        <div className="steps-grid">
          {steps.map((step) => (
            <div className="step-card" key={step.number}>

              <div className="step-top">
                <span className="step-number">
                  {step.number}
                </span>

                <span className="step-icon">
                  {step.icon}
                </span>
              </div>

              <h3>{step.title}</h3>

              <p>{step.description}</p>

            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

export default HowItWorks;

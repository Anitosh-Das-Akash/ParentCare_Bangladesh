import { useEffect, useState } from "react";
import api from "../../services/api";

function TrustedContact() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [otpData, setOtpData] = useState({});
  const [otpLoading, setOtpLoading] = useState({});

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    relationship: "",
    address: "",
    district: "",
    city: "",
    priority: 1,
    availability: "available",
  });

  const fetchContacts = async () => {
    try {
      const response = await api.get("/trusted-contacts/me");
      setContacts(response.data.trustedContacts);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load trusted contacts.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await api.post("/trusted-contacts", formData);

      setMessage(response.data.message);

      setFormData({
        name: "",
        phone: "",
        relationship: "",
        address: "",
        district: "",
        city: "",
        priority: 1,
        availability: "available",
      });

      await fetchContacts();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add trusted contact.");
    } finally {
      setSaving(false);
    }
  };

  // Generate Phone OTP
  const handleGenerateOTP = async (contactId) => {
    setError("");
    setMessage("");

    setOtpLoading((prev) => ({
      ...prev,
      [contactId]: true,
    }));

    try {
      const response = await api.post("/trusted-contacts/generate-otp", {
        contactId,
      });

      setOtpData((prev) => ({
        ...prev,
        [contactId]: {
          otp: "",
          developmentOTP: response.data.developmentOTP || "",
        },
      }));

      setMessage(response.data.message);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate OTP.");
    } finally {
      setOtpLoading((prev) => ({
        ...prev,
        [contactId]: false,
      }));
    }
  };

  // Verify Phone OTP
  const handleVerifyOTP = async (contactId) => {
    const otp = otpData[contactId]?.otp;

    if (!otp || !/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setError("");
    setMessage("");

    setOtpLoading((prev) => ({
      ...prev,
      [contactId]: true,
    }));

    try {
      const response = await api.post("/trusted-contacts/verify-otp", {
        contactId,
        otp,
      });

      setMessage(response.data.message);
      if (response.data.invitationToken) {
        const invitationLink = `${window.location.origin}/trusted-contact/invitation?token=${response.data.invitationToken}`;

        setMessage(`Invitation Link: ${invitationLink}`);
      }

      setOtpData((prev) => {
        const updated = { ...prev };
        delete updated[contactId];
        return updated;
      });

      await fetchContacts();
    } catch (err) {
      setError(err.response?.data?.message || "OTP verification failed.");
    } finally {
      setOtpLoading((prev) => ({
        ...prev,
        [contactId]: false,
      }));
    }
  };

  return (
    <div>
      <h1>Trusted Contacts</h1>

      <p>Add someone you trust who can help during an emergency.</p>

      {message && <p>{message}</p>}
      {error && <p>{error}</p>}

      <form onSubmit={handleSubmit}>
        <div>
          <label>Full Name</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>Phone Number</label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>Relationship</label>
          <input
            type="text"
            name="relationship"
            value={formData.relationship}
            onChange={handleChange}
            placeholder="Friend, Relative, Neighbor"
            required
          />
        </div>

        <div>
          <label>Address</label>
          <input
            type="text"
            name="address"
            value={formData.address}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>District</label>
          <input
            type="text"
            name="district"
            value={formData.district}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>City</label>
          <input
            type="text"
            name="city"
            value={formData.city}
            onChange={handleChange}
          />
        </div>

        <div>
          <label>Priority</label>
          <select
            name="priority"
            value={formData.priority}
            onChange={handleChange}
          >
            <option value={1}>Primary Contact</option>
            <option value={2}>Secondary Contact</option>
            <option value={3}>Third Contact</option>
          </select>
        </div>

        <div>
          <label>Availability</label>
          <select
            name="availability"
            value={formData.availability}
            onChange={handleChange}
          >
            <option value="available">Available</option>
            <option value="limited">Limited</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>

        <button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Add Trusted Contact"}
        </button>
      </form>

      <hr />

      <h2>My Trusted Contacts</h2>

      {loading ? (
        <p>Loading contacts...</p>
      ) : contacts.length === 0 ? (
        <p>No trusted contacts added yet.</p>
      ) : (
        contacts.map((contact) => (
          <div key={contact._id}>
            <h3>{contact.name}</h3>
            <p>Phone: {contact.phone}</p>
            <p>Relationship: {contact.relationship}</p>
            <p>
              Address: {contact.address}, {contact.district}
            </p>
            <p>Priority: {contact.priority}</p>
            <p>Availability: {contact.availability}</p>
            <p>Consent Status: {contact.status}</p>

            <p>
              Phone Verification:{" "}
              {contact.isPhoneVerified ? "Verified" : "Not Verified"}
            </p>

            {contact.status === "accepted" && !contact.isPhoneVerified && (
              <div>
                {!otpData[contact._id] ? (
                  <button
                    type="button"
                    onClick={() => handleGenerateOTP(contact._id)}
                    disabled={otpLoading[contact._id]}
                  >
                    {otpLoading[contact._id] ? "Generating..." : "Generate OTP"}
                  </button>
                ) : (
                  <div>
                    {otpData[contact._id].developmentOTP && (
                      <p>
                        Development OTP: {otpData[contact._id].developmentOTP}
                      </p>
                    )}

                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength="6"
                      placeholder="Enter 6-digit OTP"
                      value={otpData[contact._id].otp}
                      onChange={(e) =>
                        setOtpData((prev) => ({
                          ...prev,
                          [contact._id]: {
                            ...prev[contact._id],
                            otp: e.target.value.replace(/\D/g, ""),
                          },
                        }))
                      }
                    />

                    <button
                      type="button"
                      onClick={() => handleVerifyOTP(contact._id)}
                      disabled={otpLoading[contact._id]}
                    >
                      {otpLoading[contact._id] ? "Verifying..." : "Verify OTP"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default TrustedContact;


import { useEffect, useState } from "react";
import api from "../../services/api";

function CaregiverProfile() {
    const [formData, setFormData] = useState({
        bio: "",
        experienceYears: 0,
        skills: "",
        serviceAreas: "",
        education: "",
    });

    const [profileExists, setProfileExists] = useState(false);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");

    // Load Caregiver Profile
    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await api.get("/caregivers/profile/me");

                const caregiver = response.data.caregiver;

                setFormData({
                    bio: caregiver.bio || "",
                    experienceYears: caregiver.experienceYears || 0,
                    skills: caregiver.skills?.join(", ") || "",
                    serviceAreas: caregiver.serviceAreas?.join(", ") || "",
                    education: caregiver.education || "",
                });

                setProfileExists(true);
            } catch (error) {
                if (error.response?.status !== 404) {
                    setMessage("Failed to load caregiver profile.");
                }
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, []);

    // Handle Input Changes
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    // Save Caregiver Profile
    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        try {
            const payload = {
                bio: formData.bio,
                experienceYears: Number(formData.experienceYears),
                skills: formData.skills
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean),
                serviceAreas: formData.serviceAreas
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean),
                education: formData.education,
            };

            if (profileExists) {
                await api.put("/caregivers/profile", payload);
            } else {
                await api.post("/caregivers/profile", payload);
                setProfileExists(true);
            }

            setMessage("Caregiver profile saved successfully!");
        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Failed to save caregiver profile."
            );
        }
    };

    if (loading) {
        return <p>Loading caregiver profile...</p>;
    }

    return (
        <div>
            <h2>Caregiver Profile</h2>

            {message && <p>{message}</p>}

            <form onSubmit={handleSubmit}>
                <div>
                    <label>Bio</label>
                    <textarea
                        name="bio"
                        value={formData.bio}
                        onChange={handleChange}
                    />
                </div>

                <div>
                    <label>Experience (Years)</label>
                    <input
                        type="number"
                        name="experienceYears"
                        min="0"
                        value={formData.experienceYears}
                        onChange={handleChange}
                    />
                </div>

                <div>
                    <label>Skills (comma separated)</label>
                    <input
                        type="text"
                        name="skills"
                        value={formData.skills}
                        onChange={handleChange}
                        placeholder="Elderly Care, First Aid"
                    />
                </div>

                <div>
                    <label>Service Areas (comma separated)</label>
                    <input
                        type="text"
                        name="serviceAreas"
                        value={formData.serviceAreas}
                        onChange={handleChange}
                        placeholder="Sylhet, Dhaka"
                    />
                </div>

                <div>
                    <label>Education</label>
                    <input
                        type="text"
                        name="education"
                        value={formData.education}
                        onChange={handleChange}
                    />
                </div>

                <button type="submit">
                    {profileExists ? "Update Profile" : "Create Profile"}
                </button>
            </form>
        </div>
    );
}

export default CaregiverProfile;

import { useEffect, useState } from "react";
import api from "../../services/api";
import "./parentProfile.css";

const emptyForm = {
    dateOfBirth: "",
    gender: "",
    address: "",
    district: "",
    city: "",
    profilePhoto: "",
    careNotes: "",
};

function ParentProfile() {
    const [formData, setFormData] = useState(emptyForm);
    const [hasProfile, setHasProfile] = useState(false);
    const [editing, setEditing] = useState(true);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await api.get("/parent-profile/me");
                const profile = response.data.parentProfile;
                if (profile) {
                    setFormData({
                        dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.split("T")[0] : "",
                        gender: profile.gender || "",
                        address: profile.address || "",
                        district: profile.district || "",
                        city: profile.city || "",
                        profilePhoto: profile.profilePhoto || "",
                        careNotes: profile.careNotes || "",
                    });
                    setHasProfile(true);
                    setEditing(false);
                }
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load profile.");
            } finally {
                setLoading(false);
            }
        };
        fetchProfile();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((current) => ({ ...current, [name]: value }));
    };

    const handleImageChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setError("");
        if (!file.type.startsWith("image/")) {
            setError("Please choose a valid image file.");
            e.target.value = "";
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setError("Image size must be 2 MB or less.");
            e.target.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => setFormData((current) => ({
            ...current,
            profilePhoto: reader.result,
        }));
        reader.onerror = () => setError("Could not read the selected image.");
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage("");
        setError("");
        try {
            const response = await api.post("/parent-profile", formData);
            const savedProfile = response.data.parentProfile;
            if (savedProfile) {
                setFormData({
                    dateOfBirth: savedProfile.dateOfBirth ? savedProfile.dateOfBirth.split("T")[0] : "",
                    gender: savedProfile.gender || "",
                    address: savedProfile.address || "",
                    district: savedProfile.district || "",
                    city: savedProfile.city || "",
                    profilePhoto: savedProfile.profilePhoto || "",
                    careNotes: savedProfile.careNotes || "",
                });
            }
            setHasProfile(true);
            setEditing(false);
            setMessage(response.data.message || "Your profile has been saved.");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to save profile.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <main className="parent-profile-page"><p>Loading your profile...</p></main>;

    const displayDate = formData.dateOfBirth
        ? new Date(`${formData.dateOfBirth}T00:00:00`).toLocaleDateString("en-BD", { day: "numeric", month: "long", year: "numeric" })
        : "Not provided";

    if (hasProfile && !editing) {
        return (
            <main className="parent-profile-page">
                <header className="profile-page-heading">
                    <div><span className="profile-eyebrow">PARENTCARE • PERSONAL SPACE</span><h1>Parent Profile</h1><p>Your personal details and care information.</p></div>
                    <button className="profile-edit-button" onClick={() => { setEditing(true); setMessage(""); }}>Edit profile</button>
                </header>
                {message && <div className="profile-alert success">{message}</div>}
                {error && <div className="profile-alert error">{error}</div>}
                <section className="parent-profile-card">
                    <div className="profile-identity">
                        {formData.profilePhoto
                            ? <img className="profile-avatar" src={formData.profilePhoto} alt="Parent profile" />
                            : <div className="profile-avatar profile-avatar-empty">PC</div>}
                        <div><span className="profile-eyebrow">PROFILE OVERVIEW</span><h2>Personal information</h2><p>Keep these details up to date so your family and care team can support you better.</p></div>
                    </div>
                    <div className="profile-details-grid">
                        <div><span>Date of birth</span><strong>{displayDate}</strong></div>
                        <div><span>Gender</span><strong>{formData.gender ? formData.gender[0].toUpperCase() + formData.gender.slice(1) : "Not provided"}</strong></div>
                        <div><span>Address</span><strong>{formData.address || "Not provided"}</strong></div>
                        <div><span>District</span><strong>{formData.district || "Not provided"}</strong></div>
                        <div><span>City</span><strong>{formData.city || "Not provided"}</strong></div>
                        <div className="profile-notes"><span>Care notes</span><strong>{formData.careNotes || "No additional care notes added."}</strong></div>
                    </div>
                </section>
            </main>
        );
    }

    return (
        <main className="parent-profile-page">
            <header className="profile-page-heading">
                <div><span className="profile-eyebrow">PARENTCARE • PERSONAL SPACE</span><h1>{hasProfile ? "Update your profile" : "Create parent profile"}</h1><p>Add personal details and care information. You can update these anytime.</p></div>
                {hasProfile && <button type="button" className="profile-cancel-button" onClick={() => { setEditing(false); setError(""); }}>Cancel</button>}
            </header>
            {message && <div className="profile-alert success">{message}</div>}
            {error && <div className="profile-alert error">{error}</div>}
            <section className="parent-profile-card profile-form-card">
                <form onSubmit={handleSubmit} className="parent-profile-form">
                    <div className="profile-photo-field">
                        <div className="photo-preview">{formData.profilePhoto ? <img src={formData.profilePhoto} alt="Selected profile" /> : <span>＋</span>}</div>
                        <div><label htmlFor="profilePhoto">Profile photo</label><input id="profilePhoto" type="file" accept="image/*" onChange={handleImageChange} /><small>Choose a JPG, PNG or other image (maximum 2 MB).</small></div>
                    </div>
                    <div className="profile-form-grid">
                        <div><label htmlFor="dateOfBirth">Date of birth</label><input id="dateOfBirth" type="date" name="dateOfBirth" value={formData.dateOfBirth} onChange={handleChange} /></div>
                        <div><label htmlFor="gender">Gender</label><select id="gender" name="gender" value={formData.gender} onChange={handleChange}><option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></div>
                        <div className="profile-form-wide"><label htmlFor="address">Address</label><input id="address" name="address" value={formData.address} onChange={handleChange} placeholder="House, road, area" /></div>
                        <div><label htmlFor="district">District</label><input id="district" name="district" value={formData.district} onChange={handleChange} placeholder="e.g. Sylhet" /></div>
                        <div><label htmlFor="city">City / Upazila</label><input id="city" name="city" value={formData.city} onChange={handleChange} placeholder="Enter city or upazila" /></div>
                        <div className="profile-form-wide"><label htmlFor="careNotes">Care notes</label><textarea id="careNotes" name="careNotes" value={formData.careNotes} onChange={handleChange} placeholder="Important care information, mobility needs, preferences..." rows="4" /></div>
                    </div>
                    <div className="profile-form-actions"><button type="submit" disabled={saving}>{saving ? "Saving profile..." : hasProfile ? "Save changes" : "Save and view profile"}</button></div>
                </form>
            </section>
        </main>
    );
}

export default ParentProfile;

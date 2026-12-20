
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../../services/api";

function TrustedContactInvitation() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");

    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");

    const handleResponse = async (action) => {
        setLoading(true);
        setError("");
        setStatus("");

        try {
            const response = await api.post(
                "/trusted-contacts/respond",
                {
                    token,
                    action,
                }
            );

            setStatus(response.data.message);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to respond to invitation."
            );
        } finally {
            setLoading(false);
        }
    };

    if (!token) {
        return (
            <div>
                <h1>Invalid Invitation</h1>
                <p>Invitation token is missing.</p>
            </div>
        );
    }

    return (
        <div>
            <h1>ParentCare Invitation</h1>

            <p>
                Someone has invited you to become their Trusted Contact.
                You may accept or reject this invitation.
            </p>

            {status ? (
                <h2>{status}</h2>
            ) : (
                <>
                    {error && <p>{error}</p>}

                    <button
                        type="button"
                        onClick={() => handleResponse("accept")}
                        disabled={loading}
                    >
                        {loading ? "Please wait..." : "Accept Invitation"}
                    </button>

                    <button
                        type="button"
                        onClick={() => handleResponse("reject")}
                        disabled={loading}
                    >
                        {loading ? "Please wait..." : "Reject Invitation"}
                    </button>
                </>
            )}
        </div>
    );
}

export default TrustedContactInvitation;

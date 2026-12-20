
import { useEffect, useState } from "react";
import api from "../../services/api";
import "./parentLink.css";

const ParentLink = () => {
    const [parentEmail, setParentEmail] = useState("");
    const [relationship, setRelationship] = useState("father");

    const [sentRequests, setSentRequests] = useState([]);
    const [receivedRequests, setReceivedRequests] = useState([]);

    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [actionLoading, setActionLoading] = useState(null);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    // Fetch all requests
    const fetchRequests = async () => {
        try {
            const response = await api.get(
                "/parent-links/my-requests"
            );

            setSentRequests(response.data.sentRequests);
            setReceivedRequests(response.data.receivedRequests);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to load requests."
            );
        } finally {
            setFetching(false);
        }
    };

    useEffect(() => {
        fetchRequests();
    }, []);

    // Send request
    const handleSubmit = async (e) => {
        e.preventDefault();

        setLoading(true);
        setMessage("");
        setError("");

        try {
            const response = await api.post(
                "/parent-links/request",
                {
                    parentEmail,
                    relationship,
                }
            );

            setMessage(response.data.message);
            setParentEmail("");
            setRelationship("father");

            await fetchRequests();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Something went wrong."
            );
        } finally {
            setLoading(false);
        }
    };

    // Accept or Reject request
    const handleRequestAction = async (requestId, action) => {
        setActionLoading(requestId);
        setMessage("");
        setError("");

        try {
            const response = await api.patch(
                `/parent-links/${action}/${requestId}`
            );

            setMessage(response.data.message);

            await fetchRequests();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to process request."
            );
        } finally {
            setActionLoading(null);
        }
    };

    return (
        <main className="family-connections-page">
            <header className="family-page-heading"><div><span className="family-eyebrow">PARENTCARE • YOUR SUPPORT CIRCLE</span><h1>Family Connections</h1><p>Connect with parents and trusted family members to coordinate care.</p></div></header>

            <p>
                Connect with your parents and family members.
            </p>

            {/* Feedback Messages */}
            {message && <div className="family-feedback success">{message}</div>}
            {error && <div className="family-feedback error">{error}</div>}

            {/* Send Request Form */}
            <section className="family-panel family-request-panel">
                <h2>Send Connection Request</h2>

                <form onSubmit={handleSubmit}>
                    <div>
                        <label>Family Member Email</label>

                        <input
                            type="email"
                            value={parentEmail}
                            onChange={(e) =>
                                setParentEmail(e.target.value)
                            }
                            placeholder="Enter email address"
                            required
                        />
                    </div>

                    <div>
                        <label>Relationship</label>

                        <select
                            value={relationship}
                            onChange={(e) =>
                                setRelationship(e.target.value)
                            }
                        >
                            <option value="father">Father</option>
                            <option value="mother">Mother</option>
                            <option value="father_in_law">
                                Father-in-law
                            </option>
                            <option value="mother_in_law">
                                Mother-in-law
                            </option>
                            <option value="grandfather">
                                Grandfather
                            </option>
                            <option value="grandmother">
                                Grandmother
                            </option>
                            <option value="guardian">Guardian</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <button type="submit" disabled={loading}>
                        {loading
                            ? "Sending..."
                            : "Send Connection Request"}
                    </button>
                </form>
            </section>

            {/* Sent Requests */}
            <section className="family-panel">
                <h2>Sent Requests</h2>

                {fetching ? (
                    <p>Loading...</p>
                ) : sentRequests.length === 0 ? (
                    <p>No sent requests found.</p>
                ) : (
                    sentRequests.map((request) => (
                        <div className="family-request-card" key={request._id}>
                            <div className="family-request-info"><h3>{request.parent?.name}</h3><p>{request.parent?.email}</p><p>Relationship: {request.relationship} · Status: {request.status}</p></div>
                        </div>
                    ))
                )}
            </section>

            {/* Received Requests */}
            <section className="family-panel">
                <h2>Received Requests</h2>

                {fetching ? (
                    <p>Loading...</p>
                ) : receivedRequests.length === 0 ? (
                    <p>No received requests found.</p>
                ) : (
                    receivedRequests.map((request) => (
                        <div className="family-request-card" key={request._id}>
                            <div className="family-request-info"><h3>{request.familyMember?.name}</h3><p>{request.familyMember?.email}</p><p>Relationship: {request.relationship} · Status: {request.status}</p></div>

                            {request.status === "pending" && (
                                <div className="family-request-actions">
                                    <button
                                        onClick={() =>
                                            handleRequestAction(
                                                request._id,
                                                "accept"
                                            )
                                        }
                                        disabled={actionLoading !== null}
                                    >
                                        {actionLoading === request._id
                                            ? "Processing..."
                                            : "Accept"}
                                    </button>

                                    <button
                                        onClick={() =>
                                            handleRequestAction(
                                                request._id,
                                                "reject"
                                            )
                                        }
                                        disabled={actionLoading !== null}
                                    >
                                        Reject
                                    </button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </section>
        </main>
    );
};

export default ParentLink;


const querySSLCommerzTransaction = async (tranId) => {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;

    const isSandbox =
        process.env.SSLCOMMERZ_IS_SANDBOX !== "false";

    // Check credentials
    if (!storeId || !storePassword) {
        throw new Error(
            "SSLCommerz credentials are not configured."
        );
    }

    // Validate transaction ID
    if (
        !tranId ||
        typeof tranId !== "string" ||
        !tranId.trim()
    ) {
        throw new Error(
            "Valid transaction ID is required."
        );
    }

    const normalizedTranId = tranId.trim();

    // Select Sandbox or Live API
    const baseURL = isSandbox
        ? "https://sandbox.sslcommerz.com"
        : "https://securepay.sslcommerz.com";

    const queryURL = new URL(
        "/validator/api/merchantTransIDvalidationAPI.php",
        baseURL
    );

    // Prepare API parameters
    const params = new URLSearchParams({
        tran_id: normalizedTranId,
        store_id: storeId,
        store_passwd: storePassword,
        format: "json",
    });

    queryURL.search = params.toString();

    try {
        // Request transaction information
        const response = await fetch(queryURL, {
            method: "GET",
            headers: {
                Accept: "application/json",
            },
            signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
            throw new Error(
                `SSLCommerz query API returned HTTP ${response.status}.`
            );
        }

        const responseText = await response.text();

        // Parse JSON response
        let data;

        try {
            data = JSON.parse(responseText);
        } catch {
            throw new Error(
                "Invalid JSON response from SSLCommerz."
            );
        }

        // Verify API connection
        if (!data || data.APIConnect !== "DONE") {
            throw new Error(
                "SSLCommerz transaction query authentication failed."
            );
        }

        // Normalize transaction records
        const transactions = Array.isArray(data.element)
            ? data.element
            : data.element
                ? [data.element]
                : [];

        // Find all matching transaction records
        const matchingTransactions = transactions.filter(
            (item) =>
                item &&
                String(item.tran_id || "") === normalizedTranId
        );

        if (matchingTransactions.length === 0) {
            return {
                found: false,
                status: "NOT_FOUND",
                transaction: null,
            };
        }

        // Prefer successful transactions over pending/failed records
        const transaction =
            matchingTransactions.find((item) =>
                ["VALID", "VALIDATED"].includes(
                    String(item.status || "").toUpperCase()
                )
            ) ||
            matchingTransactions.find((item) =>
                String(item.status || "").toUpperCase() === "PENDING"
            ) ||
            matchingTransactions.find((item) =>
                String(item.status || "").toUpperCase() === "FAILED"
            );

        if (!transaction) {
            throw new Error(
                "No recognized transaction status received from SSLCommerz."
            );
        }

        const status = String(
            transaction.status || ""
        ).toUpperCase();

        return {
            found: true,
            status,
            transaction,
        };

    } catch (error) {
        console.error(
            "SSLCommerz Transaction Query Error:",
            error.message
        );

        throw error;
    }
};


module.exports = {
    querySSLCommerzTransaction,
};

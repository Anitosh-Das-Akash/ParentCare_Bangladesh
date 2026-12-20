
const validateSSLCommerzTransaction = async (valId) => {
    try {
        const storeId = process.env.SSLCOMMERZ_STORE_ID;
        const storePassword =
            process.env.SSLCOMMERZ_STORE_PASSWORD;

        const isSandbox =
            process.env.SSLCOMMERZ_IS_SANDBOX !== "false";

        // Check credentials
        if (!storeId || !storePassword) {
            throw new Error(
                "SSLCommerz credentials are not configured."
            );
        }

        // Validate validation ID
        if (
            !valId ||
            typeof valId !== "string" ||
            !valId.trim()
        ) {
            throw new Error(
                "Valid SSLCommerz validation ID is required."
            );
        }

        const normalizedValId = valId.trim();

        // Select Sandbox or Live API
        const baseURL = isSandbox
            ? "https://sandbox.sslcommerz.com"
            : "https://securepay.sslcommerz.com";

        const validationURL = new URL(
            "/validator/api/validationserverAPI.php",
            baseURL
        );

        // Prepare API parameters
        const params = new URLSearchParams({
            val_id: normalizedValId,
            store_id: storeId,
            store_passwd: storePassword,
            format: "json",
        });

        validationURL.search = params.toString();

        // Request validation from SSLCommerz
        const response = await fetch(validationURL, {
            method: "GET",
            headers: {
                Accept: "application/json",
            },
            signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
            throw new Error(
                `SSLCommerz validation API returned HTTP ${response.status}.`
            );
        }

        const responseText = await response.text();

        let validationData;

        try {
            validationData = JSON.parse(responseText);
        } catch {
            throw new Error(
                "SSLCommerz returned an invalid JSON response."
            );
        }

        // Validate response structure
        if (
            !validationData ||
            typeof validationData !== "object" ||
            Array.isArray(validationData)
        ) {
            throw new Error(
                "Invalid response from SSLCommerz."
            );
        }

        // Verify returned validation ID
        if (
            !validationData.val_id ||
            String(validationData.val_id) !== normalizedValId
        ) {
            throw new Error(
                "SSLCommerz validation ID mismatch."
            );
        }

        // Verify transaction status
        const status = String(
            validationData.status || ""
        ).toUpperCase();

        if (
            !["VALID", "VALIDATED"].includes(status)
        ) {
            throw new Error(
                `SSLCommerz transaction is not valid. Status: ${status || "UNKNOWN"}`
            );
        }

        return validationData;

    } catch (error) {
        console.error(
            "SSLCommerz Validation Service Error:",
            error.message
        );

        throw error;
    }
};

module.exports = {
    validateSSLCommerzTransaction,
};

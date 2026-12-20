const adminMiddleware = (req, res, next) => {
    try {
        // Check whether user is authenticated
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }

        // Check admin role
        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Access denied. Admin permission required.",
            });
        }

        // Admin verified
        next();

    } catch (error) {
        console.error("Admin Authorization Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error.",
        });
    }
};

module.exports = adminMiddleware;
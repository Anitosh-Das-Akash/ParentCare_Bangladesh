
require("dotenv").config();

const mongoose = require("mongoose");

const migrateUserRoles = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Connected");

        const result = await mongoose.connection
            .collection("users")
            .updateMany(
                {
                    role: {
                        $in: ["family_member", "parent"],
                    },
                },
                {
                    $set: {
                        role: "user",
                    },
                }
            );

        console.log("User Role Migration Completed");
        console.log("Matched Users:", result.matchedCount);
        console.log("Updated Users:", result.modifiedCount);

    } catch (error) {
        console.error("Migration Error:", error.message);

    } finally {
        await mongoose.disconnect();
    }
};

migrateUserRoles();

require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./src/models/user.model");

const promoteUserToAdmin = async () => {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

    if (!process.env.MONGO_URI || !email) {
        throw new Error("MONGO_URI and ADMIN_EMAIL must be configured.");
    }

    await mongoose.connect(process.env.MONGO_URI);

    const user = await User.findOne({ email }).select("_id email role");

    if (!user) {
        throw new Error(`No account found for ${email}. Register the account first.`);
    }

    if (user.role === "admin") {
        console.log(`${email} already has the admin role.`);
        return;
    }

    await User.updateOne(
        { _id: user._id },
        { $set: { role: "admin" } },
        { runValidators: true }
    );

    console.log(`Admin role granted to ${email}.`);
};

promoteUserToAdmin()
    .catch((error) => {
        console.error("Admin Role Setup Failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    });

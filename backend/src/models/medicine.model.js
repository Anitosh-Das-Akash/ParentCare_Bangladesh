const mongoose = require("mongoose");

const medicineSchema = new mongoose.Schema(
    {
        careRecipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        medicineName: { type: String, required: true, trim: true, maxlength: 120 },
        dosage: { type: String, required: true, trim: true, maxlength: 120 },
        instructions: { type: String, trim: true, maxlength: 1000, default: "" },
        frequency: { type: String, enum: ["once_daily", "twice_daily", "three_times_daily", "custom"], required: true },
        scheduleTimes: {
            type: [{ type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ }],
            validate: { validator: (times) => times.length > 0 && new Set(times).size === times.length, message: "At least one unique valid schedule time is required." },
        },
        startDate: { type: Date, required: true },
        endDate: { type: Date, default: null },
        prescriptionReference: { type: String, trim: true, maxlength: 500, default: "" },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

medicineSchema.pre("validate", function () {
    if (this.endDate && this.startDate && this.endDate < this.startDate) {
        this.invalidate("endDate", "End date cannot be before start date.");
    }
});

medicineSchema.index({ careRecipient: 1, isActive: 1, startDate: 1 });
module.exports = mongoose.model("Medicine", medicineSchema);

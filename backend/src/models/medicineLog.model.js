const mongoose = require("mongoose");

const medicineLogSchema = new mongoose.Schema(
    {
        medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true, index: true },
        careRecipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        scheduledFor: { type: Date, required: true },
        status: { type: String, enum: ["taken", "skipped", "missed"], required: true },
        note: { type: String, trim: true, maxlength: 500, default: "" },
        recordedAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

medicineLogSchema.index({ medicine: 1, scheduledFor: 1 }, { unique: true });
module.exports = mongoose.model("MedicineLog", medicineLogSchema);

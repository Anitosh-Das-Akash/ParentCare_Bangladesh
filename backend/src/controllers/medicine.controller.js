const mongoose = require("mongoose");
const Medicine = require("../models/medicine.model");
const MedicineLog = require("../models/medicineLog.model");
const ParentLink = require("../models/parentLink.model");
const Caregiver = require("../models/caregiver.model");
const CaregiverBooking = require("../models/caregiverBooking.model");

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

const canManageRecipient = async (userId, recipientId) => {
    if (userId.toString() === recipientId.toString()) return true;
    return Boolean(await ParentLink.exists({ familyMember: userId, parent: recipientId, status: "accepted" }));
};

const canCaregiverRecord = async (user, medicine) => {
    if (user.role !== "caregiver") return false;
    const caregiver = await Caregiver.findOne({ user: user._id }).select("_id");
    if (!caregiver) return false;
    const now = new Date();
    const dhakaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    const dayStart = new Date(`${dhakaDate}T00:00:00+06:00`);
    const dayEnd = new Date(`${dhakaDate}T23:59:59.999+06:00`);
    return Boolean(await CaregiverBooking.exists({
        caregiver: caregiver._id,
        careRecipient: medicine.careRecipient,
        status: "in_progress",
        startDate: { $lte: dayEnd },
        endDate: { $gte: dayStart },
    }));
};

const createMedicine = async (req, res) => {
    try {
        const { careRecipient, medicineName, dosage, instructions, frequency, scheduleTimes, startDate, endDate, prescriptionReference } = req.body;
        if (!validId(careRecipient)) return res.status(400).json({ success: false, message: "Valid care recipient is required." });
        if (!(await canManageRecipient(req.user._id, careRecipient))) return res.status(403).json({ success: false, message: "You are not authorized to manage this care recipient's medicines." });
        if (!medicineName?.trim() || !dosage?.trim() || !startDate || !Array.isArray(scheduleTimes) || !scheduleTimes.length) {
            return res.status(400).json({ success: false, message: "Medicine name, dosage, start date and schedule times are required." });
        }
        const medicine = await Medicine.create({ careRecipient, createdBy: req.user._id, medicineName, dosage, instructions, frequency, scheduleTimes, startDate, endDate: endDate || null, prescriptionReference });
        return res.status(201).json({ success: true, message: "Medicine added successfully.", medicine });
    } catch (error) {
        if (error.name === "ValidationError") return res.status(400).json({ success: false, message: error.message });
        console.error("Create Medicine Error:", error);
        return res.status(500).json({ success: false, message: "Unable to add medicine." });
    }
};

const getMedicines = async (req, res) => {
    try {
        const { careRecipientId } = req.params;
        if (!validId(careRecipientId)) return res.status(400).json({ success: false, message: "Invalid care recipient ID." });
        const isFamily = await canManageRecipient(req.user._id, careRecipientId);
        let isAssignedCaregiver = false;
        if (!isFamily && req.user.role === "caregiver") {
            const caregiver = await Caregiver.findOne({ user: req.user._id }).select("_id");
            isAssignedCaregiver = caregiver ? Boolean(await CaregiverBooking.exists({ caregiver: caregiver._id, careRecipient: careRecipientId, status: { $in: ["accepted", "in_progress", "awaiting_confirmation"] } })) : false;
        }
        if (!isFamily && !isAssignedCaregiver) return res.status(403).json({ success: false, message: "You are not authorized to view these medicines." });
        const medicines = await Medicine.find({ careRecipient: careRecipientId }).sort({ isActive: -1, startDate: -1 });
        return res.json({ success: true, medicines });
    } catch (error) {
        console.error("Get Medicines Error:", error);
        return res.status(500).json({ success: false, message: "Unable to load medicines." });
    }
};

const updateMedicine = async (req, res) => {
    try {
        const { medicineId } = req.params;
        if (!validId(medicineId)) return res.status(400).json({ success: false, message: "Invalid medicine ID." });
        const medicine = await Medicine.findById(medicineId);
        if (!medicine) return res.status(404).json({ success: false, message: "Medicine not found." });
        if (!(await canManageRecipient(req.user._id, medicine.careRecipient))) return res.status(403).json({ success: false, message: "Only the care recipient or accepted family member can change prescription details." });
        const allowed = ["medicineName", "dosage", "instructions", "frequency", "scheduleTimes", "startDate", "endDate", "prescriptionReference", "isActive"];
        for (const key of allowed) if (req.body[key] !== undefined) medicine[key] = req.body[key];
        await medicine.save();
        return res.json({ success: true, message: "Medicine updated successfully.", medicine });
    } catch (error) {
        if (error.name === "ValidationError") return res.status(400).json({ success: false, message: error.message });
        console.error("Update Medicine Error:", error);
        return res.status(500).json({ success: false, message: "Unable to update medicine." });
    }
};

const recordMedicineLog = async (req, res) => {
    try {
        const { medicineId } = req.params;
        const { scheduledFor, status, note } = req.body;
        if (!validId(medicineId)) return res.status(400).json({ success: false, message: "Invalid medicine ID." });
        if (!scheduledFor || !["taken", "skipped"].includes(status)) return res.status(400).json({ success: false, message: "A scheduled time and taken/skipped status are required." });
        const medicine = await Medicine.findById(medicineId);
        if (!medicine) return res.status(404).json({ success: false, message: "Medicine not found." });
        const familyAccess = await canManageRecipient(req.user._id, medicine.careRecipient);
        const caregiverAccess = await canCaregiverRecord(req.user, medicine);
        if (!familyAccess && !caregiverAccess) return res.status(403).json({ success: false, message: "You are not authorized to record medicine administration." });
        const date = new Date(scheduledFor);
        if (Number.isNaN(date.getTime())) return res.status(400).json({ success: false, message: "Invalid scheduled time." });
        if (!medicine.isActive || date < medicine.startDate || (medicine.endDate && date > medicine.endDate)) {
            return res.status(400).json({ success: false, message: "This medicine is not active for the selected date." });
        }
        const dhakaParts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Dhaka",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        }).formatToParts(date);
        const dhakaTime = `${dhakaParts.find((part) => part.type === "hour").value}:${dhakaParts.find((part) => part.type === "minute").value}`;
        if (!medicine.scheduleTimes.includes(dhakaTime)) return res.status(400).json({ success: false, message: "The selected time is not in the medicine schedule (Bangladesh time)." });
        const log = await MedicineLog.create({ medicine: medicine._id, careRecipient: medicine.careRecipient, recordedBy: req.user._id, scheduledFor: date, status, note });
        return res.status(201).json({ success: true, message: "Medicine activity recorded.", log });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "This scheduled dose has already been recorded." });
        if (error.name === "ValidationError") return res.status(400).json({ success: false, message: error.message });
        console.error("Record Medicine Log Error:", error);
        return res.status(500).json({ success: false, message: "Unable to record medicine activity." });
    }
};

const getMedicineLogs = async (req, res) => {
    try {
        const { medicineId } = req.params;
        if (!validId(medicineId)) return res.status(400).json({ success: false, message: "Invalid medicine ID." });
        const medicine = await Medicine.findById(medicineId);
        if (!medicine) return res.status(404).json({ success: false, message: "Medicine not found." });
        const familyAccess = await canManageRecipient(req.user._id, medicine.careRecipient);
        const caregiverAccess = await canCaregiverRecord(req.user, medicine);
        if (!familyAccess && !caregiverAccess) return res.status(403).json({ success: false, message: "You are not authorized to view this medicine history." });
        const logs = await MedicineLog.find({ medicine: medicineId }).populate("recordedBy", "name role").sort({ scheduledFor: -1 }).limit(200);
        return res.json({ success: true, logs });
    } catch (error) {
        console.error("Get Medicine Logs Error:", error);
        return res.status(500).json({ success: false, message: "Unable to load medicine history." });
    }
};

module.exports = { createMedicine, getMedicines, updateMedicine, recordMedicineLog, getMedicineLogs };

const ParentProfile = require("../models/parentProfile.model");

// Create or Update Parent Profile
const saveParentProfile = async (req, res) => {
  try {
    const {
      dateOfBirth,
      gender,
      address,
      district,
      city,
      profilePhoto,
      careNotes,
    } = req.body;

    const profileData = {
      dateOfBirth,
      gender,
      address,
      district,
      city,
      profilePhoto,
      careNotes,
    };

    const parentProfile = await ParentProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: profileData },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    return res.status(200).json({
      success: true,
      message: "Parent Profile saved successfully",
      parentProfile,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get My Parent Profile
const getMyParentProfile = async (req, res) => {
  try {
    const parentProfile = await ParentProfile.findOne({
      user: req.user._id,
    });

    return res.status(200).json({
      success: true,
      parentProfile,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  saveParentProfile,
  getMyParentProfile,
};

import Admin from "../models/Admin.js";

export const getAdminMail = async (req, res) => {
  try {
    const admin = await Admin.findById(req.admin.id)
      .select("email");

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    res.status(200).json({
      success: true,
      admin,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


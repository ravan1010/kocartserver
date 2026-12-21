import express from "express";
import AdminMail from "../models/AdminMail.js";

const router = express.Router();

router.post("/save-email", async (req, res) => {
  try {
    const { email, how } = req.body;

    if (!email || !how) {
      return res.status(400).json({
        success: false,
        message: "Email and how are required",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }

    const existingEmail = await AdminMail.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "Email already exists",
      });
    }

    const newEmail = await AdminMail.create({
      email: email.toLowerCase().trim(),
      how: how.trim(),
    });

    res.status(201).json({
      success: true,
      message: "Email saved successfully",
      data: newEmail,
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

export default router;




import QRCode from "qrcode";
import crypto from "crypto";
import QRCodeModel from "../models/QRCode.js";


export const createQR = async (req, res) => {
  try {
    const adminId = req.admin?.id;

    if (!adminId) {
      return res.status(401).json({
        message: "Unauthorized"
      });
    }

    // Check existing QR
    const existingQR = await QRCodeModel.findOne({
      adminId,
      isActive: true
    });

    if (existingQR) {
      return res.status(409).json({
        success: false,
        qrExists: true,
        message: "QR code already exists"
      });
    }

    // Generate secure token
    const token = crypto.randomBytes(32).toString("hex");

    // Hash token for database
    const tokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // QR payload for employee scanning
    const qrPayload = JSON.stringify({
      type: "EMPLOYEE_ATTENDANCE",
      token
    });

    // Generate QR image
    const qrImage = await QRCode.toDataURL(qrPayload);

    // Save QR in MongoDB
    const qr = await QRCodeModel.create({
      adminId,
      tokenHash,
      qrImage,
      name: "Employee Attendance QR",
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: "QR code created successfully",
      qr: {
        id: qr._id,
        name: qr.name,
        image: qr.qrImage,
        createdAt: qr.createdAt
      }
    });

  } catch (error) {
    console.error("Create QR error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "QR code already exists"
      });
    }

    return res.status(500).json({
      message: "Unable to create QR code"
    });
  }
};


export const getMyQR = async (req, res) => {
  try {
    const qr = await QRCodeModel.findOne({
      adminId: req.admin.id,
      isActive: true,
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    }).select("-tokenHash");

    if (!qr) {
      return res.status(404).json({
        success: false,
        qrExists: false,
        createQR: true,
        message: "QR code not found"
      });
    }

    return res.status(200).json({
      success: true,
      qrExists: true,
      qr: {
        id: qr._id,
        name: qr.name,
        image: qr.qrImage,
        createdAt: qr.createdAt
      }
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to get QR code"
    });
  }
};

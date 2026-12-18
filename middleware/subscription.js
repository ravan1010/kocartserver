
import Subscription from "../models/Subscription.js";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import QRCode from "../models/QRCode.js";
import Admin from "../models/Admin.js";

dotenv.config();

export const checkSubscription = async (req, res, next) => {
  try {
    const adminId = req.admin?.id;

    if (!adminId) {
      return res.status(401).json({
        success: false,
        authenticatedRequired: true,
        message: "Invalid admin token",
      });
    }

    const admin = await Admin.findById(adminId)

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Admin not found"
      });
    }

    const latitude = admin.AdminLocation?.coordinates[1];
    const longitude = admin.AdminLocation?.coordinates[0];
    const BusinessName = admin.BusinessName;

    // Check missing or invalid location
    if (
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      latitude === 0 ||
      longitude === 0 ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180 ||
      !BusinessName?.trim()

    ) {
      return res.status(403).json({
        success: false,
        authenticated: true,
        user: req.admin,
        locationRequired: true,
        message: "Please update your business location and name",
        redirectTo: "/location-update",

      });
    }

    const qr = await QRCode.findOne({
      adminId,
      isActive: true,
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    });

    if (!qr) {
      return res.status(403).json({
        success: false,
        authenticated: true,
        user: req.admin,
        qrRequired: true,
        message: "Please create your attendance QR code",
        redirectTo: "/qr-create",
      });
    }

    const now = new Date();

    // Expire old subscriptions
    await Subscription.updateMany(
      {
        adminId,
        endDate: { $lte: now },
        status: { $in: ["TRIAL", "ACTIVE", "SCHEDULED"] },
      },
      {
        $set: { status: "EXPIRED" },
      }
    );

    // Activate eligible scheduled subscription
    await Subscription.updateMany(
      {
        adminId,
        startDate: { $lte: now },
        endDate: { $gt: now },
        status: "SCHEDULED",
        paymentStatus: { $in: ["PAID", "FREE"] },
      },
      {
        $set: { status: "ACTIVE" },
      }
    );

    // Find active subscription
    const subscription = await Subscription.findOne({
      adminId,
      startDate: { $lte: now },
      endDate: { $gt: now },
      status: { $in: ["ACTIVE", "TRIAL"] },
    }).sort({ endDate: -1 });

    if (!subscription) {
      return res.status(403).json({
        success: false,
        authenticated: true,
        user: req.admin,
        subscriptionExpired: true,
        message: "Your subscription has expired. Please select a plan.",
        redirectTo: "/plan",
      });
    }

    req.subscription = subscription;
    req.qr = qr;

    next();

  } catch (error) {
    console.error("Subscription middleware:", error);

    return res.status(500).json({
      message: "Subscription verification failed",
    });
  }
};

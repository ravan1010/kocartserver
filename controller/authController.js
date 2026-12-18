
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";
import Subscription from "../models/Subscription.js";

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

export const AdmingoogleLogin = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({
        message: "Google credential required"
      });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();

    if (!payload?.email || !payload.email_verified) {
      return res.status(401).json({
        message: "Verified Google email required"
      });
    }

    let admin = await Admin.findOne({
      googleId: payload.sub
    });

    // Existing account
    if (!admin) {
      const existingEmail = await Admin.findOne({
        email: payload.email.toLowerCase()
      });

      if (existingEmail) {
        return res.status(409).json({
          message: "Email already registered. Contact support."
        });
      }

      admin = await Admin.create({
        googleId: payload.sub,
        name: payload.name,
        email: payload.email.toLowerCase(),
        profileImage: payload.picture,
        role: "VENDOR"
      });

      // Start 28-day trial
      const start = new Date();
      const end = new Date(start);
      end.setDate(end.getDate() + 28);

      await Subscription.create({
        adminId: admin._id,
        plan: "FREE_TRIAL",
        status: "TRIAL",
        trialStart: start,
        trialEnd: end
      });
    }

    if (!admin.isActive) {
      return res.status(403).json({
        message: "Account disabled"
      });
    }

    const token = jwt.sign(
      {
        id: admin._id,
        role: admin.role
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("at", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.SAMESITE,
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role
      },
      isNewAccount: !admin.createdAt || false
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Google login failed"
    });
  }
};

export const updateAdminLocation = async (req, res) => {
  try {
    const { BusinessName, latitude, longitude } = req.body;
console.log(latitude, longitude, BusinessName)
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180 ||
      latitude === 0 ||
      longitude === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid location coordinates required"
      });
    }

    const admin = await Admin.findByIdAndUpdate(
      req.admin.id,
      {
        $set: {
          "BusinessName": BusinessName.trim(),
          "AdminLocation.coordinates.1": latitude,
          "AdminLocation.coordinates.0": longitude,
        }
      },
      { new: true }
    ).select("AdminLocation");

    return res.status(200).json({
      success: true,
      message: "Business location updated",
      location: admin.AdminLocation
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Location update failed"
    });
  }
};




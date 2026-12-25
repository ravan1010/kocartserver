
import mongoose from "mongoose";
import bcrypt from "bcrypt";

const AdminSchema = new mongoose.Schema(
  {
    googleId: String,
    name: String,
    email: String,
    profileImage: String,

    BusinessName: {
      type: String,
    },

    fcmToken: {
      type: String,
      default: null,
    },

    AdminLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: [0, 0],
      },
    },


    loginSessions: [
      {
        sessionId: {
          type: String,
          required: true,
        },
        expiresAt: {
          type: Date,
          required: true,
        },
      },
    ],

    isActive: {
      type: Boolean,
      default: true
    },

    lastLogin: {
      type: Date,
      default: Date.now,
    },

    resetPasswordToken: String,
    resetPasswordExpareAt: Date,
    verificationToken: String,
    verificationTokenExpareAt: Date,
  },
  { timestamps: true }
);

AdminSchema.index({ AdminLocation: "2dsphere" });

const Admin =
  mongoose.models.admin ||
  mongoose.model("Admin", AdminSchema);

export default Admin;

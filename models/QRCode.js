
import mongoose from "mongoose";

const qrSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Admin",
    required: true,
    unique: true,
    index: true
  },

  tokenHash: {
    type: String,
    required: true,
    unique: true
  },

  qrImage: {
    type: String,
    required: true
  },

  name: {
    type: String,
    default: "Employee Attendance QR"
  },

  isActive: {
    type: Boolean,
    default: true
  },

  expiresAt: {
    type: Date,
    default: null
  }

}, { timestamps: true });

export default mongoose.model("QRCode", qrSchema);

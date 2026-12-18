
import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
      index: true,
    },

    plan: {
      type: String,
      enum: ["FREE_TRIAL", "BASIC", "PRO", "PREMIUM"],
      required: true,
    },

    status: {
      type: String,
      enum: ["TRIAL", "SCHEDULED", "ACTIVE", "EXPIRED", "CANCELLED"],
      default: "SCHEDULED",
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date, 
      required: true,
    },

    amount: {
      type: Number,
      default: 0,
    },

    paymentId: {
      type: String,
      default: null,
    },

    paymentStatus: {
      type: String,
      enum: ["FREE", "PENDING", "PAID", "FAILED"],
      default: "FREE",
    },
  },
  { timestamps: true }
);

subscriptionSchema.index({ adminId: 1, startDate: 1 });

export default mongoose.model("Subscription", subscriptionSchema);

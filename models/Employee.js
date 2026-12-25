
import mongoose from "mongoose";

const employeeSchema = new mongoose.Schema({

    adminId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Admin",
    },

    googleId: String,
    name: String,
    email: String,
    profileImage: String,

    Department: String,
    employeeID: String,

    loginSessionIdWeb: {
        type: String,
        default: null,
    },

    loginSessionExpiresAtWeb: {
        type: Date,
        default: null,
    },

    loginBlockedUntilWeb: {
        type: Date,
        default: null,
    },

      loginSessionId: {
        type: String,
        default: null,
    },

    loginSessionExpiresAt: {
        type: Date,
        default: null,
    },

    loginBlockedUntil: {
        type: Date,
        default: null,
    },

    isActive: {
        type: Boolean,
        default: true
    },

    joinedAt: {
        type: Date,
        default: Date.now
    }

}, { timestamps: true });

// Same email can belong to different businesses,
// but not twice within the same business.
employeeSchema.index(
    { adminId: 1, email: 1 },
    { unique: true }
);

export default mongoose.model("Employee", employeeSchema);

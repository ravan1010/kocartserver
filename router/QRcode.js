
import express from "express";

import { adminAuth } from "../middleware/admin_auth.js";
import { checkSubscription } from "../middleware/subscription.js";

import {
  createQR,
  getMyQR
} from "../controller/qrController.js";

const router = express.Router();

// Get existing QR
router.get(
  "/my",
  adminAuth,
  checkSubscription,
  getMyQR
);

// Create QR
router.post(
  "/create",
  adminAuth,
  createQR
);

export default router;

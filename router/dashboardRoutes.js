
import express from "express";
import { getAdminDashboard } from "../controller/dashboardController.js";
import { adminAuth } from "../middleware/admin_auth.js";

const router = express.Router();

router.get("/getAdminDashboard", adminAuth, getAdminDashboard);

export default router;

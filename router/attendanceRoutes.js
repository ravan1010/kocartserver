import express from "express";

import {
  getAllAdminEmployees,
  getAllEmployeeAttendance,
} from "../controller/attendanceController.js";

import { adminAuth } from "../middleware/admin_auth.js";

const router = express.Router();

router.get(
  "/to/admin",
  adminAuth,
  getAllEmployeeAttendance
);

router.get("/admin/all", adminAuth, getAllAdminEmployees);

export default router;
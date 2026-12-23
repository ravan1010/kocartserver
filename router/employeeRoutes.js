
import express from "express";

import {
  getAdminEmployees,
  getAdminEmployeeById,
  updateEmployeeStatus,
  deleteEmployee,
} from "../controller/employeeController.js";

import { adminAuth } from "../middleware/admin_auth.js";
   
const router = express.Router();

router.get("/", adminAuth, getAdminEmployees);
router.get("/:id", adminAuth, getAdminEmployeeById);
router.patch("/:id/status", adminAuth, updateEmployeeStatus);
router.patch("/business/:id", adminAuth, deleteEmployee);

export default router; 

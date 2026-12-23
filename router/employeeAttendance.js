
import express from "express";
import { employeeCheckIn, employeeCheckOut, getAttendanceStatus, verifyEmployeeAttendance } from "../controller/employeeAttendance.js"
import { appEmployeeAuth, employeeAuth } from "../middleware/employee_auth.js"
const router = express.Router();

router.get(
  "/employee/attendance/status",
  employeeAuth,
  getAttendanceStatus
);

router.post(    
  "/employee/attendance/verify",
  employeeAuth,
  verifyEmployeeAttendance
);

router.post(
  "/employee/attendance/check-in",
  employeeAuth,
  employeeCheckIn
);

router.post(
  "/employee/attendance/check-out",
  employeeAuth,
  employeeCheckOut
);



//-------------------------------------------------app------------------------------------------------------------
router.get(
  "/app/employee/attendance/status",
  appEmployeeAuth,
  getAttendanceStatus
);

router.post(   
  "/app/employee/attendance/verify",
  appEmployeeAuth,
  verifyEmployeeAttendance
);

router.post(
  "/app/employee/attendance/check-in",
  appEmployeeAuth,
  employeeCheckIn
);

router.post(
  "/app/employee/attendance/check-out",
  appEmployeeAuth,
  employeeCheckOut
);


export default router;

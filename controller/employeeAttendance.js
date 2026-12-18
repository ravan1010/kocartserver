import crypto from "crypto";

import Attendance from "../models/Attendance.js";
import QRCodeModel from "../models/QRCode.js";
import Employee from "../models/Employee.js";
import Admin from "../models/Admin.js";

import checkDistance from "../utils/checkDistance.js";

// VERIFY QR TOKEN
const verifyAttendanceQR = async (qrCode) => {
  try {
    const parsed = JSON.parse(qrCode);

    if (
      parsed.type !== "EMPLOYEE_ATTENDANCE" ||
      !parsed.token
    ) {
      return null;
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(parsed.token)
      .digest("hex");

    const qr = await QRCodeModel.findOne({
      tokenHash,
      isActive: true,
    });

    if (!qr) return null;

    if (qr.expiresAt && qr.expiresAt < new Date()) {
      return null;
    }

    return qr;
  } catch {
    return null;
  }
};


// VERIFY QR, EMPLOYEE, ADMIN AND LOCATION
const verifyAttendanceRequest = async (
  employeeId,
  qrCode,
  lat,
  lng
) => {
  // 1. Validate coordinates
  const employeeLat = Number(lat);
  const employeeLng = Number(lng);

  if (
    !Number.isFinite(employeeLat) ||
    !Number.isFinite(employeeLng) ||
    Math.abs(employeeLat) > 90 || 
    Math.abs(employeeLng) > 180
  ) {
    return {
      success: false,
      status: 400,
      message: "Invalid employee location",
    };
  }

  // 2. Verify QR
  const qr = await verifyAttendanceQR(qrCode);

  if (!qr) {
    return {
      success: false,
      status: 400,
      message: "Invalid or expired QR code",
    };
  }

  console.log("qr : ", qr)

  // 3. Get employee
  const employee = await Employee.findById(employeeId);

  if (!employee) {
    return {
      success: false,
      status: 404,
      message: "Employee not found",
    };
  }
    console.log("employee : ", employee)


  // 4. Verify employee belongs to QR admin
  if (String(employee.adminId) !== String(qr.adminId)) {
    return {
      success: false,
      status: 403,
      message: "This QR code does not belong to your business",
    };
  }

  // 5. Get admin location
  const admin = await Admin.findById(qr.adminId);

    console.log("admin : ", admin)


  if (!admin) {
    return {
      success: false,
      status: 404,
      message: "Admin not found",
    };
  }

  const coordinates = admin.AdminLocation?.coordinates;

  console.log("coordinates : ", coordinates)

  if (
    !Array.isArray(coordinates) ||
    coordinates.length !== 2
  ) {
    return {
      success: false,
      status: 400,
      message: "Admin location is not configured",
    };
  }

  const [adminLng, adminLat] = coordinates;



  if (
    !Number.isFinite(adminLat) ||
    !Number.isFinite(adminLng) ||
    (adminLat === 0 && adminLng === 0)
  ) {
    return {
      success: false,
      status: 400,
      message: "Admin location is not configured",
    };
  }

  // 6. Calculate distance
  const distance = checkDistance(
    employeeLat,
    employeeLng,
    adminLat,
    adminLng
  );

  if (distance > 250) {
    return {
      success: false,
      status: 403,
      message: `You are ${Math.round(distance)} metres away. You must be within 100 metres.`,
    };
  }

  return {
    success: true,
    adminId: qr.adminId,
    location: {
      lat: employeeLat,
      lng: employeeLng,
    },
    distance: Math.round(distance),
  };
};


// CHECK ATTENDANCE STATUS
export const getAttendanceStatus = async (req, res) => {
  try {
    const employeeId = req.employee.id;

    const attendance = await Attendance.findOne({
      employeeId,
      status: "checked_in",
      checkOut: null,
    }).sort({ checkIn: -1 });

    return res.status(200).json({
      success: true,
      checkedIn: !!attendance,
      attendance,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Unable to get attendance status",
    });
  }
};

// verify employee
export const verifyEmployeeAttendance = async (req, res) => {
  try {
    const { qrCode, lat, lng } = req.body;

    if (!qrCode || lat === undefined || lng === undefined) {
      return res.status(400).json({
        success: false,
        message: "QR code and location are required",
      });
    }

    const result = await verifyAttendanceRequest(
      req.employee.id,
      qrCode,
      lat,
      lng
    );

    if (!result.success) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Location verified. Please capture your selfie.",
      distance: result.distance,
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Verification failed",
    });
  }
};


// CHECK IN
export const employeeCheckIn = async (req, res) => {
  try {
    const employeeId = req.employee.id;
    const { qrCode, lat, lng } = req.body;

    if (!qrCode || lat === undefined || lng === undefined) {
      return res.status(400).json({
        success: false,
        message: "QR code and location are required",
      });
    }

    // Verify employee, admin, QR and distance
    const verification = await verifyAttendanceRequest(
      employeeId,
      qrCode,
      lat,
      lng
    );

    if (!verification.success) {
      return res.status(verification.status).json({
        success: false,
        message: verification.message,
      });
    }

    // Check existing active attendance
    const existing = await Attendance.findOne({
      employeeId,
      status: "checked_in",
      checkOut: null,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You are already checked in",
      });
    }

    const attendance = await Attendance.create({
      employeeId,
      adminId: verification.adminId,
      checkIn: new Date(),
      checkInLocation: verification.location,
      status: "checked_in",
    });

    return res.status(201).json({
      success: true,
      message: "Check-in successful",
      attendance,
    });

  } catch (error) {
    console.error("Check-in error:", error);

    return res.status(500).json({
      success: false,
      message: "Check-in failed",
    });
  }
};


// CHECK OUT
export const employeeCheckOut = async (req, res) => {
  try {
    const employeeId = req.employee.id;
    const { qrCode, lat, lng } = req.body;

    if (!qrCode || lat === undefined || lng === undefined) {
      return res.status(400).json({
        success: false,
        message: "QR code and location are required",
      });
    }

    // Verify employee, admin, QR and distance
    const verification = await verifyAttendanceRequest(
      employeeId,
      qrCode,
      lat,
      lng
    );

    if (!verification.success) {
      return res.status(verification.status).json({
        success: false,
        message: verification.message,
      });
    }

    const attendance = await Attendance.findOne({
      employeeId,
      adminId: verification.adminId,
      status: "checked_in",
      checkOut: null,
    });

    if (!attendance) {
      return res.status(400).json({
        success: false,
        message: "No active check-in found",
      });
    }

    attendance.checkOut = new Date();
    attendance.checkOutLocation = verification.location;
    attendance.status = "checked_out";

    await attendance.save();

    return res.status(200).json({
      success: true,
      message: "Check-out successful",
      attendance,
    });

  } catch (error) {
    console.error("Check-out error:", error);

    return res.status(500).json({
      success: false,
      message: "Check-out failed",
    });
  }
};
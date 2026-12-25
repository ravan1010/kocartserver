
import Employee from "../models/Employee.js";
import Admin from "../models/Admin.js";
import mongoose from "mongoose";
import EmployeeCounter from "../models/EmployeeCounter.js";



const generateEmployeeID = async (adminId) => {
  let counter;

  try {
    counter = await EmployeeCounter.findOneAndUpdate(
      { adminId },
      { $inc: { sequence: 1 } },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );
  } catch (error) {
    // Handle simultaneous first-time counter creation
    if (error.code !== 11000) throw error;

    counter = await EmployeeCounter.findOneAndUpdate(
      { adminId },
      { $inc: { sequence: 1 } },
      { new: true }
    );
  }

  return `EMP${String(counter.sequence).padStart(9, "0")}`;
};


export const employeeJoinBusiness = async (req, res) => {
  try {
    const { email, Department } = req.body;

    if (!email || !Department?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Business email and Department are required",
      });
    }

    if (!req.employee?.id) {
      return res.status(401).json({
        success: false,
        message: "Please login with employee email first",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const departmentName = Department.trim();

    // 1. Find business admin
    const admin = await Admin.findOne({
      email: normalizedEmail,
      isActive: true,
    });

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Business not found",
      });
    }

    // 2. Find logged-in employee
    const employee = await Employee.findById(req.employee.id);

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee account not found. Please login again.",
      });
    }

    // 3. Check existing business
    if (
      employee.adminId &&
      employee.adminId.toString() !== admin._id.toString()
    ) {
      return res.status(409).json({
        success: false,
        message: "Employee already belongs to another business",
      });
    }

    // 4. Generate ID only for first business connection
    if (!employee.adminId) {
      const existingEmployee = await Employee.findOne({
        adminId: admin._id,
        email: employee.email,
      });

      if (existingEmployee) {
        return res.status(409).json({
          success: false,
          message: "Employee already registered in this business",
        });
      }

      const employeeID = await generateEmployeeID(admin._id);

      employee.adminId = admin._id;
      employee.employeeID = employeeID;
    }

    // 5. Save department
    employee.Department = departmentName;

    await employee.save();

    return res.status(200).json({
      success: true,
      message: "Business connected successfully",
      employee: {
        name: employee.name,
        email: employee.email,
        Department: employee.Department,
        employeeID: employee.employeeID,
        adminId: employee.adminId,
      },
    });

  } catch (error) {
    console.error("Employee Join Business:", error);

    res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};


export const employeeLeaveBusiness = async (req, res) => {
  try {
    const employeeId = req.employee.id;

    const employee = await Employee.findById(employeeId);

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found"
      });
    }

    if (!employee.adminId) {
      return res.status(400).json({
        success: false,
        message: "You are not connected to any business"
      });
    }
 
    employee.adminId = null;
    employee.isActive = true;
    await employee.save();

    return res.status(200).json({
      success: true,
      message: "Successfully left the business"
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong"
    });
  }
};


export const getEmployeeProfile = async (req, res) => {
  try {
    const employee = await Employee.findById(req.employee.id)
      .select("email adminId")
      .populate("adminId", "BusinessName");

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    return res.status(200).json({
      success: true,
      employee: {
        email: employee.email,
        BusinessName: employee.adminId?.BusinessName || "Not available",
      },
    });
  } catch (error) {
    console.error("Employee profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch employee profile",
    });
  }
};


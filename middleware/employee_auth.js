import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config()


import Employee from "../models/Employee.js";
import Admin from "../models/Admin.js";


export const employeeAuth = async (req, res, next) => {
  const token = req.cookies?.EM;

  if (!token) {
    return res.status(401).json({
      success: false,
      authenticated: false,
      message: "Please login",
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWTOTPKEY
    );

    // Old tokens without sid are not accepted
    if (!decoded.id || !decoded.sid) {
      return res.status(401).json({
        success: false,
        message: "Please login again",
      });
    }

    const employee = await Employee.findById(decoded.id);

    if (
      !employee ||
      employee.loginSessionIdWeb !== decoded.sid ||
      !employee.loginSessionExpiresAtWeb ||
      employee.loginSessionExpiresAtWeb <= new Date()
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again.",
      });
    }

    req.employee = decoded;

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }
};

export const checkBusinessMail = async (req, res, next) => {
  const employeeId = req.employee.id;

  if (!employeeId) {
    return res.status(401).json({
      success: false,
      message: "Employee login required"
    });
  }

  try {

    const employee = await Employee.findById(employeeId);

    if (!employee) {
      return res.status(403).json({
        success: false,
        BusinessmailRequired: true,
        message: "Employee account not found or inactive"
      });
    }

    if (!employee.adminId) {
      return res.status(403).json({
        success: false,
        BusinessmailRequired: true,
        message: "Please connect with your business"
      });
    }

    const admin = await Admin.findById(employee.adminId);

    if (!admin || !employee.isActive || employee.adminId === null) {
      return res.status(403).json({
        success: false,
        message: "Business account not found OR use account not active",
        BusinessmailnotFound: true,
      });
    }
  
    req.admin = admin
    next();

  } catch (error) {
    console.error("Employee Auth Error:", error);

    return res.status(401).json({
      success: false,
      redirect: "/employee/business-login",
      message: "Invalid or expired session"
    });
  }
};



//app auth

export const appEmployeeAuth = async (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "No token",
    });
  }

  try {
    const decoded = jwt.verify(
  token,
  process.env.JWT_SECRET
);

    if (!decoded.id || !decoded.sid) {
      return res.status(401).json({
        success: false,
        message: "Please login again",
      });
    }

    const employee = await Employee.findById(decoded.id);

    if (
      !employee ||
      employee.loginSessionIdWeb !== decoded.sid ||
      !employee.loginSessionExpiresAtWeb ||
      employee.loginSessionExpiresAtWeb <= new Date()
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired or logged out",
      });
    }

    req.employee = decoded;

    next();

  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Invalid token",
    });
  }
};







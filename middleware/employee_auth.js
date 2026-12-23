import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config()


import Employee from "../models/Employee.js";
import Admin from "../models/Admin.js";


export const employeeAuth = async (req, res, next) => {
    const token = req.cookies?.EM
     
    if (!token) {
      return res.status(401).json({
        success: false,
        authenticated: false,
        authenticatedRequired: true,
        message: "Please login",
      });
    }
    
    try {
        const decoded = jwt.verify(token, process.env.JWTOTPKEY)

        req.employee = decoded

        next()
        
        
    } catch (error) {
        res.status(400).json("soming wrong")
    }
}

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

export const appEmployeeAuth = (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({
      message: "No token",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.employee = decoded;

    next();
  } catch (err) {
    return res.status(401).json({
      message: "Invalid token",
    });
  }
};







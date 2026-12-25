import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import Admin from '../models/Admin.js';

dotenv.config()




export const adminAuth = async (req, res, next) => {
  const token = req.cookies?.toa;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Please login",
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
        loginAgain: true,
      });
    }

    const admin = await Admin.findById(decoded.id);

    if (
      !admin ||
      admin.loginSessionId !== decoded.sid ||
      !admin.loginSessionExpiresAt ||
      admin.loginSessionExpiresAt <= new Date()
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired or invalid",
      });
    }

req.admin = {
      id: admin._id,
      sid: decoded.sid,
    };

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }
};



//admin categorys
export const appadminAuth = (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({
      message: "No token",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.Atoken = decoded;

    next();
  } catch (err) {
    return res.status(401).json({
      message: "Invalid token",
    });
  }
};




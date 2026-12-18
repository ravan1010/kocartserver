import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config()




export const adminAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.toa;

    if (!token) {
      return res.status(401).json({
        success: false,
        authenticated: false,
        authenticatedRequired: true,
        message: "Please login",
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    req.admin = decoded;

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      authenticated: false,
      authenticatedRequired: true,
      message: "Invalid or expired token",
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




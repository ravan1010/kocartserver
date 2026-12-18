
import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import Employee from "../models/Employee.js";


export const getAllEmployeeAttendance = async (req, res) => {
  try {
    const {
      employeeId = "",
      month = "",
      page = 1,
      limit = 20,
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));

    const filter = {
      adminId: req.admin.id,
    };

    // Employee filter
    if (employeeId) {
      if (!mongoose.Types.ObjectId.isValid(employeeId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid employee ID",
        });
      }

      filter.employeeId = employeeId;
    }

    // Month filter
    if (month) {
      const [year, monthNumber] = month.split("-").map(Number);

      if (
        !year ||
        !monthNumber ||
        monthNumber < 1 ||
        monthNumber > 12
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid month",
        });
      }

      filter.checkIn = {
        $gte: new Date(Date.UTC(year, monthNumber - 1, 1)),
        $lt: new Date(Date.UTC(year, monthNumber, 1)),
      };
    }

    const skip = (currentPage - 1) * pageLimit;

    const [attendance, total] = await Promise.all([
      Attendance.find(filter)
        .populate("employeeId", "name email employeeId")
        .sort({ checkIn: -1 })
        .skip(skip)
        .limit(pageLimit),

      Attendance.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      attendance,
      pagination: {
        total,
        page: currentPage,
        limit: pageLimit,
        totalPages: Math.ceil(total / pageLimit),
      },
    });

  } catch (error) {
    console.error("Attendance fetch error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch attendance",
    });
  }
};


export const getAllAdminEmployees = async (req, res) => {
  try {
    const employees = await Employee.find({
      adminId: req.admin.id,
    })
      .select("_id name email employeeID")
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      employees,
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch employees",
    });
  }
};

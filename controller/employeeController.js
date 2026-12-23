
import Employee from "../models/Employee.js";
import Attendance from "../models/Attendance.js";


// Get today's date boundaries using India Standard Time
const getTodayISTRange = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());

  const values = {};

  parts.forEach((part) => {
    values[part.type] = Number(part.value);
  });

  const start = Date.UTC(
    values.year,
    values.month - 1,
    values.day
  ) - (5.5 * 60 * 60 * 1000);

  const end = start + 24 * 60 * 60 * 1000;

  return {
    start: new Date(start),
    end: new Date(end),
  };
};


//

export const getAdminEmployees = async (req, res) => {

  try {
    const adminId = req.admin.id;

    const {
      search = "",
      department = "",
      status = "",
      attendanceStatus = "all",
      page = 1,
      limit = 10,
    } = req.query;

    const filter = { adminId };

    // Search employees
    if (search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const regex = new RegExp(escapedSearch, "i");

      filter.$or = [
        { name: regex },
        { email: regex },
        { employeeID: regex },
      ];
    }

    // Department filter
    if (department && department !== "all") {
      filter.Department = department;
    }

    // Employee status filter
    if (status === "active") {
      filter.isActive = true;
    } else if (status === "inactive") {
      filter.isActive = false;
    }

    // Present / Absent attendance filter
    if (
      attendanceStatus === "present" ||
      attendanceStatus === "absent"
    ) {
      const { start, end } = getTodayISTRange();

      const presentEmployeeIds = await Attendance.distinct(
        "employeeId",
        {
          adminId,
          checkIn: {
            $gte: start,
            $lt: end,
          },
        }
      );

      if (attendanceStatus === "present") {
        filter._id = {
          $in: presentEmployeeIds,
        };
      } else {
        filter._id = {
          $nin: presentEmployeeIds,
        };
      }
    }

    // Pagination
    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));

    const [
      employees,
      total,
      totalEmployees,
      activeEmployees,
      inactiveEmployees,
      departments,
    ] = await Promise.all([
      Employee.find(filter)
        .select(
          "name email profileImage employeeID Department isActive"
        )
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize)
        .lean(),

      Employee.countDocuments(filter),

      Employee.countDocuments({ adminId }),

      Employee.countDocuments({
        adminId,
        isActive: true,
      }),

      Employee.countDocuments({
        adminId,
        isActive: false,
      }),

      Employee.distinct("Department", { adminId }),
    ]);

    res.status(200).json({
      success: true,

      employees,

      stats: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        onLeave: null,
      },

      departments: departments.filter(Boolean).sort(),

      pagination: {
        currentPage,
        totalPages: Math.ceil(total / pageSize),
        totalEmployees: total,
        limit: pageSize,
      },
    });

  } catch (error) {
    console.error("Get employees error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch employees",
    });
  }
};

export const getAdminEmployeeById = async (req, res) => {
  try {
    const employee = await Employee.findOne({
      _id: req.params.id,
      adminId: req.admin.id,
    }).select("-googleId");

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    res.json({ success: true, employee });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch employee",
    });
  }
};

export const updateEmployeeStatus = async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid employee status is required",
      });
    }

    const employee = await Employee.findOneAndUpdate(
      {
        _id: req.params.id,
        adminId: req.admin.id,
      },
      { $set: { isActive } },
      { new: true, runValidators: true }
    );

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    res.json({
      success: true,
      message: "Employee status updated",
      employee,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update employee status",
    });
  }
};

export const deleteEmployee = async (req, res) => {
  try {
     const employee = await Employee.findOneAndUpdate(
      {
        _id: req.params.id,
        adminId: req.admin.id,
      },
      { $set: { adminId : null } },
      { new: true, runValidators: true }
    );

    if (!employee) {
      return res.status(404).json({ 
        success: false,
        message: "Employee not found",
      });
    }

    res.json({
      success: true,
      message: "Employee deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete employee",
    });
  }
};






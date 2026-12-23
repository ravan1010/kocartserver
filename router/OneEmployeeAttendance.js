
import express from "express";
import Attendance from "../models/Attendance.js";
import Employee from "../models/Employee.js";
import { adminAuth } from "../middleware/admin_auth.js";

const router = express.Router();

router.get(
  "/employee/one/:employeeId/monthly-attendance", adminAuth,
  async (req, res) => {
    try {
      const adminId = req.admin?.id;
      const { employeeId } = req.params;
      const { month } = req.query; // YYYY-MM

      if (!adminId) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }

      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || "")) {
        return res.status(400).json({
          success: false,
          message: "Invalid month. Use YYYY-MM",
        });
      }

      const employee = await Employee.findOne({
        _id: employeeId,
        adminId,
      }).select("-password");

      if (!employee) {
        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }

      const [year, monthNumber] = month.split("-").map(Number);

      // Use local business timezone.
      // Change this if your business uses another timezone.
      const timezone = "Asia/Kolkata";

      const start = new Date(
        `${month}-01T00:00:00+05:30`
      );

      const end = new Date(
        `${year}-${String(monthNumber + 1).padStart(2, "0")}-01T00:00:00+05:30`
      );

      // Handle December
      if (monthNumber === 12) {
        end.setUTCFullYear(year + 1);
        end.setUTCMonth(0);
      }

      const records = await Attendance.find({
        adminId,
        employeeId,
        checkIn: {
          $gte: start,
          $lt: end,
        },
      }).sort({ checkIn: 1 });

      const daysInMonth = new Date(
        Date.UTC(year, monthNumber, 0)
      ).getUTCDate();

      const dailyMap = new Map();

      for (const record of records) {
        const date = new Intl.DateTimeFormat("en-CA", {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(record.checkIn);

        if (!dailyMap.has(date)) {
          dailyMap.set(date, {
            date,
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            checkInLocation: record.checkInLocation,
            checkOutLocation: record.checkOutLocation,
            sessions: [],
            workingMinutes: 0,
          });
        }

        const day = dailyMap.get(date);

        day.sessions.push({
          checkIn: record.checkIn,
          checkOut: record.checkOut,
          status: record.status,
          checkInLocation: record.checkInLocation,
          checkOutLocation: record.checkOutLocation,
        });

        if (record.checkIn && record.checkOut) {
          const minutes = Math.max(
            0,
            Math.floor(
              (new Date(record.checkOut) -
                new Date(record.checkIn)) / 60000
            )
          );

          day.workingMinutes += minutes;
        }

        if (
          !day.checkOut ||
          (record.checkOut &&
            new Date(record.checkOut) > new Date(day.checkOut))
        ) {
          day.checkOut = record.checkOut;
          day.checkOutLocation = record.checkOutLocation;
        }
      }

      let presentDays = 0;
      let absentDays = 0;
      let totalWorkingMinutes = 0;

      const attendance = [];

      for (let day = 1; day <= daysInMonth; day++) {
        const date =
          `${month}-${String(day).padStart(2, "0")}`;

        const record = dailyMap.get(date);

        const isFuture =
          new Date(`${date}T00:00:00+05:30`) > new Date();

        let status = "NO_RECORD";
        let workingMinutes = 0;

        if (record) {
          workingMinutes = record.workingMinutes;

          status = record.checkOut
            ? "PRESENT"
            : "IN_PROGRESS";

          if (record.checkOut) {
            presentDays++;
          }

          totalWorkingMinutes += workingMinutes;
        } else if (!isFuture) {
          status = "NO_RECORD";
        }

        attendance.push({
          date,
          checkIn: record?.checkIn || null,
          checkOut: record?.checkOut || null,
          checkInLocation: record?.checkInLocation || null,
          checkOutLocation: record?.checkOutLocation || null,
          sessions: record?.sessions || [],
          workingMinutes,
          workingHours:
            `${Math.floor(workingMinutes / 60)}h ` +
            `${workingMinutes % 60}m`,
          status,
        });
      }

      const averageMinutes = presentDays
        ? Math.round(totalWorkingMinutes / presentDays)
        : 0;

      return res.json({
        success: true,

        employee: {
          id: employee._id,
          name: employee.name,
          email: employee.email,
        },

        month,

        summary: {
          totalDays: daysInMonth,
          presentDays,
          absentDays,
          totalWorkingMinutes,
          totalWorkingHours:
            `${Math.floor(totalWorkingMinutes / 60)}h ` +
            `${totalWorkingMinutes % 60}m`,
          averageWorkingMinutes: averageMinutes,
        },

        attendance,
      });

    } catch (error) {
      console.error("Monthly attendance:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch attendance",
      });
    }
  }
);

export default router;


import Employee from "../models/Employee.js";
import Attendance from "../models/Attendance.js";

// Get midnight in India (IST)
const getISTDayStart = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return new Date(
    Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day)
    ) - 330 * 60 * 1000
  );
};

export const getAdminDashboard = async (req, res) => {
  try {
    const adminId = req.admin.id;

    const todayStart = getISTDayStart();
    const tomorrowStart = new Date(
      todayStart.getTime() + 24 * 60 * 60 * 1000
    );

    const sevenDaysAgo = new Date(
      todayStart.getTime() - 6 * 24 * 60 * 60 * 1000
    );

    // 1. Total active employees
    const totalEmployees = await Employee.countDocuments({
      adminId,
      isActive: true,
    });

    // 2. Present today
    const todayAttendance = await Attendance.find({
      adminId,
      checkIn: {
        $gte: todayStart,
        $lt: tomorrowStart,
      },
    }).distinct("employeeId");

    const presentToday = todayAttendance.length;

    // 3. Absent today
    const absentToday = Math.max(
      0,
      totalEmployees - presentToday
    );

    // 4. Weekly attendance chart
    const weeklyAttendance = await Attendance.aggregate([
      {
        $match: {
          adminId: new (await import("mongoose")).default.Types.ObjectId(adminId),
          checkIn: {
            $gte: sevenDaysAgo,
            $lt: tomorrowStart,
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$checkIn",
              timezone: "Asia/Kolkata",
            },
          },
          employeeIds: {
            $addToSet: "$employeeId",
          },
        },
      },
      {
        $project: {
          date: "$_id",
          present: { $size: "$employeeIds" },
          _id: 0,
        },
      },
      {
        $sort: { date: 1 },
      },
    ]);

    // Fill missing days with zero attendance
    const attendanceMap = Object.fromEntries(
      weeklyAttendance.map((item) => [
        item.date,
        item.present,
      ])
    );

    const chart = [];

    for (let i = 0; i < 7; i++) {
      const day = new Date(
        sevenDaysAgo.getTime() + i * 86400000
      );

      const date = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
      }).format(day);

      const present = attendanceMap[date] || 0;

      chart.push({
        date,
        present,
        absent: Math.max(0, totalEmployees - present),
      });
    }

    // 5. Recent activity
    const recentActivity = await Attendance.find({
      adminId,
      checkIn: {
        $ne: null,
        $gte: sevenDaysAgo,
      },
    })
      .populate("employeeId", "name email profileImage")
      .sort({ checkIn: -1 })
      .limit(5)
      .lean();

    const activities = recentActivity.map((item) => ({
      employeeName: item.employeeId?.name || "Unknown",
      email: item.employeeId?.email,
      profileImage: item.employeeId?.profileImage,
      checkIn: item.checkIn,
      status: item.status,
    }));

    // 6. Employee overview
    const onLeave = 0; // Add Leave model integration later.

    res.status(200).json({
      success: true,

      summary: {
        totalEmployees,
        presentToday,
        absentToday,
        onLeave,
      },

      chart,

      employeeOverview: {
        total: totalEmployees,
        present: presentToday,
        absent: absentToday,
        onLeave,
      },

      recentActivity: activities,
    });

  } catch (error) {
    console.error("Dashboard Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load dashboard",
    });
  }
};

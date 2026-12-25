import passport from "passport";
import jwt from "jsonwebtoken"
import { Router } from "express";
const router = Router()
import dotenv from "dotenv"
import { OAuth2Client } from 'google-auth-library'
import { checkSubscription } from "../middleware/subscription.js";
import { adminAuth } from "../middleware/admin_auth.js";
import { updateAdminLocation } from "../controller/authController.js";
import { appEmployeeAuth, checkBusinessMail, employeeAuth } from "../middleware/employee_auth.js";
import { employeeJoinBusiness, employeeLeaveBusiness, getEmployeeProfile } from "../controller/employee.js";
import Employee from "../models/Employee.js";
dotenv.config()
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

import { randomUUID } from "crypto";
import Admin from "../models/Admin.js";










//--------------------------------------------websites-----------------------------------------------------------------
//----------------------------------------admin or business------------------------------------------------------------

//Admin login
router.get("/google/admin", (req, res, next) => {
  passport.authenticate("google", {
    scope: ["profile", "email"],
    state: "admin",
  })(req, res, next);
});

// save Admin cookie
router.get("/admin/cookie", (req, res) => {
  const token = req.cookies?.toa;

  if (!token) {
    return res.status(401).json({ message: "No token" });
  }

  try {
    const user = jwt.verify(token, process.env.JWT_SECRET);
    res.json({ user });
  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
});

//admin location update
router.patch(
  "/location/update",
  adminAuth,
  updateAdminLocation
);

//admin middleware route
router.get(
  "/admin/middleware",
  adminAuth,
  checkSubscription,
  (req, res) => {
    return res.status(200).json({
      success: true,
      authenticated: true,
      user: req.admin,
      subscription: req.subscription,
      qr: req.qr,
    });
  }
);

//admin logout
router.post("/logout", adminAuth, async (req, res) => {
  try {
    await Admin.updateOne(
      {
        _id: req.admin.id,
      },
      {
        $pull: {
          loginSessions: {
            sessionId: req.admin.sid,
          },
        },
      }
    );

    res.clearCookie("toa", {
      httpOnly: true,
      secure: process.env.SECURE,
      sameSite: process.env.SAMESITE,
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});


//----------------------------------------------------------------------------------------------------------------------











//----------------------------------------------website---------------------------------------------------------------
//----------------------------------------------employee--------------------------------------------------------------

// employee log
router.get("/google/employee", (req, res, next) => {
  passport.authenticate("google", {
    scope: ["profile", "email"],
    state: "employee",
  })(req, res, next);
});

// save employee cookie
router.get("/employee/cookie", (req, res) => {

  const token = req.cookies?.Em;

  if (!token) {
    return res.json({ message: "No token" });
  }

  try {
    const user = jwt.verify(token, process.env.JWT_SECRET);
    res.json({ user });
  } catch (err) {
    res.json({ message: "Invalid token" });
  }

});




//employee middleware route
router.get(
  "/employee/middleware",
  employeeAuth,
  checkBusinessMail,
  (req, res) => {
    return res.status(200).json({
      success: true,
      employee: req.employee,
      admin: req.admin
    });
  }
);

//employee join to business
router.post("/employee/join-business", employeeAuth, employeeJoinBusiness);

//employee business leave
router.post("/employee/leave-business", employeeAuth, employeeLeaveBusiness);

//employee logout
router.post("/employee/logout",employeeAuth ,async (req, res) => {
  try {
    const employee = await Employee.findOne({
      _id: req.employee.id,
      loginSessionId: req.employee.sid,
    });

    if (!employee) {
      return res.status(401).json({
        success: false,
        message: "Invalid session",
      });
    }

    const now = new Date();

    employee.loginSessionId = null;
    employee.loginSessionExpiresAt = null;

    // Block next login for 24 hours
    employee.loginBlockedUntil = new Date(
      now.getTime() + 24 * 60 * 60 * 1000
    );

    await employee.save();

    res.clearCookie("EM", {
      httpOnly: true,
      secure: process.env.SECURE,
      sameSite: process.env.SAMESITE,
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful",  
      loginBlockedUntil: employee.loginBlockedUntil,
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

//employee profile
router.get("/profile", employeeAuth, getEmployeeProfile);


//--------------------------------------------------------------------------------------------------------------------














//---------------------------------------------------website----------------------------------------------------------
//------------------------call back to save cookie token to admin, branch and employee--------------------------------

router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${process.env.REDIRECT}/login`,
    session: false,
  }),
  async (req, res) => {
    try {
      console.log("STATE:", req.query.state);
      console.log("USER:", req.user);

      if (!req.user) {
        return res.status(400).json({
          success: false,
          message: "req.user is undefined",

        });
      }

      const role = req.query.state;

      const token = jwt.sign(
        { id: req.user._id },
        process.env.JWT_SECRET,
        { expiresIn: "100d" }
      );

      if (role === "admin") {

        const now = new Date();
        const sessionId = randomUUID();

        const sessionExpiry = new Date(
          now.getTime() + 100 * 24 * 60 * 60 * 1000
        );

        // Remove expired sessions and add a new one,
        // only if fewer than 4 active sessions exist.
        const updatedAdmin = await Admin.findOneAndUpdate(
          {
            _id: req.user._id,
            $expr: {
              $lt: [
                {
                  $size: {
                    $filter: {
                      input: { $ifNull: ["$loginSessions", []] },
                      as: "session",
                      cond: { $gt: ["$$session.expiresAt", now] },
                    },
                  },
                },
                4,
              ],
            },
          },
          [
            {
              $set: {
                loginSessions: {
                  $concatArrays: [
                    {
                      $filter: {
                        input: { $ifNull: ["$loginSessions", []] },
                        as: "session",
                        cond: { $gt: ["$$session.expiresAt", now] },
                      },
                    },
                    {
                      $literal: [
                        {
                          sessionId,
                          expiresAt: sessionExpiry,
                        },
                      ],
                    },
                  ],
                },
              },
            },
          ],
          { new: true }
        );

        if (!updatedAdmin) {
          return res.redirect(
            `${process.env.REDIRECT}/login?error=device_limit`
          );
        }

        const adminToken = jwt.sign(
          {
            id: updatedAdmin._id,
            sid: sessionId,
          },
          process.env.JWT_SECRET,
          { expiresIn: "100d" }
        );

        res.cookie("toa", adminToken, {
          httpOnly: true,
          secure: process.env.SECURE,
          sameSite: process.env.SAMESITE,
          maxAge: 100 * 24 * 60 * 60 * 1000,
        });

        return res.redirect(
          "https://www.degitalattendance.online/admin-auth-success"
        );

      }

      if (role === "employee") {
        const now = new Date();

        // Check employee's 24-hour logout restriction
        const employee = await Employee.findById(req.user._id);

        if (!employee) {
          return res.redirect(
            "https://employee.degitalattendance.online/login?error=employee_not_found"
          );
        }

        if (
          employee.loginBlockedUntil &&
          employee.loginBlockedUntil > now
        ) {
          return res.redirect(
            "https://employee.degitalattendance.online/login?error=login_blocked"
          );
        }

        // Generate new device session
        const sessionId = randomUUID();

        const sessionExpiry = new Date(
          now.getTime() + 100 * 24 * 60 * 60 * 1000
        );

        // Atomic update: only allow login if no active session exists
        const updatedEmployee = await Employee.findOneAndUpdate(
          {
            _id: employee._id,

            $and: [
              {
                $or: [
                  { loginSessionId: null },
                  { loginSessionExpiresAt: { $lte: now } },
                  { loginSessionExpiresAt: null },
                  { loginSessionExpiresAt: { $exists: false } },
                ],
              },
              {
                $or: [
                  { loginBlockedUntil: null },
                  { loginBlockedUntil: { $lte: now } },
                  { loginBlockedUntil: { $exists: false } },
                ],
              },
            ],
          },
          {
            $set: {
              loginSessionId: sessionId,
              loginSessionExpiresAt: sessionExpiry,
              loginBlockedUntil: null,
            },
          },
          { new: true }
        );

        if (!updatedEmployee) {
          return res.redirect(
            "https://employee.degitalattendance.online/login?error=already_logged_in"
          );
        }

        const token = jwt.sign(
          {
            id: updatedEmployee._id,
            sid: sessionId,
          },
          process.env.JWTOTPKEY,
          { expiresIn: "100d" }
        );

        res.cookie("EM", token, {
          httpOnly: true,
          secure: process.env.SECURE,
          sameSite: process.env.SAMESITE,
          maxAge: 100 * 24 * 60 * 60 * 1000,
        });

        return res.redirect(
          "https://employee.degitalattendance.online/employee-auth-success"
        );
      }

      if (role === "branch") {
        res.cookie("owner", token, {
          httpOnly: true,
          secure: true,
          sameSite: "None",
          maxAge: 100 * 24 * 60 * 60 * 1000, // 100 days
        });

        return res.redirect(
          `${process.env.REDIRECT_TO_BRANCH}/branch-auth-success`
        );
      }

    } catch (err) {
      console.error(err);
      res.status(500).json({
        success: false,
        error: err.message,
      })
    }
  }
);

//---------------------------------------------------------------------------------------------------------------------





















//-----------------------------------------------app---------------------------------------------------------------
//-------------------------------------------employee app---------------------------------------------------------

router.post("/app/google/user", async (req, res) => {
  const { token, state } = req.body;

  if (!token) {
    return res.status(400).json({
      success: false,
      error: "Token is required",
    });
  }

  try {
    if (state !== "employee") {
      return res.status(400).json({
        success: false,
        error: "Invalid state",
      });
    }

    // Verify Google token
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    const googleId = payload.sub;
    const email = payload.email;
    const name = payload.name;
    const avatar = payload.picture;

    if (!email || !payload.email_verified) {
      return res.status(401).json({
        success: false,
        error: "Google email not verified",
      });
    }

    // Find or create employee
    let account = await Employee.findOne({ googleId });

    if (!account) {
      account = await Employee.findOne({ email });

      if (account) {
        account.googleId = googleId;
        await account.save();
      } else {
        account = await Employee.create({
          googleId,
          email,
          name,
          avatar,
        });
      }
    }

    const now = new Date();

    // Check 24-hour logout restriction
    if (
      account.loginBlockedUntil &&
      account.loginBlockedUntil > now
    ) {
      return res.status(403).json({
        success: false,
        error: "login_blocked",
        message: "Login blocked. Try again after 24 hours.",
        loginBlockedUntil: account.loginBlockedUntil,
      });
    }

    // Generate new session ID
    const sessionId = randomUUID();

    const sessionExpiry = new Date(
      now.getTime() + 100 * 24 * 60 * 60 * 1000
    );

    // Atomic single-device login
    const updatedEmployee = await Employee.findOneAndUpdate(
      {
        _id: account._id,

        $and: [
          {
            $or: [
              { loginSessionId: null },
              { loginSessionId: { $exists: false } },
              { loginSessionExpiresAt: null },
              { loginSessionExpiresAt: { $lte: now } },
            ],
          },
          {
            $or: [
              { loginBlockedUntil: null },
              { loginBlockedUntil: { $exists: false } },
              { loginBlockedUntil: { $lte: now } },
            ],
          },
        ],
      },
      {
        $set: {
          loginSessionId: sessionId,
          loginSessionExpiresAt: sessionExpiry,
          loginBlockedUntil: null,
        },
      },
      { new: true }
    );

    // Another device already logged in
    if (!updatedEmployee) {
      return res.status(403).json({
        success: false,
        error: "already_logged_in",
        message: "You are already logged in on another device.",
      });
    }

    // Create JWT with session ID
    const jwtToken = jwt.sign(
      {
        id: updatedEmployee._id,
        sid: sessionId,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "100d",
      }
    );

    return res.json({
      success: true,
      token: jwtToken,
      userId: updatedEmployee._id,
      role: state,
      message: "Login successful",
    });

  } catch (err) {
    console.error(err);

    return res.status(500).json({
      success: false,
      error: "Google login failed",
    });
  }
});


router.post("/app/employee/logout", appEmployeeAuth, async (req, res) => {
  try {
    const employee = await Employee.findOne({
      _id: req.employee.id,
      loginSessionId: req.employee.sid,
    });

    if (!employee) {
      return res.status(401).json({
        success: false,
        message: "Invalid session",
      });
    }

    const now = new Date();

    employee.loginSessionId = null;
    employee.loginSessionExpiresAt = null;

    // Block login for 24 hours
    employee.loginBlockedUntil = new Date(
      now.getTime() + 24 * 60 * 60 * 1000
    );

    await employee.save();

    return res.status(200).json({
      success: true,
      message: "Logout successful",
      loginBlockedUntil: employee.loginBlockedUntil,
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

//employee app middleware route
router.get(
  "/app/employee/middleware",
  appEmployeeAuth,
  checkBusinessMail,
  (req, res) => {
    return res.status(200).json({
      success: true,
      employee: req.employee,
      admin: req.admin
    });
  }
);

//employee business join
router.post("/app/employee/join-business", appEmployeeAuth, employeeJoinBusiness);

//employee business leave
router.post("/app/employee/leave-business", appEmployeeAuth, employeeLeaveBusiness);

//employee app profile
router.get("/app/profile", appEmployeeAuth, getEmployeeProfile);

//------------------------------------------------------------------------------------------------------------------


export default router
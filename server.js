 import express from 'express';
import dbconnection from './utils/db.js';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import passport from "passport";

import qrRouter from './router/QRcode.js';
import log from './router/login.js'
import Attendance from './router/employeeAttendance.js'
import emailRouter from "./router/AdminMailRouter.js"
import AdminUI from './router/Admin.js'
import dashboardRoutes from "./router/dashboardRoutes.js";
import employeeRoutes from "./router/employeeRoutes.js";
import attendanceRoutes from "./router/attendanceRoutes.js"; 

import OneEmployeeAttendanceRoutes from "./router/OneEmployeeAttendance.js";



import path from 'path'; 
   
import { fileURLToPath } from "url";

import "./config/passport.js";


const port = 5001;
const app = express()



app.use(express.urlencoded({extended:true, limit: '200mb'}))
app.use(express.json({ limit: '200mb' }))
app.use(cookieParser())

const allowedOrigins = [
  "http://localhost:5173",
  "https://www.kocart.online",
  "https://kocart.online",
  "https://employee.kocart.online",
  "https://branch.kocart.online",
  "https://www.degitalattendance.online",
  "https://degitalattendance.online",
  "https://employee.degitalattendance.online"
];

app.use(
  cors({
    origin: (origin, callback) => {
      console.log("CORS Origin:", origin);

      // React Native/mobile requests may have no Origin
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.log("Blocked by CORS:", origin);

      return callback(new Error("Not allowed by CORS"));
    },

    credentials: true,
  })
);




app.get('/i', (req, res) => { 
  res.send('connected') 
  console.log('/i')
}) 

app.use(passport.initialize());
  
app.use('/auth', log);
app.use("/api/qr", qrRouter);
app.use("/api", Attendance);

app.use("/api/email", emailRouter);


app.use("/api", AdminUI);
app.use("/api", dashboardRoutes);
app.use("/api/admin/employees", employeeRoutes);

app.use("/api/attendance", attendanceRoutes);

app.use("/api/admin", OneEmployeeAttendanceRoutes);




const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


app.use(express.static(path.join(__dirname, "../frontend/dist")))
app.get("/slug", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/dist/index.html"));
}) 

 
dbconnection().then(() => {
      app.listen(port, "0.0.0.0", () => {
        console.log(`Server running at http://0.0.0.0:${port}`);
      });
}) 
   
 
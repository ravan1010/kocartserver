import express from "express";
import { getAdminMail } from "../controller/AdminController.js";
import { adminAuth } from "../middleware/admin_auth.js"

const router = express.Router();

router.get("/getMail", adminAuth , getAdminMail);

export default router;
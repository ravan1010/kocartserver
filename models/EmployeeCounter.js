
import mongoose from "mongoose";

const employeeCounterSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Admin",
    required: true,
    unique: true,
  },

  sequence: {
    type: Number,
    default: 0,
  },
});

export default mongoose.model(
  "EmployeeCounter",
  employeeCounterSchema
);

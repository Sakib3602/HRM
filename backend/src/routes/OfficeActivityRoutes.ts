import { Router } from "express";
import { hrOnly, protect } from "../middleware/auth";
import { createActivity, deleteActivity, getEmployeeActivitySummary, getMyActivities, getMySummary, getSingleEmployeeActivity } from "../controllers/OfficeActivityController";


const router = Router();

router.use(protect);

router.get("/my", getMyActivities);
router.get("/my/summary", getMySummary);
router.post("/", createActivity);
router.delete("/:id", deleteActivity);

// HR-only
router.get("/hr/employees", hrOnly, getEmployeeActivitySummary);
router.get("/hr/employee/:employeeId", hrOnly, getSingleEmployeeActivity);

export default router;
import { Router } from "express";
import { protect, hrOnly } from "../middleware/auth";
import { getEmployeeRecords } from "../controllers/EmployeeRecordsController";

const router = Router();

router.use(protect);
router.use(hrOnly);

router.get("/", getEmployeeRecords);

export default router;
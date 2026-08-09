import { Router } from "express";
import { protect, hrOnly } from "../middleware/auth";
import { createJobReport, deleteJobReport, getAllJobReports, getMyJobReports, getNextJobNumber } from "../controllers/Jobreportcontroller";


const router = Router();

router.use(protect);

router.get("/next-number", getNextJobNumber); // ফর্মে Job Number প্রিভিউ দেখানোর জন্য
router.get("/my", getMyJobReports);            // employee নিজের history দেখবে
router.post("/", createJobReport);             // employee submit করবে
router.get("/", hrOnly, getAllJobReports);     // HR সব দেখবে
router.delete("/:id", hrOnly, deleteJobReport);

export default router;
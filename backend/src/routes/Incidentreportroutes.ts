import { Router } from "express";
import { protect, hrOnly } from "../middleware/auth";
import { createIncidentReport, deleteIncidentReport, getAllIncidentReports, getMyIncidentReports } from "../controllers/Incidentreportcontroller";


const router = Router();

router.use(protect);

router.get("/my", getMyIncidentReports);        // employee নিজের history দেখবে
router.post("/", createIncidentReport);          // employee submit করবে
router.get("/", hrOnly, getAllIncidentReports);  // HR সব দেখবে
router.delete("/:id", hrOnly, deleteIncidentReport);

export default router;
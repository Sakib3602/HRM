import { Router } from "express";
import { protect, hrOnly, employeeOnly } from "../middleware/auth";
import { createMeeting, getMeetings, getMyMeetings, deleteMeeting } from "../controllers/MeetingController";

const router = Router();

router.use(protect);

router.get("/my", getMyMeetings);
router.get("/", hrOnly, getMeetings);
router.post("/", hrOnly, createMeeting);
router.delete("/:id", hrOnly, deleteMeeting);


router.get("/employee", employeeOnly, getMyMeetings); // TODO: Eita niye kaj korte hobe

export default router;
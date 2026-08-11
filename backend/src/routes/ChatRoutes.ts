import { Router } from "express";
import { protect, hrOnly } from "../middleware/auth";
import {
  getMyChats,
  getOrCreateDirectChat,
  createGroupChat,
  getChatMessages,
} from "../controllers/ChatController";

const router = Router();

router.use(protect); 

router.get("/my", getMyChats);
router.post("/direct", getOrCreateDirectChat);
router.post("/group", hrOnly, createGroupChat); 
router.get("/:chatId/messages", getChatMessages);

export default router;
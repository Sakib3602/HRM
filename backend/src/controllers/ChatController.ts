import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { Chat } from "../models/Chat/Chat";
import { Message } from "../models/Massages/Message";


// GET /api/chats/my
// লগইন করা user এর সব চ্যাট (1-on-1 + group) লিস্ট, শেষ মেসেজের সময় অনুযায়ী sorted
export const getMyChats = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const chats = await Chat.find({ participants: req.user?.id })
      .populate("participants", "name email department role")
      .populate({
        path: "lastMessage",
        populate: { path: "sender", select: "name" },
      })
      .sort({ updatedAt: -1 }); 

    res.json(chats);
  } catch (err) {
    next(err);
  }
};

// POST /api/chats/direct  body: { employeeId }
// দুই user এর মধ্যে chat বানায়, আগে থেকে থাকলে সেটাই return করে (duplicate chat হবে না)
export const getOrCreateDirectChat = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { employeeId } = req.body;
    const currentUserId = req.user?.id;
    const company = req.user?.company;

    if (!employeeId) throw new AppError("employeeId is required", 400);

    // এই দুই জনের মধ্যে আগে থেকে 1-on-1 চ্যাট আছে কিনা খুঁজছি
    let chat = await Chat.findOne({
      isGroup: false,
      participants: { $all: [currentUserId, employeeId], $size: 2 },
    })
      .populate("participants", "name email department role")
      .populate("lastMessage");

    // না থাকলে নতুন বানাচ্ছি
    if (!chat) {
      chat = await Chat.create({
        isGroup: false,
        participants: [currentUserId, employeeId],
        company,
      });
      chat = await chat.populate("participants", "name email department role");
    }

    res.status(201).json(chat);
  } catch (err) {
    next(err);
  }
};

// POST /api/chats/group  body: { groupName, participantIds: [] }
// শুধু HR গ্রুপ চ্যাট বানাতে পারবে (route এ hrOnly middleware দিয়ে আটকানো হবে)
export const createGroupChat = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { groupName, participantIds } = req.body;
    const currentUserId = req.user?.id;
    const company = req.user?.company;

    if (!groupName || typeof groupName !== "string" || !groupName.trim()) {
      throw new AppError("Group name is required", 400);
    }
    if (!Array.isArray(participantIds) || participantIds.length < 2) {
      throw new AppError("Select at least 2 employees for a group", 400);
    }

    // HR নিজেকেও participant হিসেবে যোগ করে দিচ্ছি (নাহলে নিজের বানানো group এ নিজেই থাকবে না)
    const allParticipants = Array.from(new Set([...participantIds, currentUserId]));

    const chat = await Chat.create({
      isGroup: true,
      groupName: groupName.trim(),
      groupAdmin: currentUserId,
      participants: allParticipants,
      company,
    });

    const populated = await chat.populate("participants", "name email department role");

    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
};

// GET /api/chats/:chatId/messages?page=1&limit=25
// Messenger এর মতো — page 1 এ সবচেয়ে নতুন ২৫টা মেসেজ আসে,
// উপরে scroll করলে page 2 কল হয়ে পুরনো মেসেজ আসে (frontend সেগুলো উপরে জোড়া দেয়)
export const getChatMessages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { chatId } = req.params;
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit as string) || 25, 1);
    const skip = (page - 1) * limit;

    // এই user আসলেই এই চ্যাটের member কিনা, নিরাপত্তার জন্য চেক করছি
    const chat = await Chat.findOne({ _id: chatId, participants: req.user?.id });
    if (!chat) throw new AppError("Chat not found or access denied", 404);

    const [messages, total] = await Promise.all([
      Message.find({ chat: chatId })
        .populate("sender", "name email")
        .sort({ createdAt: -1 }) // নতুন মেসেজ আগে আনছি DB থেকে (pagination এর জন্য সুবিধাজনক)
        .skip(skip)
        .limit(limit),
      Message.countDocuments({ chat: chatId }),
    ]);

    res.json({
      // frontend এ দেখানোর সময় পুরনো->নতুন ক্রমে লাগবে, তাই reverse করে পাঠাচ্ছি
      messages: messages.reverse(),
      pagination: {
        total,
        page,
        limit,
        hasMore: skip + messages.length < total, // আরো পুরনো মেসেজ বাকি আছে কিনা
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/chats/:chatId/messages  body: { text }
// এটা fallback/persistence endpoint — socket.io দিয়ে real-time delivery হবে,
// কিন্তু ডাটাবেসে সেভ করার আসল কাজটা এই ফাংশনই করে (socketServer.ts থেকেও কল হবে)
export const sendMessage = async (chatId: string, senderId: string, text: string) => {
  const message = await Message.create({ chat: chatId, sender: senderId, text, attachments: [] });

  // চ্যাটের lastMessage আপডেট করছি, updatedAt ও bump হয়ে যায় (sidebar sort এর জন্য)
  await Chat.findByIdAndUpdate(chatId, { lastMessage: message._id });

  const populated = await message.populate("sender", "name email");
  return populated;
};
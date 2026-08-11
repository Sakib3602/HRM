import { Server as SocketIOServer, Socket } from "socket.io";
import { Server as HTTPServer } from "http";
import jwt from "jsonwebtoken";
import { sendMessage } from "../controllers/ChatController";

// কোন user এখন online আছে, তার userId -> socketId ম্যাপ রাখছি মেমোরিতে
// (প্রোডাকশনে অনেক server instance চললে Redis লাগবে, এখন single-server এর জন্য এটাই যথেষ্ট)
const onlineUsers = new Map<string, string>();

interface AuthenticatedSocket extends Socket {
  userId?: string;
}

export const initSocketServer = (httpServer: HTTPServer) => {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  // ---- Middleware: প্রতিটা socket connection এর সময় JWT verify করছি ----
  // frontend socket connect করার সময় accessToken পাঠাবে, সেটা এখানে verify হবে 
  io.use((socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication required"));

      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET as string) as { id: string };
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket: AuthenticatedSocket) => {
    const userId = socket.userId!;
    console.log(`🔌 Socket connected: user ${userId}`);

    // ---- User কে online হিসেবে mark করা ----
    onlineUsers.set(userId, socket.id);
    // সবাইকে জানিয়ে দিচ্ছি এই user online হয়েছে (sidebar এ green dot দেখানোর জন্য)
    io.emit("user-online", { userId });

    // ---- এখন কারা কারা online আছে সেটা নতুন connect হওয়া user কে পাঠাচ্ছি ----
    socket.emit("online-users-list", Array.from(onlineUsers.keys()));

    // ---- Client একটা চ্যাট room এ join করবে যখন সেই চ্যাট খুলবে ----
    // room ব্যবহার করার সুবিধা: শুধু ওই চ্যাটের member দেরই মেসেজ পাঠানো যায়, সবাইকে না
    socket.on("join-chat", (chatId: string) => {
      socket.join(chatId);
    });

    socket.on("leave-chat", (chatId: string) => {
      socket.leave(chatId);
    });

    // ---- নতুন মেসেজ পাঠানো হলে ----
    socket.on("send-message", async ({ chatId, text }: { chatId: string; text: string }) => {
      try {
        if (!text || !text.trim()) return;

        // DB তে সেভ করছি (ChatController.ts এর reusable ফাংশন দিয়ে)
        const savedMessage = await sendMessage(chatId, userId, text.trim());

        // ওই চ্যাট room এ থাকা সবাইকে (sender সহ) নতুন মেসেজ broadcast করছি
        io.to(chatId).emit("receive-message", { chatId, message: savedMessage });
      } catch (err) {
        console.error("send-message error:", err);
        socket.emit("message-error", { error: "Could not send message" });
      }
    });


    socket.on("typing", ({ chatId }: { chatId: string }) => {
      socket.to(chatId).emit("user-typing", { chatId, userId });
    });

    socket.on("stop-typing", ({ chatId }: { chatId: string }) => {
      socket.to(chatId).emit("user-stop-typing", { chatId, userId });
    });


    socket.on("disconnect", () => {
      console.log(`🔌 Socket disconnected: user ${userId}`);
      onlineUsers.delete(userId);
      io.emit("user-offline", { userId });
    });
  });

  return io;
};
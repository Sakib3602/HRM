import { io, Socket } from 'socket.io-client';

// একটাই socket instance পুরো app জুড়ে ব্যবহার হবে (singleton pattern)
// বার বার নতুন connection বানানো এড়ানোর জন্য
let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    const token = localStorage.getItem('accessToken');

    socket = io(import.meta.env.VITE_BACKEND_URL, {
      auth: { token }, // এখানে token পাঠাচ্ছি, backend এর socketServer.ts এই token verify করবে
      autoConnect: true,
    });
  }
  return socket;
};

// Logout করলে socket disconnect করে দেওয়ার জন্য
export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
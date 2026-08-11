import React, { useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiSend, FiUsers, FiSearch } from 'react-icons/fi';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { AuthContext } from '../../Common/AUTH/AuthProvider';
import { getSocket } from '../../URI/socket';
import ddImage from '../../assets/dd.png';

// ---------------- Types (HrChat.tsx এর সাথে একই) ----------------
interface EmployeeOption {
  _id: string;
  name: string;
  email: string;
  department: string;
  role: string;
}

interface ChatParticipant {
  _id: string;
  name: string;
  email: string;
  department: string;
  role: string;
}

interface ChatItem {
  _id: string;
  isGroup: boolean;
  groupName?: string;
  participants: ChatParticipant[];
  lastMessage?: {
    text: string;
    sender: { name: string };
    createdAt: string;
  };
  updatedAt: string;
}

interface MessageItem {
  _id: string;
  chat: string;
  sender: { _id: string; name: string; email: string };
  text: string;
  createdAt: string;
}

const getInitials = (name?: string) =>
  name?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase() ?? '?';

const avatarPalette = ['bg-[#8FB978]', 'bg-[#6FA05C]', 'bg-[#5C8A4B]', 'bg-[#A9C98F]', 'bg-[#7CA666]', 'bg-[#4F7A3D]'];
const getAvatarColor = (name?: string) => avatarPalette[(name?.charCodeAt(0) ?? 0) % avatarPalette.length];

const formatTime = (dateStr: string) =>
  new Date(dateStr).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

const EmChat: React.FC = () => {
  
  const axiosEmployee = useAxiosEmployee();
  const queryClient = useQueryClient();
  const { user } = useContext(AuthContext)!;

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [sidebarSearch, setSidebarSearch] = useState('');

  const [messagePage, setMessagePage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef(getSocket());

  // ---------------- সব company employee ----------------
  // Backend এর /users/allUsers route employee দের জন্যও protect করা আছে (শুধু protect middleware, hrOnly না)
  // — যদি এই route এখন hrOnly হয়ে থাকে, employee দের জন্য আলাদা route লাগবে (নিচে নোট দেখো)
  const { data: employees = [] } = useQuery<EmployeeOption[]>({
    queryKey: ['all-users-dropdown'],
    queryFn: async () => {
      const res = await axiosEmployee.get('/users/allUsers');
      return res.data.users;
    },
  });

  const { data: myChats = [], refetch: refetchChats } = useQuery<ChatItem[]>({
    queryKey: ['my-chats'],
    queryFn: async () => {
      const res = await axiosEmployee.get('/chats/my');
      return res.data;
    },
  });

  // ---------------- Socket.io — HrChat.tsx এর সাথে হুবহু একই লজিক ----------------
  useEffect(() => {
    const socket = socketRef.current;

    socket.on('user-online', ({ userId }: { userId: string }) => {
      setOnlineUserIds((prev) => new Set(prev).add(userId));
    });

    socket.on('user-offline', ({ userId }: { userId: string }) => {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    });

    socket.on('online-users-list', (userIds: string[]) => {
      setOnlineUserIds(new Set(userIds));
    });

    socket.on('receive-message', ({ chatId, message }: { chatId: string; message: MessageItem }) => {
      setMessages((prev) => {
        if (chatId === activeChatIdRef.current) {
          return [...prev, message];
        }
        return prev;
      });
      queryClient.invalidateQueries({ queryKey: ['my-chats'] });
    });

    return () => {
      socket.off('user-online');
      socket.off('user-offline');
      socket.off('online-users-list');
      socket.off('receive-message');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeChatIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  const openChat = useCallback(
    async (chatId: string) => {
      if (activeChatIdRef.current) {
        socketRef.current.emit('leave-chat', activeChatIdRef.current);
      }

      setActiveChatId(chatId);
      setMessages([]);
      setMessagePage(1);
      socketRef.current.emit('join-chat', chatId);

      const res = await axiosEmployee.get(`/chats/${chatId}/messages`, { params: { page: 1, limit: 25 } });
      setMessages(res.data.messages);
      setHasMoreMessages(res.data.pagination.hasMore);

      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 50);
    },
    [axiosEmployee]
  );

  // Direct chat শুরু করা — group create এর মতো কোনো hrOnly restriction নেই এখানে,
  // যেকোনো logged-in user (employee বা HR) 1-on-1 চ্যাট শুরু করতে পারবে
  const startDirectChatMutation = useMutation({
    mutationFn: async (employeeId: string) => {
      const res = await axiosEmployee.post('/chats/direct', { employeeId });
      return res.data;
    },
    onSuccess: async (chat: ChatItem) => {
      await refetchChats();
      openChat(chat._id);
    },
  });

  // ❌ createGroupMutation এখানে নেই — employee group বানাতে পারবে না
  // (backend এও hrOnly middleware দিয়ে block করা আছে, তাই even API সরাসরি কল করলেও 403 আসবে)

  const handleSendMessage = () => {
    if (!messageInput.trim() || !activeChatId) return;
    socketRef.current.emit('send-message', { chatId: activeChatId, text: messageInput.trim() });
    setMessageInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleScroll = async () => {
    const container = messagesContainerRef.current;
    if (!container || !activeChatId) return;

    if (container.scrollTop < 50 && hasMoreMessages && !loadingOlder) {
      setLoadingOlder(true);
      const nextPage = messagePage + 1;
      const prevScrollHeight = container.scrollHeight;

      const res = await axiosEmployee.get(`/chats/${activeChatId}/messages`, {
        params: { page: nextPage, limit: 25 },
      });

      setMessages((prev) => [...res.data.messages, ...prev]);
      setHasMoreMessages(res.data.pagination.hasMore);
      setMessagePage(nextPage);

      setTimeout(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight;
        }
      }, 0);

      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
      if (isNearBottom) {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [messages]);

  const getChatDisplayName = (chat: ChatItem) => {
    if (chat.isGroup) return chat.groupName;
    const other = chat.participants.find((p) => p._id !== user?._id);
    return other?.name ?? 'Unknown';
  };

  const activeChat = myChats.find((c) => c._id === activeChatId);
  const activeChatDisplayName = activeChat ? getChatDisplayName(activeChat) : '';

  const filteredEmployees = employees.filter(
    (e) => e._id !== user?._id && e.name.toLowerCase().includes(sidebarSearch.toLowerCase())
  );

  return (
    <div className="poppins-regular h-[calc(100vh-140px)] flex bg-white rounded-2xl border border-[#DDEAC5] shadow-sm overflow-hidden">
      {/* ================= বাম Sidebar ================= */}
      <div className="w-80 border-r border-[#E4E9E4] flex flex-col shrink-0">
        {/* Header — ✅ "New Group" বাটন নেই, শুধু টাইটেল */}
        <div className="p-4 border-b border-[#E4E9E4]">
          <h2 className="font-bold text-[#2C3E2F] text-sm">Team Chat</h2>
        </div>

        <div className="p-3 border-b border-[#E4E9E4]">
          <div className="relative">
            <FiSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CAA9C]" />
            <input
              type="text"
              placeholder="Search employees..."
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg text-xs text-[#2C3E2F] focus:outline-none focus:border-[#8FB978] transition-colors"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {myChats.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-[10px] font-bold text-[#9CAA9C] uppercase tracking-wide">Recent</p>
              {myChats.map((chat) => {
                const displayName = getChatDisplayName(chat);
                const otherParticipant = !chat.isGroup
                  ? chat.participants.find((p) => p._id !== user?._id)
                  : null;
                const isOnline = otherParticipant ? onlineUserIds.has(otherParticipant._id) : false;

                return (
                  <button
                    key={chat._id}
                    onClick={() => openChat(chat._id)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      activeChatId === chat._id ? 'bg-[#E8F2D9]' : 'hover:bg-[#F2F8EC]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                          chat.isGroup ? 'bg-[#4F7A3D]' : getAvatarColor(displayName)
                        }`}
                      >
                        {chat.isGroup ? <FiUsers size={14} /> : getInitials(displayName)}
                      </div>
                      {!chat.isGroup && isOnline && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#2C3E2F] truncate">{displayName}</p>
                      <p className="text-xs text-[#9CAA9C] truncate">
                        {chat.lastMessage ? chat.lastMessage.text : 'No messages yet'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* HR-ও এই list এ থাকবে, কারণ employees.allUsers তে company এর সবাই আসে —
              employee HR এর সাথেও 1-on-1 চ্যাট শুরু করতে পারবে, এটাই স্বাভাবিক */}
          <div>
            <p className="px-4 pt-3 pb-1 text-[10px] font-bold text-[#9CAA9C] uppercase tracking-wide">All Employees</p>
            {filteredEmployees.map((emp) => {
              const isOnline = onlineUserIds.has(emp._id);
              return (
                <button
                  key={emp._id}
                  onClick={() => startDirectChatMutation.mutate(emp._id)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-[#F2F8EC] transition-colors"
                >
                  <div className="relative shrink-0">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold ${getAvatarColor(emp.name)}`}>
                      {getInitials(emp.name)}
                    </div>
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#2C3E2F] truncate">{emp.name}</p>
                    <p className="text-xs text-[#9CAA9C] truncate">
                      {isOnline ? 'Active now' : emp.department}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================= ডান পাশ — Chat window (HrChat.tsx এর সাথে হুবহু একই) ================= */}
      <div className="flex-1 flex flex-col min-w-0">
        {!activeChatId ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3">
            <img src={ddImage} alt="No chat selected" className="w-56 h-56 object-contain" />
            <p className="text-[#2C3E2F] font-semibold text-sm">Select someone to start chatting</p>
          </div>
        ) : (
          <>
            <div className="h-16 border-b border-[#E4E9E4] flex items-center px-5 gap-3 shrink-0">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                  activeChat?.isGroup ? 'bg-[#4F7A3D]' : getAvatarColor(activeChatDisplayName)
                }`}
              >
                {activeChat?.isGroup ? <FiUsers size={14} /> : getInitials(activeChatDisplayName)}
              </div>
              <div>
                <p className="text-sm font-bold text-[#2C3E2F]">{activeChatDisplayName}</p>
                {activeChat?.isGroup && (
                  <p className="text-xs text-[#9CAA9C]">{activeChat.participants.length} members</p>
                )}
              </div>
            </div>

            <div
              ref={messagesContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-[#F2F8EC]/40"
            >
              {loadingOlder && (
                <div className="flex justify-center py-2">
                  <div className="w-5 h-5 border-2 border-[#DDEAC5] border-t-[#8FB978] rounded-full animate-spin" />
                </div>
              )}

              {messages.map((msg) => {
                const isMine = msg.sender._id === user?._id;
                return (
                  <div key={msg._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[70%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                      {!isMine && activeChat?.isGroup && (
                        <span className="text-[10px] font-semibold text-[#6B7D6B] mb-0.5 px-1">{msg.sender.name}</span>
                      )}
                      <div
                        className={`px-4 py-2.5 rounded-2xl text-sm ${
                          isMine
                            ? 'bg-[#8FB978] text-white rounded-br-sm'
                            : 'bg-white border border-[#E4E9E4] text-[#2C3E2F] rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-[10px] text-[#9CAA9C] mt-0.5 px-1">{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="p-4 border-t border-[#E4E9E4] flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                className="flex-1 px-4 py-2.5 bg-[#F2F8EC] border border-[#E4E9E4] rounded-full text-sm text-[#2C3E2F] placeholder-[#9CAA9C] focus:outline-none focus:border-[#8FB978] transition-colors"
              />
              <button
                onClick={handleSendMessage}
                disabled={!messageInput.trim()}
                className="w-10 h-10 rounded-full bg-[#8FB978] hover:bg-[#7CA666] disabled:opacity-50 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <FiSend size={16} />
              </button>
            </div>
          </>
        )}
      </div>

     
    </div>
  );
};

export default EmChat;
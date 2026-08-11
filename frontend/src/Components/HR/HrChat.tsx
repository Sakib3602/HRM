import React, { useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FiSend,
  FiUsers,
  FiPlus,
  FiX,
  FiMessageCircle,
  FiSearch,
} from 'react-icons/fi';
import useAxiosHr from '../../URI/useAxiosHr';
import { AuthContext } from '../../Common/AUTH/AuthProvider';
import { getSocket } from '../../URI/socket';
import ddImage from '../../assets/dd.png';

// ---------------- Types ----------------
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

const HrChat: React.FC = () => {
  const axiosHr = useAxiosHr();
  const queryClient = useQueryClient();
  const { user } = useContext(AuthContext)!;

  // ---------------- State ----------------
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedForGroup, setSelectedForGroup] = useState<string[]>([]);
  const [sidebarSearch, setSidebarSearch] = useState('');

  // Pagination (উপরে scroll করলে পুরনো মেসেজ লোড হওয়ার জন্য)
  const [messagePage, setMessagePage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef(getSocket());

  // ---------------- Data fetching ----------------

  // Sidebar এ সব company employee দেখানোর জন্য
  const { data: employees = [] } = useQuery<EmployeeOption[]>({
    queryKey: ['all-users-dropdown'],
    queryFn: async () => {
      const res = await axiosHr.get('/users/allUsers');
      return res.data.users;
    },
  });

  // এই HR এর সব existing চ্যাট (1-on-1 + group)
  const { data: myChats = [], refetch: refetchChats } = useQuery<ChatItem[]>({
    queryKey: ['my-chats'],
    queryFn: async () => {
      const res = await axiosHr.get('/chats/my');
      return res.data;
    },
  });

  // ---------------- Socket.io connection setup ----------------
  useEffect(() => {
    const socket = socketRef.current;

    // ---- অন্য কোনো user online হলে ----
    socket.on('user-online', ({ userId }: { userId: string }) => {
      setOnlineUserIds((prev) => new Set(prev).add(userId));
    });

    // ---- কোনো user offline হলে ----
    socket.on('user-offline', ({ userId }: { userId: string }) => {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    });

    // ---- Connect হওয়ার সাথে সাথে পুরো online user list পাওয়া যায় ----
    socket.on('online-users-list', (userIds: string[]) => {
      setOnlineUserIds(new Set(userIds));
    });

    // ---- নতুন মেসেজ এলে ----
    socket.on('receive-message', ({ chatId, message }: { chatId: string; message: MessageItem }) => {
      // যদি এখন যেই চ্যাট খোলা আছে, সেই চ্যাটেরই মেসেজ হয়, তাহলে লিস্টে যোগ করো
      setMessages((prev) => {
        // এই callback এর ভেতরে activeChatId ব্যবহার করতে হলে ref লাগবে,
        // তাই আমরা নিচে activeChatIdRef ব্যবহার করছি (stale closure এড়ানোর জন্য)
        if (chatId === activeChatIdRef.current) {
          return [...prev, message];
        }
        return prev;
      });

      // sidebar এর lastMessage/order আপডেট করার জন্য chat list re-fetch করছি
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

  // activeChatId কে ref এও রাখছি, কারণ socket event handler (উপরে useEffect এ)
  // পুরনো state দেখতে পায় (stale closure) — ref সবসময় latest value দেয়
  const activeChatIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  // ---------------- একটা চ্যাট খোলা ----------------
  const openChat = useCallback(
    async (chatId: string) => {
      // আগের চ্যাট room থেকে বের হয়ে নতুন room এ ঢুকছি
      if (activeChatIdRef.current) {
        socketRef.current.emit('leave-chat', activeChatIdRef.current);
      }

      setActiveChatId(chatId);
      setMessages([]);
      setMessagePage(1);
      socketRef.current.emit('join-chat', chatId);

      // প্রথম পাতার (সবচেয়ে নতুন) মেসেজ গুলো fetch করছি
      const res = await axiosHr.get(`/chats/${chatId}/messages`, { params: { page: 1, limit: 25 } });
      setMessages(res.data.messages);
      setHasMoreMessages(res.data.pagination.hasMore);

      // নতুন চ্যাট খোলার পর সবচেয়ে নিচে scroll করে দিচ্ছি
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 50);
    },
    [axiosHr]
  );

  // ---------------- Direct (1-on-1) চ্যাট শুরু করা — sidebar এ employee ক্লিক করলে ----------------
  const startDirectChatMutation = useMutation({
    mutationFn: async (employeeId: string) => {
      const res = await axiosHr.post('/chats/direct', { employeeId });
      return res.data;
    },
    onSuccess: async (chat: ChatItem) => {
      await refetchChats();
      openChat(chat._id);
    },
  });

  // ---------------- Group চ্যাট তৈরি করা ----------------
  const createGroupMutation = useMutation({
    mutationFn: async () => {
      const res = await axiosHr.post('/chats/group', {
        groupName,
        participantIds: selectedForGroup,
      });
      return res.data;
    },
    onSuccess: async (chat: ChatItem) => {
      setShowGroupModal(false);
      setGroupName('');
      setSelectedForGroup([]);
      await refetchChats();
      openChat(chat._id);
    },
  });

  // ---------------- মেসেজ পাঠানো ----------------
  const handleSendMessage = () => {
    if (!messageInput.trim() || !activeChatId) return;

    // socket দিয়ে সরাসরি পাঠাচ্ছি — real-time delivery + DB সেভ দুটোই backend এর
    // socketServer.ts এর 'send-message' handler এ হচ্ছে
    socketRef.current.emit('send-message', { chatId: activeChatId, text: messageInput.trim() });
    setMessageInput('');
  };

  // ---------------- Enter চাপলে মেসেজ পাঠানো ----------------
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // ---------------- উপরে scroll করলে পুরনো মেসেজ লোড হওয়া (Messenger এর মতো) ----------------
  const handleScroll = async () => {
    const container = messagesContainerRef.current;
    if (!container || !activeChatId) return;

    // scrollTop প্রায় 0 এর কাছাকাছি মানে user একদম উপরে পৌঁছে গেছে
    if (container.scrollTop < 50 && hasMoreMessages && !loadingOlder) {
      setLoadingOlder(true);
      const nextPage = messagePage + 1;

      const prevScrollHeight = container.scrollHeight; // পুরনো height মনে রাখছি

      const res = await axiosHr.get(`/chats/${activeChatId}/messages`, {
        params: { page: nextPage, limit: 25 },
      });

      setMessages((prev) => [...res.data.messages, ...prev]); // পুরনো মেসেজ উপরে জোড়া দিচ্ছি
      setHasMoreMessages(res.data.pagination.hasMore);
      setMessagePage(nextPage);

      // scroll position ঠিক রাখার জন্য — নতুন মেসেজ উপরে যোগ হওয়ায় scroll jump হয়ে যায়,
      // এই ট্রিকটা দিয়ে user যেখানে ছিল ঠিক সেখানেই থাকে
      setTimeout(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight;
        }
      }, 0);

      setLoadingOlder(false);
    }
  };

  // নতুন মেসেজ এলে (নিজের পাঠানো বা অন্যের থেকে receive করা) নিচে scroll করা
  useEffect(() => {
    // শুধু তখনই auto-scroll করব যদি user ইতিমধ্যে নিচের দিকেই থাকে (পুরনো মেসেজ পড়ার সময় বিরক্ত না করে)
    const container = messagesContainerRef.current;
    if (container) {
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
      if (isNearBottom) {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [messages]);

  // ---------------- Helper: চ্যাটের display নাম বের করা ----------------
  const getChatDisplayName = (chat: ChatItem) => {
    if (chat.isGroup) return chat.groupName;
    // 1-on-1 চ্যাটে, নিজের নাম বাদ দিয়ে অন্যজনের নাম দেখাও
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
      {/* ================= বাম Sidebar — Employee list + Existing chats ================= */}
      <div className="w-80 border-r border-[#E4E9E4] flex flex-col shrink-0">
        {/* Header + Create Group বাটন */}
        <div className="p-4 border-b border-[#E4E9E4] flex items-center justify-between">
          <h2 className="font-bold text-[#2C3E2F] text-sm">Team Chat</h2>
          <button
            onClick={() => setShowGroupModal(true)}
            className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#8FB978] hover:bg-[#7CA666] px-3 py-1.5 rounded-lg transition-colors"
          >
            <FiUsers size={13} /> New Group
          </button>
        </div>

        {/* Search */}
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
          {/* ---- Existing chats (recent conversations, group + direct) ---- */}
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

          {/* ---- সব company employee (নতুন চ্যাট শুরু করার জন্য) ---- */}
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

      {/* ================= ডান পাশ — Chat window ================= */}
      <div className="flex-1 flex flex-col min-w-0">
        {!activeChatId ? (
          // কোনো চ্যাট এখনো খোলা নেই — empty state
          <div className="flex-1 flex flex-col items-center justify-center gap-3">
            <img src={ddImage} alt="No chat selected" className="w-56 h-56 object-contain" />
            <p className="text-[#2C3E2F] font-semibold text-sm">Select an employee to start chatting</p>
          </div>
        ) : (
          <>
            {/* Chat header */}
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

            {/* Messages area */}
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
                      {/* Group chat এ কার মেসেজ সেটা বোঝানোর জন্য নাম দেখাচ্ছি (নিজের ছাড়া) */}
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

            {/* Message input */}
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

      {/* ================= Create Group Modal ================= */}
      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E9E4]">
              <h3 className="font-bold text-[#2C3E2F]">Create Group Chat</h3>
              <button onClick={() => setShowGroupModal(false)} className="text-[#9CAA9C] hover:text-[#2C3E2F]">
                <FiX size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#6B7D6B] mb-1.5">Group name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Sales Team"
                  className="w-full px-3.5 py-2.5 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg text-sm text-[#2C3E2F] focus:outline-none focus:border-[#8FB978] transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B7D6B] mb-1.5">
                  Select members ({selectedForGroup.length} selected)
                </label>
                <div className="border border-[#E4E9E4] rounded-lg max-h-52 overflow-y-auto p-2 bg-[#F2F8EC]">
                  {employees
                    .filter((e) => e._id !== user?._id)
                    .map((emp) => {
                      const checked = selectedForGroup.includes(emp._id);
                      return (
                        <label
                          key={emp._id}
                          className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md cursor-pointer text-sm transition-colors ${
                            checked ? 'bg-[#DDEAC5]' : 'hover:bg-white'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedForGroup((prev) => [...prev, emp._id]);
                              else setSelectedForGroup((prev) => prev.filter((id) => id !== emp._id));
                            }}
                            className="w-4 h-4 rounded border-[#C7D6BF] text-[#8FB978] focus:ring-[#8FB978]"
                          />
                          <span className="text-[#2C3E2F]">{emp.name}</span>
                          <span className="text-[#9CAA9C] text-xs">— {emp.department}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F2F8EC] border-t border-[#E4E9E4] flex justify-end gap-3">
              <button
                onClick={() => setShowGroupModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-[#6B7D6B] hover:bg-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => createGroupMutation.mutate()}
                disabled={!groupName.trim() || selectedForGroup.length < 2 || createGroupMutation.isPending}
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-[#8FB978] hover:bg-[#7CA666] disabled:opacity-50 transition-colors"
              >
                {createGroupMutation.isPending ? 'Creating...' : 'Create Group'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HrChat;
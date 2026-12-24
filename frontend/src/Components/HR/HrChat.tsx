import React, { useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FiSend,
  FiUsers,
  FiX,
  FiMessageCircle,
  FiChevronLeft,
  FiSearch,
} from 'react-icons/fi';
import { Avatar, EmptyState } from '../../Common/ui';
import useAxiosHr from '../../URI/useAxiosHr';
import { AuthContext } from '../../Common/AUTH/AuthProvider';
import { getSocket } from '../../URI/socket';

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

  // Phone view: back to the chat list
  const closeChat = () => {
    if (activeChatIdRef.current) socketRef.current.emit('leave-chat', activeChatIdRef.current);
    setActiveChatId(null);
  };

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
    <div className="card flex h-[calc(100dvh-7rem)] overflow-hidden lg:h-[calc(100dvh-8rem)]">
      {/* ================= বাম Sidebar — Employee list + Existing chats ================= */}
      <div className={`w-full shrink-0 flex-col border-r border-line md:flex md:w-72 xl:w-80 ${activeChatId ? 'hidden' : 'flex'}`}>
        {/* Header + Create group বাটন */}
        <div className="p-4 border-b border-line flex items-center justify-between">
          <h1 className="text-base font-medium text-ink">Team chat</h1>
          <button
            onClick={() => setShowGroupModal(true)}
            className="btn btn-sm btn-primary"
          >
            <FiUsers size={13} /> New group
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-line">
          <div className="relative">
            <FiSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <input
              type="text"
              placeholder="Search"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              className="field pl-9"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* ---- Existing chats (recent conversations, group + direct) ---- */}
          {myChats.length > 0 && (
            <div>
              <p className="px-4 pt-3 pb-1 text-xs font-medium text-ink-3">Recent</p>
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
                      activeChatId === chat._id ? 'bg-raised' : 'hover:bg-raised'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <Avatar name={displayName} icon={chat.isGroup ? <FiUsers size={16} /> : undefined} />
                      {!chat.isGroup && isOnline && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-ok border-2 border-card" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink truncate">{displayName}</p>
                      <p className="text-xs text-ink-3 truncate">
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
            <p className="px-4 pt-3 pb-1 text-xs font-medium text-ink-3">Everyone</p>
            {filteredEmployees.map((emp) => {
              const isOnline = onlineUserIds.has(emp._id);
              return (
                <button
                  key={emp._id}
                  onClick={() => startDirectChatMutation.mutate(emp._id)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-raised"
                >
                  <div className="relative shrink-0">
                    <Avatar name={emp.name} />
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-ok border-2 border-card" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{emp.name}</p>
                    <p className="text-xs text-ink-3 truncate">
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
      <div className={`min-w-0 flex-1 flex-col md:flex ${activeChatId ? 'flex' : 'hidden'}`}>
        {!activeChatId ? (
          // কোনো চ্যাট এখনো খোলা নেই — empty state
          <div className="flex flex-1 items-center justify-center">
            <EmptyState icon={<FiMessageCircle size={24} />} title="Select an employee to start chatting" />
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div className="h-16 border-b border-line flex items-center px-5 gap-3 shrink-0">
              <button type="button" aria-label="Back to all chats" onClick={closeChat} className="icon-btn -ml-2 md:hidden">
                <FiChevronLeft size={18} />
              </button>
              <Avatar name={activeChatDisplayName} icon={activeChat?.isGroup ? <FiUsers size={16} /> : undefined} />
              <div>
                <p className="text-sm font-medium text-ink">{activeChatDisplayName}</p>
                {activeChat?.isGroup && (
                  <p className="text-xs text-ink-3">{activeChat.participants.length} members</p>
                )}
              </div>
            </div>

            {/* Messages area */}
            <div
              ref={messagesContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-page"
            >
              {loadingOlder && (
                <div className="flex justify-center py-2">
                  <div className="spinner" />
                </div>
              )}

              {messages.map((msg) => {
                const isMine = msg.sender._id === user?._id;
                return (
                  <div key={msg._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[70%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                      {/* Group chat এ কার মেসেজ সেটা বোঝানোর জন্য নাম দেখাচ্ছি (নিজের ছাড়া) */}
                      {!isMine && activeChat?.isGroup && (
                        <span className="text-xs font-medium text-ink-2 mb-0.5 px-1">{msg.sender.name}</span>
                      )}
                      <div
                        className={`px-4 py-2.5 text-sm ${
                          isMine
                            ? 'bg-accent-soft text-ink'
                            : 'border border-line bg-card text-ink'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-xs text-ink-3 mt-0.5 px-1">{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Message input */}
            <div className="p-4 border-t border-line flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message"
                className="field flex-1"
              />
              <button
                onClick={handleSendMessage}
                disabled={!messageInput.trim()}
                aria-label="Send message"
                className="btn btn-primary w-10 px-0"
              >
                <FiSend size={16} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* ================= Create Group Modal ================= */}
      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md overflow-hidden border border-line bg-card shadow-float">
            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
              <h3 className="font-medium text-ink">New group</h3>
              <button onClick={() => setShowGroupModal(false)} className="text-ink-3 hover:text-ink">
                <FiX size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="label">Group name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Banani site crew"
                  className="field"
                />
              </div>

              <div>
                <label className="label">
                  Select members ({selectedForGroup.length} selected)
                </label>
                <div className="border border-line max-h-52 overflow-y-auto p-2">
                  {employees
                    .filter((e) => e._id !== user?._id)
                    .map((emp) => {
                      const checked = selectedForGroup.includes(emp._id);
                      return (
                        <label
                          key={emp._id}
                          className={`flex items-center gap-2.5 px-2.5 py-2 cursor-pointer text-sm transition-colors ${
                            checked ? 'bg-raised' : 'hover:bg-raised'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedForGroup((prev) => [...prev, emp._id]);
                              else setSelectedForGroup((prev) => prev.filter((id) => id !== emp._id));
                            }}
                            className="size-4 shrink-0"
                          />
                          <span className="text-ink">{emp.name}</span>
                          <span className="text-ink-3 text-xs">{emp.department}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-line flex justify-end gap-3">
              <button
                onClick={() => setShowGroupModal(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={() => createGroupMutation.mutate()}
                disabled={!groupName.trim() || selectedForGroup.length < 2 || createGroupMutation.isPending}
                className="btn btn-primary"
              >
                {createGroupMutation.isPending ? 'Creating' : 'Create group'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HrChat;
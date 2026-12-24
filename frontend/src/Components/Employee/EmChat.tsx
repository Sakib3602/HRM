import React, { useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiChevronLeft, FiMessageCircle, FiSearch, FiSend, FiUsers } from 'react-icons/fi';
import { Avatar, EmptyState } from '../../Common/ui';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { AuthContext } from '../../Common/AUTH/AuthProvider';
import { getSocket } from '../../URI/socket';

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

  // Phone view: back to the chat list
  const closeChat = () => {
    if (activeChatIdRef.current) socketRef.current.emit('leave-chat', activeChatIdRef.current);
    setActiveChatId(null);
  };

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
    <div className="card flex h-[calc(100dvh-7rem)] overflow-hidden lg:h-[calc(100dvh-8rem)]">
      {/* ================= বাম Sidebar ================= */}
      <div className={`w-full shrink-0 flex-col border-r border-line md:flex md:w-72 xl:w-80 ${activeChatId ? 'hidden' : 'flex'}`}>
        {/* Header — ✅ "New Group" বাটন নেই, শুধু টাইটেল */}
        <div className="p-4 border-b border-line">
          <h1 className="text-base font-medium text-ink">Team chat</h1>
        </div>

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

          {/* HR-ও এই list এ থাকবে, কারণ employees.allUsers তে company এর সবাই আসে —
              employee HR এর সাথেও 1-on-1 চ্যাট শুরু করতে পারবে, এটাই স্বাভাবিক */}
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

      {/* ================= ডান পাশ — Chat window (HrChat.tsx এর সাথে হুবহু একই) ================= */}
      <div className={`min-w-0 flex-1 flex-col md:flex ${activeChatId ? 'flex' : 'hidden'}`}>
        {!activeChatId ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState icon={<FiMessageCircle size={24} />} title="Select someone to start chatting" />
          </div>
        ) : (
          <>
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

     
    </div>
  );
};

export default EmChat;
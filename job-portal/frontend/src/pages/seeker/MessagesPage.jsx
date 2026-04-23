import { useState, useEffect, useRef } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { messagesAPI } from '../../api/messages';
import { connectionsAPI } from '../../api/connections';
import {
  Search, Send, MessageSquare, Plus, ArrowLeft,
} from 'lucide-react';
import { getInitials, truncate, formatRelativeDate } from '../../utils/formatters';
import useDebounce from '../../hooks/useDebounce';
import { toast } from 'sonner';
import { cn } from '../../lib/utils';

const avatarGradients = [
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-violet-500 to-purple-600',
  'from-cyan-500 to-blue-600',
];

function getGradient(name) {
  if (!name) return avatarGradients[0];
  const idx = name.charCodeAt(0) % avatarGradients.length;
  return avatarGradients[idx];
}

function ConversationSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3 animate-pulse">
      <div className="w-12 h-12 rounded-full bg-gray-200 flex-shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <div className="h-4 bg-gray-200 rounded w-3/4" />
        <div className="h-3 bg-gray-200 rounded w-1/2" />
      </div>
    </div>
  );
}

function MessageSkeleton() {
  return (
    <div className="flex gap-2 animate-pulse">
      <div className="w-8 h-8 rounded-full bg-gray-200 flex-shrink-0" />
      <div className="max-w-xs space-y-2">
        <div className="h-4 bg-gray-200 rounded w-32" />
        <div className="h-3 bg-gray-200 rounded w-24" />
      </div>
    </div>
  );
}

export default function MessagesPage() {
  const [conversations, setConversations] = useState([]);
  const [convLoading, setConvLoading] = useState(true);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  // New conversation modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [connections, setConnections] = useState([]);
  const [connLoading, setConnLoading] = useState(false);
  const [connSearch, setConnSearch] = useState('');
  const debouncedConnSearch = useDebounce(connSearch, 300);

  const messagesEndRef = useRef(null);
  const messageInputRef = useRef(null);
  const selectedConvIdRef = useRef(null);

  // Fetch conversations - initial load and search
  useEffect(() => {
    const params = {};
    if (debouncedSearch) params.search = debouncedSearch;
    let cancelled = false;
    messagesAPI.getConversations(params)
      .then((res) => {
        if (!cancelled) setConversations(res.data.items || res.data || []);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setConvLoading(false); });
    return () => { cancelled = true; };
  }, [debouncedSearch]);

  // Poll for conversation list updates every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      messagesAPI.getConversations()
        .then((res) => {
          const items = res.data.items || res.data || [];
          setConversations((prev) => {
            const prevStr = JSON.stringify(prev.map((c) => ({
              id: c.id,
              last_message: c.last_message?.id,
              unread: c.unread_count,
            })));
            const newStr = JSON.stringify(items.map((c) => ({
              id: c.id,
              last_message: c.last_message?.id,
              unread: c.unread_count,
            })));
            if (prevStr !== newStr) return items;
            return prev;
          });
        })
        .catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  // Fetch messages when conversation selected
  useEffect(() => {
    if (!selectedConv) return;
    selectedConvIdRef.current = selectedConv.id;
    let cancelled = false;
    // Set loading only in the async callback flow, not synchronously in effect
    messagesAPI.getMessages(selectedConv.id)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.data.items || res.data.messages || res.data || []);
        }
      })
      .catch(() => { if (!cancelled) toast.error('Failed to load messages'); })
      .finally(() => { if (!cancelled) setMsgLoading(false); });
    // Mark as read and update unread count locally
    messagesAPI.markAsRead(selectedConv.id)
      .then(() => {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedConv.id ? { ...c, unread_count: 0 } : c
          )
        );
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [selectedConv]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Poll for messages in active conversation every 10 seconds
  useEffect(() => {
    if (!selectedConv) return;
    const interval = setInterval(() => {
      messagesAPI.getMessages(selectedConv.id)
        .then((res) => {
          const newMsgs = res.data.items || res.data.messages || res.data || [];
          setMessages((prev) => {
            if (newMsgs.length !== prev.length) return newMsgs;
            return prev;
          });
        })
        .catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, [selectedConv]);

  // Send message
  const handleSend = async () => {
    const text = newMessage.trim();
    if (!text || !selectedConv || sending) return;
    setSending(true);
    try {
      const res = await messagesAPI.sendMessage(selectedConv.id, { content: text });
      setMessages((prev) => [...prev, res.data.message || res.data]);
      setNewMessage('');
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConv.id
            ? { ...c, last_message: { content: text, created_at: new Date().toISOString() }, last_message_at: new Date().toISOString() }
            : c
        )
      );
    } catch {
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  // Handle key press
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // New conversation - open modal and load connections
  const openNewConversation = () => {
    setShowNewModal(true);
    connectionsAPI.getConnections({ search: debouncedConnSearch })
      .then((res) => setConnections(res.data.items || res.data || []))
      .catch(() => toast.error('Failed to load connections'))
      .finally(() => setConnLoading(false));
  };

  // Fetch connections for modal when search changes
  useEffect(() => {
    if (!showNewModal) return;
    let cancelled = false;
    connectionsAPI.getConnections({ search: debouncedConnSearch })
      .then((res) => { if (!cancelled) setConnections(res.data.items || res.data || []); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setConnLoading(false); });
    return () => { cancelled = true; };
  }, [showNewModal, debouncedConnSearch]);

  const startConversation = async (person) => {
    try {
      const res = await messagesAPI.createConversation({
        recipient_id: person.id,
        recipient_name: person.name || person.full_name || `${person.first_name || ''} ${person.last_name || ''}`.trim(),
      });
      const conv = res.data.conversation || res.data;
      setShowNewModal(false);
      // Refresh conversations list
      const convRes = await messagesAPI.getConversations();
      setConversations(convRes.data.items || convRes.data || []);
      setSelectedConv(conv);
    } catch {
      toast.error('Failed to create conversation');
    }
  };

  // Get other user's info from conversation
  const getOtherUser = (conv) => {
    return conv.other_user || conv.participant || conv.recipient || {
      name: conv.other_user_name || conv.name || 'Unknown',
      headline: conv.other_user_headline || '',
    };
  };

  const otherUser = selectedConv ? getOtherUser(selectedConv) : null;
  const otherName = otherUser?.name || otherUser?.full_name || `${otherUser?.first_name || ''} ${otherUser?.last_name || ''}`.trim() || 'Unknown';

  // Mobile: show list or chat
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const handleSelectConv = (conv) => {
    setSelectedConv(conv);
    setMobileShowChat(true);
  };

  const handleBackToList = () => {
    setMobileShowChat(false);
    setSelectedConv(null);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Messaging</h1>
          <p className="text-gray-500 mt-1">Chat with your connections</p>
        </div>
      </div>

      {/* Split pane container */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden" style={{ height: 'calc(100vh - 200px)', minHeight: '500px' }}>
        <div className="flex h-full">
          {/* Left pane: Conversation list */}
          <div
            className={cn(
              'w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-gray-200 flex flex-col',
              mobileShowChat ? 'hidden md:flex' : 'flex'
            )}
          >
            {/* Search + New message */}
            <div className="p-3 border-b border-gray-100 space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search conversations..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder:text-gray-400"
                  />
                </div>
                <Button variant="primary" size="sm" onClick={openNewConversation} className="gap-1 flex-shrink-0">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">New</span>
                </Button>
              </div>
            </div>

            {/* Conversation list */}
            <div className="flex-1 overflow-y-auto">
              {convLoading ? (
                <div className="py-2">
                  {[1, 2, 3, 4, 5].map((i) => <ConversationSkeleton key={i} />)}
                </div>
              ) : conversations.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title="No conversations"
                  description="Start a new conversation with a connection"
                  action={
                    <Button variant="outline" size="sm" onClick={openNewConversation} className="gap-1">
                      <Plus className="h-4 w-4" />
                      New message
                    </Button>
                  }
                />
              ) : (
                <div>
                  {conversations.map((conv) => {
                    const user = getOtherUser(conv);
                    const name = user?.name || user?.full_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Unknown';
                    const initials = getInitials(name);
                    const gradient = getGradient(name);
                    const lastMsg = conv.last_message?.content || conv.last_message || '';
                    const time = conv.last_message_at || conv.last_message?.created_at || conv.updated_at;
                    const unread = conv.unread_count || 0;
                    const isSelected = selectedConv?.id === conv.id;

                    return (
                      <button
                        key={conv.id}
                        onClick={() => handleSelectConv(conv)}
                        className={cn(
                          'w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left border-b border-gray-50',
                          isSelected && 'bg-indigo-50 hover:bg-indigo-50'
                        )}
                      >
                        {/* Avatar */}
                        <div className="relative flex-shrink-0">
                          <div
                            className={`w-12 h-12 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-semibold text-sm`}
                          >
                            {initials}
                          </div>
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className={cn('text-sm truncate', unread > 0 ? 'font-semibold text-gray-900' : 'font-medium text-gray-800')}>
                              {name}
                            </span>
                            {time && (
                              <span className="text-xs text-gray-400 flex-shrink-0">
                                {formatRelativeDate(time)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <p className={cn('text-xs truncate', unread > 0 ? 'text-gray-700 font-medium' : 'text-gray-500')}>
                              {truncate(lastMsg, 45)}
                            </p>
                            {unread > 0 && (
                              <span className="flex-shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-xs font-bold">
                                {unread > 9 ? '9+' : unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right pane: Chat area */}
          <div
            className={cn(
              'flex-1 flex flex-col min-w-0',
              !mobileShowChat ? 'hidden md:flex' : 'flex'
            )}
          >
            {selectedConv ? (
              <>
                {/* Chat header */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 bg-white">
                  {/* Mobile back button */}
                  <button
                    onClick={handleBackToList}
                    className="md:hidden p-1 -ml-1 text-gray-500 hover:text-gray-700"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>

                  <div
                    className={`w-10 h-10 rounded-full bg-gradient-to-br ${getGradient(otherName)} flex items-center justify-center text-white font-semibold text-sm flex-shrink-0`}
                  >
                    {getInitials(otherName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 text-sm truncate">{otherName}</h3>
                    <p className="text-xs text-green-500 flex items-center gap-1">
                      <span className="w-2 h-2 bg-green-500 rounded-full inline-block" />
                      Online
                    </p>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-gray-50">
                  {msgLoading ? (
                    <div className="space-y-4">
                      {[1, 2, 3, 4].map((i) => <MessageSkeleton key={i} />)}
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                      <p className="text-gray-400 text-sm">No messages yet. Say hello!</p>
                    </div>
                  ) : (
                    messages.map((msg, idx) => {
                      const isSent = msg.sender_id === selectedConv?.current_user_id || msg.is_sent || msg.is_mine;
                      const senderName = msg.sender_name || msg.sender?.name || 'Unknown';
                      const msgInitials = getInitials(senderName);
                      const msgGradient = getGradient(senderName);

                      return (
                        <div
                          key={msg.id || idx}
                          className={cn('flex gap-2', isSent ? 'justify-end' : 'justify-start')}
                        >
                          {!isSent && (
                            <div
                              className={`w-8 h-8 rounded-full bg-gradient-to-br ${msgGradient} flex items-center justify-center text-white font-semibold text-xs flex-shrink-0 mt-1`}
                            >
                              {msgInitials}
                            </div>
                          )}
                          <div
                            className={cn(
                              'max-w-xs sm:max-w-sm lg:max-w-md rounded-2xl px-4 py-2.5',
                              isSent
                                ? 'bg-indigo-600 text-white rounded-br-md'
                                : 'bg-white border border-gray-200 text-gray-900 rounded-bl-md'
                            )}
                          >
                            <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                            <p
                              className={cn(
                                'text-xs mt-1',
                                isSent ? 'text-indigo-200' : 'text-gray-400'
                              )}
                            >
                              {msg.created_at ? formatRelativeDate(msg.created_at) : ''}
                            </p>
                          </div>
                          {isSent && (
                            <div
                              className={`w-8 h-8 rounded-full bg-gradient-to-br ${getGradient('You')} flex items-center justify-center text-white font-semibold text-xs flex-shrink-0 mt-1`}
                            >
                              Y
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Message input */}
                <div className="border-t border-gray-200 p-3 bg-white">
                  <div className="flex items-end gap-2">
                    <textarea
                      ref={messageInputRef}
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Type a message..."
                      rows={1}
                      className="flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder:text-gray-400 max-h-32"
                      style={{ minHeight: '40px' }}
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleSend}
                      disabled={!newMessage.trim() || sending}
                      loading={sending}
                      className="gap-1 flex-shrink-0 h-10"
                    >
                      <Send className="h-4 w-4" />
                      <span className="hidden sm:inline">Send</span>
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              /* Empty state - no conversation selected */
              <div className="flex-1 flex items-center justify-center bg-gray-50">
                <EmptyState
                  icon={MessageSquare}
                  title="Select a conversation"
                  description="Choose a conversation from the left or start a new one"
                  action={
                    <Button variant="outline" size="sm" onClick={openNewConversation} className="gap-1">
                      <Plus className="h-4 w-4" />
                      New message
                    </Button>
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* New conversation modal */}
      <Modal
        isOpen={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="New Message"
        size="md"
      >
        <div className="space-y-4">
          {/* Search connections */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search your connections..."
              value={connSearch}
              onChange={(e) => setConnSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder:text-gray-400"
            />
          </div>

          {/* Connections list */}
          <div className="max-h-80 overflow-y-auto space-y-1">
            {connLoading ? (
              <div className="py-8 flex items-center justify-center">
                <div className="w-6 h-6 animate-spin rounded-full border-2 border-gray-200 border-t-indigo-600" />
              </div>
            ) : connections.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                {connSearch ? `No connections found for "${connSearch}"` : 'No connections available'}
              </p>
            ) : (
              connections.map((person) => {
                const name = person.name || person.full_name || `${person.first_name || ''} ${person.last_name || ''}`.trim() || 'Unknown';
                const headline = person.headline || person.title || '';
                const initials = getInitials(name);
                const gradient = getGradient(name);

                return (
                  <button
                    key={person.id}
                    onClick={() => startConversation(person)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-gray-50 transition-colors text-left"
                  >
                    <div
                      className={`w-10 h-10 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-semibold text-xs flex-shrink-0`}
                    >
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{name}</p>
                      {headline && (
                        <p className="text-xs text-gray-500 truncate">{truncate(headline, 50)}</p>
                      )}
                    </div>
                    <MessageSquare className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

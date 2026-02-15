import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { 
  MessageSquare, Plus, History, Settings, Send, LogOut, 
  Check, Copy, Trash2, ChevronRight, User, Loader2, X, Menu
} from "lucide-react";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll-area";
import { Textarea } from "../components/ui/textarea";
import { toast } from "sonner";
import { API, useAuth } from "../App";

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [targetUsername, setTargetUsername] = useState("");
  const [messageIntent, setMessageIntent] = useState("");
  const [generatedMessage, setGeneratedMessage] = useState(null);
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sendingToWeChat, setSendingToWeChat] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("chat");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const fetchConversations = async () => {
    try {
      const response = await fetch(`${API}/conversations`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setConversations(data);
      }
    } catch (error) {
      console.error("Failed to fetch conversations:", error);
    }
  };

  const loadConversation = async (conversationId) => {
    try {
      const response = await fetch(`${API}/conversations/${conversationId}`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setActiveConversation(data.conversation);
        setMessages(data.messages);
        setTargetUsername(data.conversation.target_username || "");
        setGeneratedMessage(null);
        setSelectedVersion(null);
      }
    } catch (error) {
      console.error("Failed to load conversation:", error);
    }
  };

  const createNewConversation = () => {
    setActiveConversation(null);
    setMessages([]);
    setTargetUsername("");
    setMessageIntent("");
    setGeneratedMessage(null);
    setSelectedVersion(null);
    setShowPreview(false);
  };

  const deleteConversation = async (conversationId) => {
    try {
      const response = await fetch(`${API}/conversations/${conversationId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (response.ok) {
        toast.success("Conversation deleted");
        fetchConversations();
        if (activeConversation?.conversation_id === conversationId) {
          createNewConversation();
        }
      }
    } catch (error) {
      toast.error("Failed to delete conversation");
    }
  };

  const generateMessage = async () => {
    if (!targetUsername.trim() || !messageIntent.trim()) {
      toast.error("Please enter both recipient and message intent");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API}/generate-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          target_username: targetUsername,
          message_intent: messageIntent,
          conversation_id: activeConversation?.conversation_id || null
        })
      });

      if (response.ok) {
        const data = await response.json();
        setGeneratedMessage(data);
        setActiveConversation({ conversation_id: data.conversation_id });
        
        // Add to messages display
        const newUserMsg = {
          message_id: `user_${Date.now()}`,
          role: 'user',
          content: `To: ${targetUsername}\n\nIntent: ${messageIntent}`,
          created_at: new Date().toISOString()
        };
        const newAiMsg = {
          message_id: data.message_id,
          role: 'assistant',
          natural_version: data.natural_version,
          professional_version: data.professional_version,
          created_at: new Date().toISOString()
        };
        setMessages(prev => [...prev, newUserMsg, newAiMsg]);
        setMessageIntent("");
        fetchConversations();
        toast.success("Messages generated!");
      } else {
        toast.error("Failed to generate message");
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast.error("Error generating message");
    } finally {
      setLoading(false);
    }
  };

  const selectVersion = async (version) => {
    if (!generatedMessage) return;
    
    setSelectedVersion(version);
    try {
      await fetch(`${API}/select-version`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          message_id: generatedMessage.message_id,
          selected_version: version
        })
      });
      setShowPreview(true);
    } catch (error) {
      console.error("Select version error:", error);
    }
  };

  const sendToWeChat = async () => {
    if (!generatedMessage || !selectedVersion) return;

    setSendingToWeChat(true);
    try {
      const response = await fetch(`${API}/wechat/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          message_id: generatedMessage.message_id,
          target_username: targetUsername
        })
      });

      if (response.ok) {
        toast.success("Message sent to WeChat! (Simulated)");
        setShowPreview(false);
        setGeneratedMessage(null);
        setSelectedVersion(null);
      } else {
        toast.error("Failed to send message");
      }
    } catch (error) {
      toast.error("Error sending message");
    } finally {
      setSendingToWeChat(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const getSelectedContent = () => {
    if (!generatedMessage || !selectedVersion) return "";
    return selectedVersion === 'natural' 
      ? generatedMessage.natural_version 
      : generatedMessage.professional_version;
  };

  return (
    <div className="h-screen bg-[#030712] flex overflow-hidden">
      {/* Noise Overlay */}
      <div className="fixed inset-0 noise-overlay z-50 pointer-events-none"></div>

      {/* Mobile Menu Button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="md:hidden fixed top-4 left-4 z-40 p-2 rounded-lg glass-heavy"
        data-testid="mobile-menu-btn"
      >
        <Menu className="w-5 h-5 text-white" />
      </button>

      {/* Sidebar */}
      <AnimatePresence>
        {(sidebarOpen || window.innerWidth >= 768) && (
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            className={`w-[280px] h-full glass-heavy border-r border-white/5 flex flex-col fixed md:relative z-30 ${
              sidebarOpen ? 'block' : 'hidden md:flex'
            }`}
          >
            {/* Logo */}
            <div className="p-5 border-b border-white/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-white" />
                </div>
                <span className="font-outfit font-bold text-lg text-white">MessageCraft</span>
              </div>
            </div>

            {/* Navigation */}
            <div className="p-4 space-y-2">
              <Button
                onClick={createNewConversation}
                className="w-full justify-start gap-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl h-11"
                data-testid="new-conversation-btn"
              >
                <Plus className="w-4 h-4" />
                New Conversation
              </Button>
              
              <div className="flex gap-1 p-1 bg-white/5 rounded-lg">
                <button
                  onClick={() => setActiveTab("chat")}
                  className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                    activeTab === "chat" 
                      ? "bg-white/10 text-white" 
                      : "text-gray-400 hover:text-white"
                  }`}
                  data-testid="tab-chat"
                >
                  <History className="w-4 h-4 inline mr-2" />
                  History
                </button>
                <button
                  onClick={() => setActiveTab("settings")}
                  className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                    activeTab === "settings" 
                      ? "bg-white/10 text-white" 
                      : "text-gray-400 hover:text-white"
                  }`}
                  data-testid="tab-settings"
                >
                  <Settings className="w-4 h-4 inline mr-2" />
                  Settings
                </button>
              </div>
            </div>

            {/* Content */}
            <ScrollArea className="flex-1 px-4">
              {activeTab === "chat" ? (
                <div className="space-y-2 pb-4">
                  {conversations.length === 0 ? (
                    <p className="text-gray-500 text-sm text-center py-8">No conversations yet</p>
                  ) : (
                    conversations.map((conv) => (
                      <div
                        key={conv.conversation_id}
                        className={`group flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${
                          activeConversation?.conversation_id === conv.conversation_id
                            ? "bg-blue-500/20 border border-blue-500/30"
                            : "hover:bg-white/5"
                        }`}
                        onClick={() => loadConversation(conv.conversation_id)}
                        data-testid={`conversation-${conv.conversation_id}`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-gray-800 flex items-center justify-center flex-shrink-0">
                          <User className="w-4 h-4 text-gray-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-sm font-medium truncate">
                            {conv.target_username || conv.title}
                          </p>
                          <p className="text-gray-500 text-xs truncate">
                            {new Date(conv.updated_at).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteConversation(conv.conversation_id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/20 rounded-lg transition-all"
                          data-testid={`delete-conv-${conv.conversation_id}`}
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="py-4 space-y-4">
                  <div className="glass-light rounded-xl p-4">
                    <h3 className="text-white font-medium mb-2">Account</h3>
                    <div className="flex items-center gap-3">
                      {user?.picture ? (
                        <img src={user.picture} alt="" className="w-10 h-10 rounded-full" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                          <span className="text-white font-medium">
                            {user?.name?.charAt(0) || 'U'}
                          </span>
                        </div>
                      )}
                      <div>
                        <p className="text-white text-sm font-medium">{user?.name}</p>
                        <p className="text-gray-500 text-xs">{user?.email}</p>
                      </div>
                    </div>
                  </div>
                  <div className="glass-light rounded-xl p-4">
                    <h3 className="text-white font-medium mb-2">Provider</h3>
                    <p className="text-gray-400 text-sm capitalize">{user?.auth_provider || 'Google'}</p>
                  </div>
                </div>
              )}
            </ScrollArea>

            {/* User & Logout */}
            <div className="p-4 border-t border-white/5">
              <Button
                onClick={handleLogout}
                variant="ghost"
                className="w-full justify-start gap-3 text-gray-400 hover:text-white hover:bg-white/5"
                data-testid="logout-btn"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </Button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Chat Header */}
        <header className="p-4 md:p-6 border-b border-white/5 glass-heavy">
          <div className="flex items-center gap-4">
            <div className="hidden md:flex w-10 h-10 rounded-xl bg-blue-500/20 items-center justify-center">
              <MessageSquare className="w-5 h-5 text-blue-400" />
            </div>
            <div className="flex-1 ml-10 md:ml-0">
              <h1 className="font-outfit font-semibold text-lg text-white">
                {activeConversation ? `Chat with ${targetUsername || 'Contact'}` : 'New Message'}
              </h1>
              <p className="text-gray-500 text-sm">AI-powered business communication</p>
            </div>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <ScrollArea className="flex-1 p-4 md:p-6">
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center py-16"
                >
                  <div className="w-16 h-16 rounded-2xl bg-blue-500/20 flex items-center justify-center mx-auto mb-6">
                    <MessageSquare className="w-8 h-8 text-blue-400" />
                  </div>
                  <h2 className="font-outfit font-semibold text-xl text-white mb-2">
                    Start a New Conversation
                  </h2>
                  <p className="text-gray-500 max-w-md mx-auto">
                    Enter the WeChat username of your contact and describe what you want to communicate. 
                    AI will generate both natural and professional message options.
                  </p>
                </motion.div>
              ) : (
                messages.map((msg, index) => (
                  <motion.div
                    key={msg.message_id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'user' ? (
                      <div className="bg-blue-600 text-white rounded-2xl rounded-br-sm p-4 max-w-[85%]">
                        <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                      </div>
                    ) : (
                      <div className="w-full max-w-[95%] space-y-4">
                        {/* Natural Version */}
                        <div 
                          className={`glass-light rounded-2xl rounded-bl-sm p-5 cursor-pointer transition-all ${
                            selectedVersion === 'natural' 
                              ? 'border-2 border-blue-500 shadow-lg shadow-blue-500/20' 
                              : 'border border-white/10 hover:border-blue-500/50'
                          }`}
                          onClick={() => selectVersion('natural')}
                          data-testid="select-natural-version"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-blue-400 text-xs font-medium uppercase tracking-wider">
                              Natural Version
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyToClipboard(msg.natural_version);
                                }}
                                className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                                data-testid="copy-natural"
                              >
                                <Copy className="w-4 h-4 text-gray-400" />
                              </button>
                              {selectedVersion === 'natural' && (
                                <Check className="w-4 h-4 text-blue-400" />
                              )}
                            </div>
                          </div>
                          <p className="text-gray-200 text-sm leading-relaxed">{msg.natural_version}</p>
                        </div>

                        {/* Professional Version */}
                        <div 
                          className={`glass-light rounded-2xl rounded-bl-sm p-5 cursor-pointer transition-all ${
                            selectedVersion === 'professional' 
                              ? 'border-2 border-blue-500 shadow-lg shadow-blue-500/20' 
                              : 'border border-white/10 hover:border-blue-500/50'
                          }`}
                          onClick={() => selectVersion('professional')}
                          data-testid="select-professional-version"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-gray-400 text-xs font-medium uppercase tracking-wider">
                              Professional Version
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyToClipboard(msg.professional_version);
                                }}
                                className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                                data-testid="copy-professional"
                              >
                                <Copy className="w-4 h-4 text-gray-400" />
                              </button>
                              {selectedVersion === 'professional' && (
                                <Check className="w-4 h-4 text-blue-400" />
                              )}
                            </div>
                          </div>
                          <p className="text-gray-200 text-sm leading-relaxed">{msg.professional_version}</p>
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Input Area */}
          <div className="p-4 md:p-6 border-t border-white/5 glass-heavy">
            <div className="max-w-3xl mx-auto space-y-4">
              {/* Target Username Input */}
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <label className="text-gray-400 text-xs uppercase tracking-wider mb-1.5 block">
                    WeChat Username
                  </label>
                  <input
                    type="text"
                    value={targetUsername}
                    onChange={(e) => setTargetUsername(e.target.value)}
                    placeholder="Enter recipient's WeChat ID"
                    className="w-full bg-gray-800/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all text-sm"
                    data-testid="target-username-input"
                  />
                </div>
              </div>

              {/* Message Intent */}
              <div>
                <label className="text-gray-400 text-xs uppercase tracking-wider mb-1.5 block">
                  What do you want to say?
                </label>
                <div className="relative">
                  <Textarea
                    value={messageIntent}
                    onChange={(e) => setMessageIntent(e.target.value)}
                    placeholder="e.g., Ask for a 10% discount on a 500-unit order while maintaining a good relationship"
                    className="w-full min-h-[100px] bg-gray-800/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all resize-none text-sm"
                    data-testid="message-intent-input"
                  />
                  <Button
                    onClick={generateMessage}
                    disabled={loading || !targetUsername.trim() || !messageIntent.trim()}
                    className="absolute bottom-3 right-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2 btn-glow disabled:opacity-50"
                    data-testid="generate-btn"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        Generate
                        <ChevronRight className="w-4 h-4 ml-1" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Send Preview Modal */}
      <AnimatePresence>
        {showPreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowPreview(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg glass-heavy rounded-2xl p-6"
              data-testid="send-preview-modal"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-outfit font-semibold text-xl text-white">Send to WeChat</h2>
                <button
                  onClick={() => setShowPreview(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  data-testid="close-preview-btn"
                >
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="glass-light rounded-xl p-4">
                  <p className="text-gray-400 text-xs uppercase tracking-wider mb-2">Recipient</p>
                  <p className="text-white font-medium">{targetUsername}</p>
                </div>

                <div className="glass-light rounded-xl p-4">
                  <p className="text-gray-400 text-xs uppercase tracking-wider mb-2">
                    Message ({selectedVersion} version)
                  </p>
                  <p className="text-gray-200 text-sm leading-relaxed">{getSelectedContent()}</p>
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={() => setShowPreview(false)}
                    variant="outline"
                    className="flex-1 bg-white/5 border-white/10 text-white hover:bg-white/10"
                    data-testid="cancel-send-btn"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={sendToWeChat}
                    disabled={sendingToWeChat}
                    className="flex-1 bg-[#07C160] hover:bg-[#06AD56] text-white"
                    data-testid="confirm-send-btn"
                  >
                    {sendingToWeChat ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Send className="w-4 h-4 mr-2" />
                    )}
                    Send to WeChat
                  </Button>
                </div>
              </div>

              <p className="text-gray-500 text-xs text-center mt-4">
                This is a simulated send. Real WeChat integration requires official API access.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;

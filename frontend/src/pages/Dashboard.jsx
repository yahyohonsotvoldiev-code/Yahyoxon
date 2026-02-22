import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { 
  MessageSquare, Plus, History, Settings, Send, LogOut, 
  Check, Copy, Trash2, ChevronRight, User, Loader2, X, 
  Search, Image, Crown, Home, Sparkles
} from "lucide-react";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll-area";
import { Textarea } from "../components/ui/textarea";
import { toast } from "sonner";
import { API, useAuth } from "../App";

const Dashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, refreshUser } = useAuth();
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
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const isPremium = user?.is_premium;
  const messageCount = user?.message_count || 0;
  const messageLimit = user?.message_limit || 5;
  const messagesRemaining = Math.max(0, messageLimit - messageCount);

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
    setUploadedImage(null);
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

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isPremium) {
      setShowUpgradeModal(true);
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedImage(reader.result);
      toast.success("Image attached");
    };
    reader.readAsDataURL(file);
  };

  const generateMessage = async () => {
    if (!targetUsername.trim() || !messageIntent.trim()) {
      toast.error("Please enter both recipient and message intent");
      return;
    }

    if (!isPremium && messagesRemaining <= 0) {
      setShowUpgradeModal(true);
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
          conversation_id: activeConversation?.conversation_id || null,
          image_base64: uploadedImage
        })
      });

      if (response.status === 403) {
        setShowUpgradeModal(true);
        return;
      }

      if (response.ok) {
        const data = await response.json();
        setGeneratedMessage(data);
        setActiveConversation({ conversation_id: data.conversation_id });
        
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
        setUploadedImage(null);
        fetchConversations();
        refreshUser();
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
        toast.success("Message sent to WeChat!");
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

  const handleUpgrade = async (packageId = "monthly") => {
    setUpgrading(true);
    try {
      const originUrl = window.location.origin;
      const response = await fetch(`${API}/payments/create-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ 
          package_id: packageId,
          origin_url: originUrl
        })
      });

      if (response.ok) {
        const data = await response.json();
        // Redirect to Stripe Checkout
        window.location.href = data.checkout_url;
      } else {
        toast.error("Failed to start checkout");
      }
    } catch (error) {
      toast.error("Error processing payment");
    } finally {
      setUpgrading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied!");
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
    <div className="h-screen bg-[#030712] flex flex-col overflow-hidden">
      {/* App Header */}
      <header className="px-4 py-3 glass-heavy border-b border-white/5 flex items-center justify-between safe-area-top">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-outfit font-semibold text-white text-sm">MessageCraft</h1>
            {!isPremium && (
              <p className="text-xs text-gray-500">{messagesRemaining}/{messageLimit} messages left</p>
            )}
            {isPremium && (
              <p className="text-xs text-blue-400 flex items-center gap-1">
                <Crown className="w-3 h-3" /> Premium
              </p>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {!isPremium && (
            <Button
              onClick={() => setShowUpgradeModal(true)}
              size="sm"
              className="bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs rounded-full px-3 h-8"
              data-testid="upgrade-btn-header"
            >
              <Crown className="w-3 h-3 mr-1" />
              Upgrade
            </Button>
          )}
          <Button
            onClick={handleLogout}
            variant="ghost"
            size="sm"
            className="text-gray-400 h-8 w-8 p-0"
            data-testid="logout-btn"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Chat Messages */}
        <ScrollArea className="flex-1 p-4">
          <div className="max-w-2xl mx-auto space-y-4">
            {messages.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-2xl bg-blue-500/20 flex items-center justify-center mx-auto mb-4">
                  <Sparkles className="w-8 h-8 text-blue-400" />
                </div>
                <h2 className="font-outfit font-semibold text-lg text-white mb-2">
                  AI Message Generator
                </h2>
                <p className="text-gray-500 text-sm max-w-xs mx-auto">
                  Enter recipient's WeChat and your intent. AI creates natural & professional versions.
                </p>
              </div>
            ) : (
              messages.map((msg, index) => (
                <div
                  key={msg.message_id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="bg-blue-600 text-white rounded-2xl rounded-br-sm p-3 max-w-[85%]">
                      <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                    </div>
                  ) : (
                    <div className="w-full space-y-3">
                      {/* Natural Version */}
                      <div 
                        className={`glass-light rounded-2xl p-4 cursor-pointer transition-all ${
                          selectedVersion === 'natural' 
                            ? 'border-2 border-blue-500' 
                            : 'border border-white/10'
                        }`}
                        onClick={() => selectVersion('natural')}
                        data-testid="select-natural-version"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-blue-400 text-xs font-medium">NATURAL</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copyToClipboard(msg.natural_version);
                              }}
                              className="p-1 hover:bg-white/10 rounded"
                            >
                              <Copy className="w-3.5 h-3.5 text-gray-400" />
                            </button>
                            {selectedVersion === 'natural' && <Check className="w-4 h-4 text-blue-400" />}
                          </div>
                        </div>
                        <p className="text-gray-200 text-sm">{msg.natural_version}</p>
                      </div>

                      {/* Professional Version */}
                      <div 
                        className={`glass-light rounded-2xl p-4 cursor-pointer transition-all ${
                          selectedVersion === 'professional' 
                            ? 'border-2 border-blue-500' 
                            : 'border border-white/10'
                        }`}
                        onClick={() => selectVersion('professional')}
                        data-testid="select-professional-version"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-gray-400 text-xs font-medium">PROFESSIONAL</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copyToClipboard(msg.professional_version);
                              }}
                              className="p-1 hover:bg-white/10 rounded"
                            >
                              <Copy className="w-3.5 h-3.5 text-gray-400" />
                            </button>
                            {selectedVersion === 'professional' && <Check className="w-4 h-4 text-blue-400" />}
                          </div>
                        </div>
                        <p className="text-gray-200 text-sm">{msg.professional_version}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="p-4 glass-heavy border-t border-white/5">
          <div className="max-w-2xl mx-auto space-y-3">
            {/* Target Username */}
            <input
              type="text"
              value={targetUsername}
              onChange={(e) => setTargetUsername(e.target.value)}
              placeholder="WeChat Username"
              className="w-full bg-gray-800/50 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 text-sm outline-none focus:border-blue-500/50"
              data-testid="target-username-input"
            />

            {/* Message Intent with Actions */}
            <div className="relative">
              <Textarea
                value={messageIntent}
                onChange={(e) => setMessageIntent(e.target.value)}
                placeholder="What do you want to say?"
                className="w-full min-h-[80px] bg-gray-800/50 border border-white/10 rounded-xl px-4 py-3 pr-24 text-white placeholder-gray-500 text-sm resize-none outline-none focus:border-blue-500/50"
                data-testid="message-intent-input"
              />
              
              {/* Action Buttons */}
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                {/* Image Upload */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-2 rounded-lg transition-colors ${
                    isPremium ? 'hover:bg-white/10 text-gray-400' : 'text-gray-600'
                  }`}
                  title={isPremium ? "Attach image" : "Premium feature"}
                  data-testid="image-upload-btn"
                >
                  <Image className="w-5 h-5" />
                </button>
                
                {/* Generate Button */}
                <Button
                  onClick={generateMessage}
                  disabled={loading || !targetUsername.trim() || !messageIntent.trim()}
                  className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 h-9 text-sm"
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

              {/* Uploaded Image Preview */}
              {uploadedImage && (
                <div className="absolute top-2 right-2 w-12 h-12 rounded-lg overflow-hidden border border-white/20">
                  <img src={uploadedImage} alt="Upload" className="w-full h-full object-cover" />
                  <button
                    onClick={() => setUploadedImage(null)}
                    className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      <nav className="glass-heavy border-t border-white/5 px-6 py-2 safe-area-bottom">
        <div className="max-w-md mx-auto flex items-center justify-around">
          <button
            onClick={createNewConversation}
            className="flex flex-col items-center gap-1 py-2 px-4 text-blue-400"
            data-testid="nav-chat"
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-xs">Chat</span>
          </button>
          
          <button
            onClick={() => navigate('/search')}
            className={`flex flex-col items-center gap-1 py-2 px-4 ${
              isPremium ? 'text-gray-400 hover:text-white' : 'text-gray-600'
            }`}
            data-testid="nav-search"
          >
            <Search className="w-5 h-5" />
            <span className="text-xs">Search</span>
            {!isPremium && <Crown className="w-3 h-3 text-yellow-500 absolute -top-1 -right-1" />}
          </button>
          
          <button
            className="flex flex-col items-center gap-1 py-2 px-4 text-gray-400 hover:text-white"
            onClick={() => {
              // Show history
              const historySection = document.getElementById('history-section');
              if (historySection) historySection.scrollIntoView();
            }}
            data-testid="nav-history"
          >
            <History className="w-5 h-5" />
            <span className="text-xs">History</span>
          </button>
          
          <button
            onClick={handleLogout}
            className="flex flex-col items-center gap-1 py-2 px-4 text-gray-400 hover:text-white"
            data-testid="nav-profile"
          >
            <User className="w-5 h-5" />
            <span className="text-xs">Profile</span>
          </button>
        </div>
      </nav>

      {/* Send Preview Modal */}
      {showPreview && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end justify-center"
          onClick={() => setShowPreview(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg glass-heavy rounded-t-3xl p-6 animate-slide-up"
            data-testid="send-preview-modal"
          >
            <div className="w-12 h-1 bg-gray-600 rounded-full mx-auto mb-6"></div>
            
            <h2 className="font-outfit font-semibold text-lg text-white mb-4">Send to WeChat</h2>

            <div className="space-y-4">
              <div className="glass-light rounded-xl p-4">
                <p className="text-gray-400 text-xs mb-1">To: {targetUsername}</p>
                <p className="text-gray-200 text-sm">{getSelectedContent()}</p>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => setShowPreview(false)}
                  variant="outline"
                  className="flex-1 bg-white/5 border-white/10 text-white"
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
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Send
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Modal */}
      {showUpgradeModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowUpgradeModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm glass-heavy rounded-3xl p-6 text-center"
            data-testid="upgrade-modal"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center mx-auto mb-4">
              <Crown className="w-8 h-8 text-white" />
            </div>
            
            <h2 className="font-outfit font-bold text-xl text-white mb-2">Upgrade to Premium</h2>
            <p className="text-gray-400 text-sm mb-4">Unlock all features</p>

            <div className="space-y-3 text-left mb-6">
              {[
                "Unlimited message generation",
                "Image upload & analysis",
                "Product search & supplier finder",
                "Company WeChat discovery"
              ].map((feature, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-400 flex-shrink-0" />
                  <span className="text-gray-300 text-sm">{feature}</span>
                </div>
              ))}
            </div>

            {/* Pricing Options */}
            <div className="space-y-3 mb-4">
              <Button
                onClick={() => handleUpgrade("monthly")}
                disabled={upgrading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white rounded-xl h-12"
                data-testid="upgrade-monthly-btn"
              >
                {upgrading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "$20/month"
                )}
              </Button>
              
              <Button
                onClick={() => handleUpgrade("yearly")}
                disabled={upgrading}
                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl h-12 relative"
                data-testid="upgrade-yearly-btn"
              >
                <span className="absolute -top-2 right-2 bg-green-500 text-xs px-2 py-0.5 rounded-full">
                  Save 25%
                </span>
                {upgrading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "$180/year"
                )}
              </Button>
            </div>

            <button
              onClick={() => setShowUpgradeModal(false)}
              className="text-gray-500 text-sm"
            >
              Maybe later
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

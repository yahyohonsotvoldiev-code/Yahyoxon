import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Search, ArrowLeft, Crown, Building2, MessageSquare, 
  Star, CheckCircle, Loader2, ChevronRight, MapPin
} from "lucide-react";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll-area";
import { toast } from "sonner";
import { API, useAuth } from "../App";

const ProductSearch = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categories, setCategories] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  const isPremium = user?.is_premium;

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (!isPremium) {
      setShowUpgradeModal(true);
    }
  }, [isPremium]);

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${API}/products/categories`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      toast.error("Please enter a search query");
      return;
    }

    if (!isPremium) {
      setShowUpgradeModal(true);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API}/products/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          query: searchQuery,
          category: selectedCategory
        })
      });

      if (response.status === 403) {
        setShowUpgradeModal(true);
        return;
      }

      if (response.ok) {
        const data = await response.json();
        setSearchResults(data.results);
        toast.success(`Found ${data.total} products`);
      }
    } catch (error) {
      toast.error("Search failed");
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async () => {
    setUpgrading(true);
    try {
      const response = await fetch(`${API}/subscription/upgrade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ payment_method: 'card' })
      });

      if (response.ok) {
        toast.success("Welcome to Premium!");
        setShowUpgradeModal(false);
        refreshUser();
      }
    } catch (error) {
      toast.error("Upgrade failed");
    } finally {
      setUpgrading(false);
    }
  };

  const startChatWithManufacturer = (wechatId, companyName) => {
    navigate('/dashboard', { 
      state: { 
        prefillUsername: wechatId,
        prefillIntent: `Introduce myself and ask about product pricing from ${companyName}`
      }
    });
  };

  const getCategoryIcon = (iconName) => {
    const icons = {
      cpu: "💻",
      shirt: "👕",
      home: "🏠",
      heart: "❤️",
      gamepad: "🎮",
      trophy: "🏆",
      car: "🚗",
      factory: "🏭"
    };
    return icons[iconName] || "📦";
  };

  return (
    <div className="min-h-screen bg-[#030712] flex flex-col">
      {/* Header */}
      <header className="px-4 py-3 glass-heavy border-b border-white/5 flex items-center gap-4 safe-area-top">
        <button
          onClick={() => navigate('/dashboard')}
          className="p-2 hover:bg-white/10 rounded-lg"
          data-testid="back-btn"
        >
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>
        <div className="flex-1">
          <h1 className="font-outfit font-semibold text-white">Product Search</h1>
          <p className="text-xs text-gray-500">Find suppliers & manufacturers</p>
        </div>
        {isPremium && (
          <span className="text-xs text-blue-400 flex items-center gap-1 bg-blue-500/20 px-2 py-1 rounded-full">
            <Crown className="w-3 h-3" /> Premium
          </span>
        )}
      </header>

      {/* Search Bar */}
      <div className="p-4 glass-heavy border-b border-white/5">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search products..."
              className="w-full bg-gray-800/50 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white placeholder-gray-500 text-sm outline-none focus:border-blue-500/50"
              data-testid="search-input"
            />
          </div>
          <Button
            onClick={handleSearch}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-6"
            data-testid="search-btn"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Search"}
          </Button>
        </div>

        {/* Categories */}
        <ScrollArea className="mt-4">
          <div className="flex gap-2 pb-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap text-sm transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                <span>{getCategoryIcon(cat.icon)}</span>
                {cat.name}
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Results */}
      <ScrollArea className="flex-1 p-4">
        {searchResults.length === 0 ? (
          <div className="text-center py-16">
            <Search className="w-16 h-16 text-gray-700 mx-auto mb-4" />
            <h2 className="font-outfit text-lg text-white mb-2">Search for Products</h2>
            <p className="text-gray-500 text-sm max-w-xs mx-auto">
              Find products and connect directly with verified Chinese manufacturers via WeChat
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {searchResults.map((product) => (
              <div
                key={product.product_id}
                className="glass-heavy rounded-2xl p-4 space-y-4"
                data-testid={`product-${product.product_id}`}
              >
                {/* Product Header */}
                <div className="flex gap-4">
                  {product.image_url && (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-20 h-20 rounded-xl object-cover"
                    />
                  )}
                  <div className="flex-1">
                    <h3 className="font-medium text-white">{product.name}</h3>
                    <p className="text-gray-500 text-sm mt-1">{product.description}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                      <span>MOQ: {product.min_order} units</span>
                      <span>{product.price_range}</span>
                    </div>
                  </div>
                </div>

                {/* Manufacturers */}
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Manufacturers</p>
                  {product.manufacturers.map((mfr, i) => (
                    <div
                      key={i}
                      className="glass-light rounded-xl p-3 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-white text-sm font-medium">{mfr.company_name}</p>
                            {mfr.verified && (
                              <CheckCircle className="w-4 h-4 text-green-400" />
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <MapPin className="w-3 h-3" />
                            {mfr.location}
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 text-yellow-500" />
                              {mfr.rating}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button
                        onClick={() => startChatWithManufacturer(mfr.wechat_id, mfr.company_name)}
                        size="sm"
                        className="bg-[#07C160] hover:bg-[#06AD56] text-white rounded-lg h-9"
                        data-testid={`chat-${mfr.wechat_id}`}
                      >
                        <MessageSquare className="w-4 h-4 mr-1" />
                        Chat
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Bottom Nav */}
      <nav className="glass-heavy border-t border-white/5 px-6 py-2 safe-area-bottom">
        <div className="max-w-md mx-auto flex items-center justify-around">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex flex-col items-center gap-1 py-2 px-4 text-gray-400"
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-xs">Chat</span>
          </button>
          <button className="flex flex-col items-center gap-1 py-2 px-4 text-blue-400">
            <Search className="w-5 h-5" />
            <span className="text-xs">Search</span>
          </button>
        </div>
      </nav>

      {/* Upgrade Modal for non-premium users */}
      {showUpgradeModal && !isPremium && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm glass-heavy rounded-3xl p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center mx-auto mb-4">
              <Crown className="w-8 h-8 text-white" />
            </div>
            
            <h2 className="font-outfit font-bold text-xl text-white mb-2">Premium Feature</h2>
            <p className="text-gray-400 text-sm mb-6">
              Product search requires Premium. Upgrade for $20/month to access.
            </p>

            <div className="space-y-3 text-left mb-6">
              {[
                "Search millions of products",
                "Find verified manufacturers",
                "Direct WeChat contact",
                "Unlimited messages"
              ].map((feature, i) => (
                <div key={i} className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-400" />
                  <span className="text-gray-300 text-sm">{feature}</span>
                </div>
              ))}
            </div>

            <Button
              onClick={handleUpgrade}
              disabled={upgrading}
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl h-12"
              data-testid="upgrade-btn"
            >
              {upgrading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Upgrade for $20/month"}
            </Button>

            <button
              onClick={() => {
                setShowUpgradeModal(false);
                navigate('/dashboard');
              }}
              className="mt-4 text-gray-500 text-sm"
            >
              Go back
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductSearch;

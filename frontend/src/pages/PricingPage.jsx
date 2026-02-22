import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Crown, Check, ArrowLeft, MessageSquare, Search, Image, Zap, Loader2 } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { API, useAuth } from "../App";

const PricingPage = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [upgrading, setUpgrading] = useState(false);

  const handleUpgrade = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }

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
        refreshUser();
        navigate('/dashboard');
      }
    } catch (error) {
      toast.error("Upgrade failed");
    } finally {
      setUpgrading(false);
    }
  };

  const plans = [
    {
      name: "Free",
      price: "$0",
      period: "forever",
      features: [
        { text: "5 messages per month", included: true },
        { text: "Natural & Professional versions", included: true },
        { text: "Basic chat history", included: true },
        { text: "Image upload", included: false },
        { text: "Product search", included: false },
        { text: "Supplier discovery", included: false }
      ],
      cta: "Current Plan",
      disabled: true,
      highlight: false
    },
    {
      name: "Premium",
      price: "$20",
      period: "/month",
      features: [
        { text: "Unlimited messages", included: true },
        { text: "Natural & Professional versions", included: true },
        { text: "Full chat history", included: true },
        { text: "Image upload & analysis", included: true },
        { text: "Product search", included: true },
        { text: "Supplier WeChat discovery", included: true }
      ],
      cta: user?.is_premium ? "Current Plan" : "Upgrade Now",
      disabled: user?.is_premium,
      highlight: true
    }
  ];

  return (
    <div className="min-h-screen bg-[#030712] overflow-hidden">
      {/* Background */}
      <div className="fixed inset-0 gradient-mesh pointer-events-none"></div>

      {/* Header */}
      <header className="px-6 py-4 flex items-center justify-between relative z-10">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-400 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <MessageSquare className="w-4 h-4 text-white" />
          </div>
          <span className="font-outfit font-semibold text-white">MessageCraft</span>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-6 py-12 relative z-10">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm mb-6">
            <Crown className="w-4 h-4" />
            Simple Pricing
          </div>
          <h1 className="font-outfit font-bold text-3xl md:text-4xl text-white mb-4">
            Choose Your Plan
          </h1>
          <p className="text-gray-400 max-w-md mx-auto">
            Start free, upgrade when you need more power for your business communications.
          </p>
        </div>

        {/* Plans */}
        <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {plans.map((plan, i) => (
            <div
              key={i}
              className={`rounded-2xl p-6 relative ${
                plan.highlight
                  ? 'glass-heavy border-2 border-blue-500/50'
                  : 'glass-light border border-white/10'
              }`}
            >
              {plan.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-blue-600 rounded-full text-xs text-white font-medium">
                  Most Popular
                </div>
              )}

              <h3 className="font-outfit font-semibold text-xl text-white mb-2">{plan.name}</h3>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="font-outfit font-bold text-4xl text-white">{plan.price}</span>
                <span className="text-gray-500">{plan.period}</span>
              </div>

              <div className="space-y-3 mb-6">
                {plan.features.map((feature, j) => (
                  <div key={j} className="flex items-center gap-3">
                    {feature.included ? (
                      <Check className="w-5 h-5 text-green-400 flex-shrink-0" />
                    ) : (
                      <div className="w-5 h-5 rounded-full border border-gray-600 flex-shrink-0" />
                    )}
                    <span className={feature.included ? 'text-gray-300' : 'text-gray-600'}>
                      {feature.text}
                    </span>
                  </div>
                ))}
              </div>

              <Button
                onClick={plan.highlight && !plan.disabled ? handleUpgrade : undefined}
                disabled={plan.disabled || upgrading}
                className={`w-full h-12 rounded-xl font-medium ${
                  plan.highlight && !plan.disabled
                    ? 'bg-blue-600 hover:bg-blue-500 text-white'
                    : 'bg-white/5 text-gray-400 cursor-not-allowed'
                }`}
                data-testid={`plan-${plan.name.toLowerCase()}-btn`}
              >
                {upgrading && plan.highlight ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  plan.cta
                )}
              </Button>
            </div>
          ))}
        </div>

        {/* Features */}
        <div className="mt-16">
          <h2 className="font-outfit font-semibold text-xl text-white text-center mb-8">
            Premium Features
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: MessageSquare,
                title: "Unlimited Messages",
                desc: "Generate as many message versions as you need"
              },
              {
                icon: Image,
                title: "Image Analysis",
                desc: "Upload product images for context-aware messages"
              },
              {
                icon: Search,
                title: "Supplier Search",
                desc: "Find manufacturers and their WeChat contacts"
              }
            ].map((feature, i) => (
              <div key={i} className="glass-light rounded-xl p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center mx-auto mb-4">
                  <feature.icon className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="font-medium text-white mb-2">{feature.title}</h3>
                <p className="text-gray-500 text-sm">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default PricingPage;

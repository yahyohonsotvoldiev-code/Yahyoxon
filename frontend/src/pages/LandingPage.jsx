import React from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { MessageSquare, Zap, Globe, Shield, CheckCircle, Send, ArrowRight, Play } from "lucide-react";
import { Button } from "../components/ui/button";

const LandingPage = () => {
  const navigate = useNavigate();

  const fadeUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: "easeOut" }
  };

  const staggerContainer = {
    animate: {
      transition: { staggerChildren: 0.1 }
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] overflow-hidden">
      {/* Noise Overlay */}
      <div className="fixed inset-0 noise-overlay z-50"></div>
      
      {/* Background Gradient */}
      <div className="fixed inset-0 gradient-mesh pointer-events-none"></div>

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-40 glass-heavy">
        <div className="max-w-7xl mx-auto px-6 md:px-8 py-4 flex items-center justify-between">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <span className="font-outfit font-bold text-xl text-white">MessageCraft</span>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-4"
          >
            <Button 
              variant="ghost" 
              className="text-gray-400 hover:text-white hidden md:inline-flex"
              onClick={() => navigate('/auth')}
              data-testid="nav-login-btn"
            >
              Log In
            </Button>
            <Button 
              className="bg-blue-600 hover:bg-blue-500 text-white rounded-full px-6 btn-glow"
              onClick={() => navigate('/auth')}
              data-testid="nav-get-started-btn"
            >
              Get Started
            </Button>
          </motion.div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="min-h-screen flex flex-col justify-center pt-20 gradient-hero relative">
        <div className="max-w-7xl mx-auto px-6 md:px-8 py-24 md:py-32">
          <motion.div 
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="max-w-4xl"
          >
            <motion.div variants={fadeUp} className="mb-6">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium">
                <Zap className="w-4 h-4" />
                AI-Powered Business Communication
              </span>
            </motion.div>
            
            <motion.h1 
              variants={fadeUp}
              className="font-outfit font-bold text-4xl sm:text-5xl lg:text-7xl text-white leading-tight mb-6"
            >
              Negotiate Smarter.
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-blue-600">
                Close Faster.
              </span>
            </motion.h1>
            
            <motion.p 
              variants={fadeUp}
              className="text-gray-400 text-lg md:text-xl max-w-2xl mb-10 leading-relaxed"
            >
              Transform your WeChat business communications with AI. Generate professional, 
              culturally-aware messages that close deals and build relationships.
            </motion.p>
            
            <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-4">
              <Button 
                size="lg"
                className="bg-blue-600 hover:bg-blue-500 text-white rounded-full px-8 py-6 text-lg btn-glow"
                onClick={() => navigate('/auth')}
                data-testid="hero-start-btn"
              >
                Start Free Trial
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
              <Button 
                size="lg"
                variant="outline"
                className="bg-white/5 hover:bg-white/10 text-white border-white/10 rounded-full px-8 py-6 text-lg"
                data-testid="hero-demo-btn"
              >
                <Play className="w-5 h-5 mr-2" />
                Watch Demo
              </Button>
            </motion.div>
          </motion.div>
        </div>

        {/* Hero Visual */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="max-w-7xl mx-auto px-6 md:px-8 pb-24"
        >
          <div className="glass-heavy rounded-2xl p-6 md:p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
              </div>
              <span className="text-gray-500 text-sm font-mono">messagecraft.app</span>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="glass-light rounded-xl p-5">
                <p className="text-gray-500 text-xs uppercase tracking-wider mb-3">Your Intent</p>
                <p className="text-gray-300 text-sm">Ask for 10% discount on 500 unit order</p>
              </div>
              <div className="glass-light rounded-xl p-5 border-blue-500/30">
                <p className="text-blue-400 text-xs uppercase tracking-wider mb-3">Natural Version</p>
                <p className="text-gray-300 text-sm">"Hi Zhang, great catching up! For the 500-unit order, any chance we could work out a small discount?"</p>
              </div>
              <div className="glass-light rounded-xl p-5">
                <p className="text-gray-500 text-xs uppercase tracking-wider mb-3">Professional Version</p>
                <p className="text-gray-300 text-sm">"Dear Mr. Zhang, regarding our 500-unit procurement, we kindly request your consideration of preferential pricing..."</p>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Problem Section */}
      <section className="py-24 md:py-32 relative">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <motion.div 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="grid md:grid-cols-2 gap-12 md:gap-20 items-center"
          >
            <div>
              <span className="text-blue-400 text-sm font-medium uppercase tracking-wider mb-4 block">The Challenge</span>
              <h2 className="font-outfit font-bold text-3xl md:text-4xl text-white mb-6">
                Language Barriers Kill Deals
              </h2>
              <div className="space-y-4 text-gray-400">
                <p>International sourcing means navigating cultural nuances, tone expectations, and business etiquette across languages.</p>
                <p>One wrong word can cost you the deal. One perfect message can close it.</p>
              </div>
              <div className="mt-8 space-y-4">
                {[
                  "Misunderstood tone loses supplier relationships",
                  "Generic translations lack cultural context",
                  "Time wasted crafting each message manually"
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-red-400 text-xs">×</span>
                    </div>
                    <span className="text-gray-400">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="glass-heavy rounded-2xl p-8">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center">
                    <Globe className="w-6 h-6 text-red-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">78% of deals</p>
                    <p className="text-gray-500 text-sm">fail due to communication issues</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                    <MessageSquare className="w-6 h-6 text-yellow-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">3+ hours daily</p>
                    <p className="text-gray-500 text-sm">spent crafting business messages</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                    <Zap className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">40% faster</p>
                    <p className="text-gray-500 text-sm">deal closure with AI assistance</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-24 md:py-32 relative">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="text-blue-400 text-sm font-medium uppercase tracking-wider mb-4 block">How It Works</span>
            <h2 className="font-outfit font-bold text-3xl md:text-4xl text-white">
              Three Steps to Perfect Messages
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Enter Your Intent",
                description: "Tell us what you want to communicate. We understand context, goals, and business relationships.",
                icon: MessageSquare,
                image: "https://images.unsplash.com/photo-1622476512221-5fe08e42f898?crop=entropy&cs=srgb&fm=jpg&q=85&w=400"
              },
              {
                step: "02",
                title: "AI Crafts Options",
                description: "Our AI generates natural and professional versions, optimized for WeChat's unique communication style.",
                icon: Zap,
                image: "https://images.unsplash.com/photo-1618849821300-5f216d5e4937?crop=entropy&cs=srgb&fm=jpg&q=85&w=400"
              },
              {
                step: "03",
                title: "Send with Confidence",
                description: "Choose your preferred version, preview it, and send directly to WeChat. Track your message history.",
                icon: Send,
                image: null
              }
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="group relative glass-heavy rounded-2xl p-8 hover:border-blue-500/30 transition-all duration-300"
              >
                <div className="absolute top-8 right-8 text-6xl font-outfit font-bold text-white/5">
                  {item.step}
                </div>
                <div className="w-14 h-14 rounded-xl bg-blue-500/20 flex items-center justify-center mb-6">
                  <item.icon className="w-7 h-7 text-blue-400" />
                </div>
                <h3 className="font-outfit font-semibold text-xl text-white mb-3">{item.title}</h3>
                <p className="text-gray-400 leading-relaxed">{item.description}</p>
                {item.image && (
                  <div className="mt-6 rounded-lg overflow-hidden opacity-60 group-hover:opacity-80 transition-opacity">
                    <img src={item.image} alt={item.title} className="w-full h-32 object-cover" />
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 md:py-32 relative">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="text-blue-400 text-sm font-medium uppercase tracking-wider mb-4 block">Features</span>
            <h2 className="font-outfit font-bold text-3xl md:text-4xl text-white">
              Built for Business Success
            </h2>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Globe, title: "Multilingual AI", desc: "Fluent in English, Chinese, and business etiquette" },
              { icon: Zap, title: "Instant Generation", desc: "Get two message versions in seconds" },
              { icon: Shield, title: "Tone Control", desc: "From casual to formal, always appropriate" },
              { icon: CheckCircle, title: "WeChat Optimized", desc: "Formatted perfectly for the platform" }
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="glass-light rounded-xl p-6 hover:-translate-y-1 transition-transform duration-300"
              >
                <feature.icon className="w-8 h-8 text-blue-400 mb-4" />
                <h3 className="font-outfit font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-gray-500 text-sm">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 md:py-32 relative">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="glass-heavy rounded-3xl p-12 md:p-20 text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-transparent to-blue-600/10"></div>
            <div className="relative z-10">
              <h2 className="font-outfit font-bold text-3xl md:text-5xl text-white mb-6">
                Ready to Close More Deals?
              </h2>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto mb-10">
                Join thousands of business professionals who trust MessageCraft 
                for their international communications.
              </p>
              <Button 
                size="lg"
                className="bg-blue-600 hover:bg-blue-500 text-white rounded-full px-10 py-6 text-lg btn-glow animate-pulse-glow"
                onClick={() => navigate('/auth')}
                data-testid="cta-start-btn"
              >
                Start Free Today
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/5">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                <MessageSquare className="w-4 h-4 text-white" />
              </div>
              <span className="font-outfit font-semibold text-white">MessageCraft</span>
            </div>
            <p className="text-gray-500 text-sm">
              © 2026 MessageCraft. AI-powered business communication.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;

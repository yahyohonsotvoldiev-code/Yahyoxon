import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare, ArrowLeft } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { API, useAuth } from "../App";

const AuthPage = () => {
  const navigate = useNavigate();
  const { login, user } = useAuth();
  const [loading, setLoading] = useState(null);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleGoogleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleMockLogin = async (provider) => {
    setLoading(provider);
    try {
      const response = await fetch(`${API}/auth/mock-login?provider=${provider}`, {
        method: 'POST',
        credentials: 'include'
      });
      
      if (response.ok) {
        const userData = await response.json();
        login(userData);
        toast.success(`Logged in as ${provider} user (demo mode)`);
        // Small delay to ensure state updates
        setTimeout(() => {
          navigate('/dashboard', { replace: true });
        }, 100);
      } else {
        toast.error("Login failed");
      }
    } catch (error) {
      console.error("Mock login error:", error);
      toast.error("Login error");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] flex items-center justify-center p-6 relative overflow-hidden">
      {/* Noise Overlay */}
      <div className="fixed inset-0 noise-overlay z-50 pointer-events-none"></div>
      
      {/* Background Gradient */}
      <div className="fixed inset-0 gradient-mesh pointer-events-none"></div>

      {/* Back Button */}
      <button
        onClick={() => navigate('/')}
        className="absolute top-6 left-6 flex items-center gap-2 text-gray-400 hover:text-white transition-colors animate-fade-in"
        data-testid="back-btn"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Back</span>
      </button>

      <div className="w-full max-w-md animate-slide-up">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-10">
          <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center">
            <MessageSquare className="w-6 h-6 text-white" />
          </div>
          <span className="font-outfit font-bold text-2xl text-white">MessageCraft</span>
        </div>

        {/* Auth Card */}
        <div className="glass-heavy rounded-2xl p-8">
          <div className="text-center mb-8">
            <h1 className="font-outfit font-bold text-2xl text-white mb-2">Welcome</h1>
            <p className="text-gray-400">Sign in to access your account</p>
          </div>

          <div className="space-y-4">
            {/* Google Login - Real */}
            <Button
              onClick={handleGoogleLogin}
              className="w-full h-12 bg-white hover:bg-gray-100 text-gray-900 font-medium rounded-xl flex items-center justify-center gap-3 transition-all"
              data-testid="google-login-btn"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-[#111827] px-3 text-gray-500">or demo login</span>
              </div>
            </div>

            {/* WeChat Login - Mock */}
            <Button
              onClick={() => handleMockLogin('wechat')}
              disabled={loading === 'wechat'}
              className="w-full h-12 bg-[#07C160] hover:bg-[#06AD56] text-white font-medium rounded-xl flex items-center justify-center gap-3 transition-all"
              data-testid="wechat-login-btn"
            >
              {loading === 'wechat' ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 01.213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 00.167-.054l1.903-1.114a.864.864 0 01.717-.098 10.16 10.16 0 002.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 01-1.162 1.178A1.17 1.17 0 014.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 01-1.162 1.178 1.17 1.17 0 01-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 01.598.082l1.584.926a.272.272 0 00.14.045c.134 0 .24-.11.24-.245 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 01-.023-.156.49.49 0 01.201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-3.028-6.072-7.062-6.122zm-1.387 2.892c.535 0 .969.44.969.982a.976.976 0 01-.969.983.976.976 0 01-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 01-.969.983.976.976 0 01-.969-.983c0-.542.434-.982.97-.982z"/>
                  </svg>
                  Continue with WeChat (Demo)
                </>
              )}
            </Button>

            {/* iCloud Login - Mock */}
            <Button
              onClick={() => handleMockLogin('icloud')}
              disabled={loading === 'icloud'}
              className="w-full h-12 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-xl flex items-center justify-center gap-3 transition-all border border-white/10"
              data-testid="icloud-login-btn"
            >
              {loading === 'icloud' ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.92 10.64c-.09-3.54-2.98-6.4-6.55-6.4-2.64 0-4.91 1.56-5.98 3.8A5.42 5.42 0 0 0 1 13.5c0 3 2.43 5.44 5.43 5.5h11.64c2.7-.06 4.87-2.28 4.87-5 0-2.5-1.84-4.58-4.22-4.96zM17.87 17H6.52A3.52 3.52 0 0 1 3 13.5c0-1.67 1.18-3.1 2.78-3.45l.68-.15.26-.64c.76-1.88 2.6-3.1 4.65-3.1 2.76 0 5.02 2.18 5.13 4.9l.04.84.84.13c1.54.24 2.7 1.56 2.7 3.15 0 1.76-1.4 3.2-3.21 3.22z"/>
                  </svg>
                  Continue with iCloud (Demo)
                </>
              )}
            </Button>
          </div>

          <p className="text-gray-500 text-xs text-center mt-6">
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </p>
        </div>

        <p className="text-gray-500 text-sm text-center mt-6">
          WeChat and iCloud logins are simulated for demo purposes.
        </p>
      </div>
    </div>
  );
};

export default AuthPage;

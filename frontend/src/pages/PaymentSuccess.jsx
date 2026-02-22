import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle, Loader2, XCircle, Crown } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { API, useAuth } from "../App";

const PaymentSuccess = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState("loading"); // loading, success, error
  const [pollAttempts, setPollAttempts] = useState(0);

  const sessionId = searchParams.get("session_id");

  useEffect(() => {
    if (sessionId) {
      pollPaymentStatus();
    } else {
      setStatus("error");
    }
  }, [sessionId]);

  const pollPaymentStatus = async () => {
    const maxAttempts = 10;
    const pollInterval = 2000;

    if (pollAttempts >= maxAttempts) {
      setStatus("error");
      return;
    }

    try {
      const response = await fetch(`${API}/payments/status/${sessionId}`, {
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error("Failed to check payment status");
      }

      const data = await response.json();

      if (data.payment_status === "paid") {
        setStatus("success");
        await refreshUser();
        toast.success("Welcome to Premium!");
        return;
      } else if (data.status === "expired") {
        setStatus("error");
        return;
      }

      // Continue polling
      setPollAttempts(prev => prev + 1);
      setTimeout(pollPaymentStatus, pollInterval);
    } catch (error) {
      console.error("Payment status error:", error);
      setPollAttempts(prev => prev + 1);
      setTimeout(pollPaymentStatus, pollInterval);
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] flex items-center justify-center p-6">
      <div className="w-full max-w-sm text-center">
        {status === "loading" && (
          <div className="animate-fade-in">
            <Loader2 className="w-16 h-16 text-blue-500 animate-spin mx-auto mb-6" />
            <h1 className="font-outfit font-bold text-xl text-white mb-2">Processing Payment</h1>
            <p className="text-gray-400">Please wait while we confirm your payment...</p>
          </div>
        )}

        {status === "success" && (
          <div className="animate-fade-in">
            <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
            <h1 className="font-outfit font-bold text-2xl text-white mb-2">Payment Successful!</h1>
            <p className="text-gray-400 mb-6">Welcome to MessageCraft Premium</p>
            
            <div className="glass-heavy rounded-2xl p-6 mb-6">
              <Crown className="w-8 h-8 text-yellow-500 mx-auto mb-3" />
              <h2 className="text-white font-medium mb-2">Premium Features Unlocked</h2>
              <ul className="text-gray-400 text-sm space-y-2 text-left">
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Unlimited messages
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Image upload & analysis
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Product search
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Supplier WeChat discovery
                </li>
              </ul>
            </div>

            <Button
              onClick={() => navigate('/dashboard')}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white rounded-xl h-12"
              data-testid="continue-btn"
            >
              Start Using Premium
            </Button>
          </div>
        )}

        {status === "error" && (
          <div className="animate-fade-in">
            <div className="w-20 h-20 rounded-full bg-red-500/20 flex items-center justify-center mx-auto mb-6">
              <XCircle className="w-10 h-10 text-red-500" />
            </div>
            <h1 className="font-outfit font-bold text-xl text-white mb-2">Payment Issue</h1>
            <p className="text-gray-400 mb-6">
              We couldn't confirm your payment. If you were charged, please contact support.
            </p>
            <div className="space-y-3">
              <Button
                onClick={() => navigate('/dashboard')}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white rounded-xl h-12"
              >
                Go to Dashboard
              </Button>
              <Button
                onClick={() => window.location.reload()}
                variant="outline"
                className="w-full bg-white/5 border-white/10 text-white rounded-xl h-12"
              >
                Try Again
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentSuccess;

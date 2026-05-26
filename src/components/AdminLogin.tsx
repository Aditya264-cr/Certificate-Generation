import React, { useState } from 'react';
import { Lock, Mail, ShieldAlert, KeyRound, ArrowRight } from 'lucide-react';

interface AdminLoginProps {
  onLoginSuccess: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    // Give a brief elegant loading delay (latency simulation)
    setTimeout(() => {
      const emailLower = email.trim().toLowerCase();
      const codeTrimmed = passcode.trim();

      if (!emailLower || !codeTrimmed) {
        setError('Please enter both your registered mail ID and passcode.');
        setLoading(false);
        return;
      }

      if (emailLower === 'aditya.teamgemini@gmail.com' && codeTrimmed === '252627@gemini') {
        sessionStorage.setItem('admin_session', 'true');
        onLoginSuccess();
      } else {
        setError('Unauthorized administrator credentials. Check your mail ID and passcode alignment.');
        setLoading(false);
      }
    }, 600);
  };

  return (
    <div id="admin-login-wrapper" className="max-w-md mx-auto my-8 animate-fadeIn">
      <div className="bg-white border border-[#E5E5E1] p-8 rounded-none shadow-sm relative overflow-hidden">
        {/* Subtle decorative accent block */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#1A1A1A]"></div>
        
        <div className="text-center space-y-3 mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-none bg-[#F5F5F3] border border-[#E5E5E1] text-[#1A1A1A] mb-2">
            <Lock className="w-5 h-5 stroke-[1.8]" />
          </div>
          <h2 className="text-xl font-serif italic text-[#1A1A1A] font-bold">
            Administrator Gateway
          </h2>
          <p className="text-xs text-[#1A1A1A]/60 font-sans tracking-wide max-w-xs mx-auto">
            Provide audited credentials below to sign in to the event registration ledger console.
          </p>
        </div>

        {error && (
          <div id="error-banner" className="bg-rose-50 border border-rose-200 p-4 mb-6 rounded-none flex gap-3 animate-fadeIn">
            <ShieldAlert className="w-5 h-5 text-rose-600 flex-shrink-0" />
            <div className="text-left text-xs text-rose-950">
              <span className="font-bold uppercase tracking-wider text-[9px] text-[#1A1A1A] block mb-1">Authenticity Failure</span>
              <p className="font-serif italic text-rose-800 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email input field */}
          <div>
            <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-2">
              Registered Mail ID
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#1A1A1A]/40">
                <Mail className="w-4 h-4 stroke-[1.5]" />
              </div>
              <input
                id="admin-email-input"
                type="email"
                required
                placeholder="operator@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs font-sans pl-10 pr-4 py-2.5 bg-white border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] text-[#1A1A1A] placeholder-neutral-400 transition-all shadow-inner"
              />
            </div>
          </div>

          {/* Passcode / password input field */}
          <div>
            <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-2">
              Audited Passcode
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#1A1A1A]/40">
                <KeyRound className="w-4 h-4 stroke-[1.5]" />
              </div>
              <input
                id="admin-passcode-input"
                type="password"
                required
                placeholder="••••••••••••••"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="w-full text-xs font-sans pl-10 pr-4 py-2.5 bg-white border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] text-[#1A1A1A] placeholder-neutral-400 transition-all shadow-inner"
              />
            </div>
          </div>

          <button
            id="admin-login-submit"
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-[#1A1A1A] hover:bg-neutral-800 disabled:bg-neutral-400 text-white text-[10px] uppercase tracking-widest font-extrabold flex items-center justify-center gap-2 rounded-none transition-all duration-200 cursor-pointer shadow-sm mt-3"
          >
            {loading ? (
              <span className="flex items-center gap-2 text-white/80 font-serif italic text-xs lowercase">
                Authenticating ledger permissions...
              </span>
            ) : (
              <>
                <span>Access Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-5 border-t border-[#F0F0EC] text-center">
          <p className="text-[10px] text-[#1A1A1A]/40 font-mono uppercase tracking-wider">
            Ledger ID Node #0093-AA
          </p>
        </div>
      </div>
    </div>
  );
};

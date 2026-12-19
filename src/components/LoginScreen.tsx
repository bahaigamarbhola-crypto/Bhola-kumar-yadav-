import React, { useEffect, useRef, useState } from "react";
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from "firebase/auth";
import {
  ArrowLeft,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { auth } from "../lib/firebase";
import { HELPLINE_EMAIL, HELPLINE_PHONE, TRANSLATIONS } from "../i18n/translations";
import type { LanguageCode } from "../types";

interface LoginScreenProps {
  languageCode: LanguageCode;
  onChangeLanguage: () => void;
  onBrowseAsGuest: () => void;
  onAuthSuccess: (uid: string, phone: string, displayName: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  languageCode,
  onChangeLanguage,
  onBrowseAsGuest,
  onAuthSuccess,
}) => {
  const t = TRANSLATIONS[languageCode];

  const [phoneDigits, setPhoneDigits] = useState("");
  const [otpDigits, setOtpDigits] = useState("");
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingOtp, setLoadingOtp] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore cleanup error
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  // Auto-verify OTP when 6 digits are entered
  useEffect(() => {
    if (confirmationResult && otpDigits.length === 6 && !loadingOtp) {
      void handleVerifyOtp(otpDigits);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otpDigits, confirmationResult]);

  // WebOTP auto-read where browser supports it
  useEffect(() => {
    if (!confirmationResult) return;
    if ("OTPCredential" in window && navigator.credentials) {
      const ac = new AbortController();
      navigator.credentials
        .get({
          // @ts-expect-error WebOTP API typing
          otp: { transport: ["sms"] },
          signal: ac.signal,
        })
        .then((otp) => {
          // @ts-expect-error WebOTP API typing
          if (otp?.code) {
            // @ts-expect-error WebOTP API typing
            setOtpDigits(String(otp.code).replace(/\D/g, "").slice(0, 6));
          }
        })
        .catch(() => {
          // WebOTP optional
        });
      return () => ac.abort();
    }
  }, [confirmationResult]);

  const handleGoogleSignIn = async () => {
    setErrorMsg("");
    setLoadingGoogle(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(auth, provider);
      onAuthSuccess(
        result.user.uid,
        result.user.phoneNumber || "",
        result.user.displayName || ""
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google Sign-In failed.";
      setErrorMsg(
        msg.includes("popup-closed-by-user")
          ? "Google लॉगिन विंडो बंद कर दी गई। कृपया पुनः प्रयास करें।"
          : `Google लॉगिन त्रुटि: ${msg}`
      );
    } finally {
      setLoadingGoogle(false);
    }
  };

  const getOrCreateRecaptcha = (): RecaptchaVerifier => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore
      }
      recaptchaRef.current = null;
    }
    if (!recaptchaContainerRef.current) {
      throw new Error("reCAPTCHA container missing");
    }
    const verifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
      size: "invisible",
    });
    recaptchaRef.current = verifier;
    return verifier;
  };

  const handleSendOtp = async () => {
    setErrorMsg("");
    const cleaned = phoneDigits.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(cleaned)) {
      setErrorMsg("कृपया सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।");
      return;
    }
    setLoadingOtp(true);
    try {
      const verifier = getOrCreateRecaptcha();
      const result = await signInWithPhoneNumber(auth, `+91${cleaned}`, verifier);
      setConfirmationResult(result);
      setOtpDigits("");
      setCountdown(60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "OTP error";
      setErrorMsg(
        `OTP भेजने में समस्या आई (${msg})। आप ऊपर दिए Google से लॉगिन का भी उपयोग कर सकते हैं।`
      );
    } finally {
      setLoadingOtp(false);
    }
  };

  const handleVerifyOtp = async (codeOverride?: string) => {
    if (!confirmationResult) return;
    const code = (codeOverride ?? otpDigits).replace(/\D/g, "");
    if (code.length !== 6) {
      setErrorMsg("कृपया 6 अंकों का OTP दर्ज करें।");
      return;
    }
    setErrorMsg("");
    setLoadingOtp(true);
    try {
      const cred = await confirmationResult.confirm(code);
      onAuthSuccess(
        cred.user.uid,
        cred.user.phoneNumber || `+91${phoneDigits}`,
        cred.user.displayName || ""
      );
    } catch {
      setErrorMsg("गलत OTP या समय समाप्त हो गया। कृपया पुनः प्रयास करें।");
    } finally {
      setLoadingOtp(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F2] flex flex-col justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full mx-auto bg-white rounded-3xl border border-[#E5E2D7] shadow-sm overflow-hidden">
        {/* Top Green Header */}
        <div className="bg-gradient-to-r from-[#1B5E20] to-[#00695C] text-white px-5 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/src/assets/images/kisan_brand_logo_1797660063704.jpg"
              alt="Smart Kisan Bazaar"
              className="w-11 h-11 rounded-xl object-cover bg-white p-0.5 shrink-0 shadow-xs"
            />
            <div className="min-w-0">
              <h1 className="text-lg font-bold leading-tight truncate">{t.appName}</h1>
              <p className="text-xs text-white/85 truncate">{t.loginTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onChangeLanguage}
            className="text-xs font-semibold px-3 py-2 min-h-[38px] rounded-xl bg-white/15 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.changeLanguageBtn}
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-2.5 bg-[#E8F5E9] border border-[#A5D6A7] rounded-xl p-3.5 text-xs sm:text-sm text-[#1B5E20]">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
            <p>{t.loginSubtitle}</p>
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}

          {/* Option 1: Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loadingGoogle || loadingOtp}
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            {loadingGoogle ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#1B5E20]" />
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>{t.googleLoginBtn}</span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink-0 mx-3 text-xs font-medium text-slate-500">{t.orText}</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {/* Option 2: 10-Digit Mobile + 6-Digit SMS OTP */}
          {!confirmationResult ? (
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-800">{t.phoneLabel}</label>
              <div className="flex items-center rounded-xl border border-slate-300 focus-within:border-[#1B5E20] focus-within:ring-2 focus-within:ring-[#1B5E20]/20 overflow-hidden bg-white">
                <span className="px-3.5 py-3 bg-slate-50 border-r border-slate-200 text-sm font-semibold text-slate-700 tabular-nums">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phoneDigits}
                  onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder={t.phonePlaceholder}
                  className="flex-1 px-3.5 py-3 text-base outline-none tabular-nums"
                />
                <Smartphone className="w-4 h-4 text-slate-400 mr-3" />
              </div>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={loadingOtp || phoneDigits.length !== 10}
                className="w-full min-h-[48px] rounded-xl bg-[#2E7D32] hover:bg-[#1B5E20] disabled:bg-slate-300 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {loadingOtp && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t.sendOtpBtn}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>+91 {phoneDigits}</span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmationResult(null);
                    setOtpDigits("");
                    setCountdown(0);
                  }}
                  className="text-[#1B5E20] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {t.changeNumberBtn}
                </button>
              </div>
              <label className="block text-sm font-semibold text-slate-800">{t.otpLabel}</label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpDigits}
                onChange={(e) => setOtpDigits(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={t.otpPlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#1B5E20] focus:ring-2 focus:ring-[#1B5E20]/20 text-center text-xl tracking-[0.4em] font-bold tabular-nums outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleVerifyOtp()}
                  disabled={loadingOtp || otpDigits.length !== 6}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:bg-slate-300 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {loadingOtp && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{t.verifyOtpBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={countdown > 0 || loadingOtp}
                  className="px-4 min-h-[48px] rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer tabular-nums"
                >
                  {countdown > 0 ? `${t.resendOtpIn} ${countdown}s` : t.resendOtpBtn}
                </button>
              </div>
            </div>
          )}

          <div ref={recaptchaContainerRef} />

          <button
            type="button"
            onClick={onBrowseAsGuest}
            className="w-full py-2.5 text-sm font-medium text-[#1B5E20] hover:underline text-center cursor-pointer"
          >
            {t.browseGuestBtn}
          </button>

          {/* Helpline Section on Login */}
          <div className="pt-4 border-t border-[#E5E2D7] space-y-2.5">
            <div className="text-xs font-semibold text-[#566052]">{t.helplineTitle}</div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`tel:+91${HELPLINE_PHONE}`}
                className="min-h-[44px] rounded-xl bg-[#1565C0] hover:bg-[#0D47A1] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span className="tabular-nums">{HELPLINE_PHONE}</span>
              </a>
              <a
                href={`https://wa.me/91${HELPLINE_PHONE}?text=${encodeURIComponent(
                  "नमस्ते, मुझे स्मार्ट किसान बाज़ार में सहायता चाहिए।"
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] rounded-xl bg-[#128C7E] hover:bg-[#0E7065] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t.whatsappBtn}</span>
              </a>
            </div>
            <a
              href={`mailto:${HELPLINE_EMAIL}`}
              className="flex items-center justify-center gap-1.5 text-xs text-[#566052] hover:text-[#1B5E20] py-1"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{HELPLINE_EMAIL}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

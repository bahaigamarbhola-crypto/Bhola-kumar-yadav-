import React, { useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardList,
  HeartPulse,
  HelpCircle,
  Leaf,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  RefreshCw,
  Shield,
  Stethoscope,
  Trash2,
  Volume2,
} from "lucide-react";
import { saveDoctorLog } from "../lib/firestoreService";
import { TRANSLATIONS } from "../i18n/translations";
import type { DoctorLog, DoctorTargetType, LanguageCode } from "../types";
import { compressImageToDataUrl } from "../utils/fuzzySearch";

interface AiDoctorViewProps {
  languageCode: LanguageCode;
  userId: string | null;
  doctorLogs: DoctorLog[];
  onLogSaved: () => Promise<void>;
  onRequireLogin: () => void;
  onAskFollowUp?: (question: string, answer: string, contextNote: string) => void;
}

interface DiagnosisResult {
  diseaseName: string;
  cause: string;
  medicineAndDosage: string;
  preventionTip: string;
  urgency: "LOW" | "MEDIUM" | "HIGH";
}

function speakText(text: string, languageCode: LanguageCode) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang =
      languageCode === "en"
        ? "en-IN"
        : languageCode === "te"
        ? "te-IN"
        : languageCode === "mr"
        ? "mr-IN"
        : "hi-IN";
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech error
  }
}

function formatUrgency(urgency: string, languageCode: LanguageCode) {
  const u = urgency.toUpperCase();
  if (u === "HIGH") {
    return {
      label: languageCode === "en" ? "High Priority" : "गंभीर (तुरंत दिखाएं)",
      className: "text-[#C62828]",
      bgClass: "bg-[#FFEBEE]",
    };
  }
  if (u === "LOW") {
    return {
      label: languageCode === "en" ? "Low Priority" : "सामान्य",
      className: "text-[#1B5E20]",
      bgClass: "bg-[#E8F5E9]",
    };
  }
  return {
    label: languageCode === "en" ? "Moderate" : "मध्यम",
    className: "text-[#E65100]",
    bgClass: "bg-[#FFF3E0]",
  };
}

export const AiDoctorView: React.FC<AiDoctorViewProps> = ({
  languageCode,
  userId,
  doctorLogs,
  onLogSaved,
  onRequireLogin,
  onAskFollowUp,
}) => {
  const t = TRANSLATIONS[languageCode];

  const [targetType, setTargetType] = useState<DoctorTargetType>("CROP");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [symptomsText, setSymptomsText] = useState("");
  const [listeningVoice, setListeningVoice] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DiagnosisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handleVoiceSymptoms = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;

    // @ts-expect-error Browser SpeechRecognition constructor
    const recognition = new SpeechRec();
    recognition.lang =
      languageCode === "en"
        ? "en-IN"
        : languageCode === "te"
        ? "te-IN"
        : languageCode === "mr"
        ? "mr-IN"
        : "hi-IN";
    recognition.interimResults = false;
    setListeningVoice(true);
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || "";
      if (spoken) {
        setSymptomsText((prev) => (prev ? `${prev} ${spoken}` : spoken));
      }
      setListeningVoice(false);
    };
    recognition.onerror = () => setListeningVoice(false);
    recognition.onend = () => setListeningVoice(false);
    try {
      recognition.start();
    } catch {
      setListeningVoice(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    try {
      const compressed = await compressImageToDataUrl(file, 720, 0.72, 95 * 1024);
      setPhotoDataUrl(compressed);
    } catch {
      setErrorMsg(
        languageCode === "en"
          ? "Could not read photo. Please choose another image."
          : "फोटो पढ़ने में समस्या आई। कृपया दूसरी फोटो चुनें।"
      );
    } finally {
      e.target.value = "";
    }
  };

  const runDiagnosis = async () => {
    setErrorMsg("");
    if (!photoDataUrl && !symptomsText.trim()) {
      setErrorMsg(
        languageCode === "en"
          ? "Please upload a photo or describe symptoms."
          : "कृपया फसल/पशु की फोटो अपलोड करें या लक्षण लिखें।"
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/ai/doctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          languageCode,
          symptomsText: symptomsText.trim(),
          photoDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "AI Doctor failed.");
      }

      const diag: DiagnosisResult = {
        diseaseName: data.diseaseName || "",
        cause: data.cause || "",
        medicineAndDosage: data.medicineAndDosage || "",
        preventionTip: data.preventionTip || "",
        urgency: data.urgency === "HIGH" || data.urgency === "LOW" ? data.urgency : "MEDIUM",
      };
      setResult(diag);

      if (userId) {
        await saveDoctorLog(userId, {
          targetType,
          diseaseName: diag.diseaseName,
          cause: diag.cause,
          medicineAndDosage: diag.medicineAndDosage,
          preventionTip: diag.preventionTip,
          urgency: diag.urgency,
        });
        await onLogSaved();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : languageCode === "en"
          ? "AI diagnosis failed. Please retry."
          : "AI जांच में त्रुटि आई। कृपया पुनः प्रयास करें।"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runDiagnosis();
  };

  const renderUrgency = (urgency: string) => {
    const info = formatUrgency(urgency, languageCode);
    const Icon =
      urgency.toUpperCase() === "HIGH"
        ? AlertCircle
        : urgency.toUpperCase() === "LOW"
        ? CheckCircle2
        : HeartPulse;
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-bold ${info.className}`}>
        <Icon className="w-3.5 h-3.5" />
        <span>{info.label}</span>
      </span>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-4xl mx-auto">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1B5E20] to-[#00695C] text-white p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
            <Stethoscope className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
              {t.doctorTitle}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-0.5">{t.doctorSubtitle}</p>
          </div>
        </div>
      </div>

      {/* Mode Selection Cards */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setTargetType("CROP")}
          className={`p-3.5 sm:p-4 rounded-2xl border-2 flex flex-col items-center justify-center text-center gap-2 min-h-[96px] transition-colors cursor-pointer ${
            targetType === "CROP"
              ? "bg-[#D7F0D9] border-[#1B5E20] text-[#0A3810]"
              : "bg-white border-[#D5D1C5] text-[#566052] hover:bg-[#F0EDE4]"
          }`}
        >
          <Leaf
            className={`w-7 h-7 ${targetType === "CROP" ? "text-[#1B5E20]" : "text-[#566052]"}`}
          />
          <span className="text-xs sm:text-sm font-bold leading-snug">
            {languageCode === "en" ? "1. Crop / Plant Disease" : "1. फसल / पौधे की बीमारी"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTargetType("LIVESTOCK")}
          className={`p-3.5 sm:p-4 rounded-2xl border-2 flex flex-col items-center justify-center text-center gap-2 min-h-[96px] transition-colors cursor-pointer ${
            targetType === "LIVESTOCK"
              ? "bg-[#FFE4CC] border-[#E65100] text-[#4A1900]"
              : "bg-white border-[#D5D1C5] text-[#566052] hover:bg-[#F0EDE4]"
          }`}
        >
          <HeartPulse
            className={`w-7 h-7 ${targetType === "LIVESTOCK" ? "text-[#E65100]" : "text-[#566052]"}`}
          />
          <span className="text-xs sm:text-sm font-bold leading-snug">
            {languageCode === "en" ? "2. Livestock Disease" : "2. गाय / भैंस / बकरी रोग"}
          </span>
        </button>
      </div>

      {/* Upload & Symptoms Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-[#E5E2D7] p-4 sm:p-6 space-y-4"
      >
        <div>
          <label className="block text-xs sm:text-sm font-bold text-[#1B2118] mb-2">
            {t.uploadPhotoLabel}
          </label>
          {photoDataUrl ? (
            <div className="relative w-full max-w-sm aspect-[4/3] rounded-2xl overflow-hidden border border-[#D5D1C5]">
              <img
                src={photoDataUrl}
                alt="Uploaded specimen"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotoDataUrl("")}
                className="absolute top-2 right-2 w-10 h-10 rounded-full bg-black/70 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
                aria-label="Remove photo"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="min-h-[52px] px-4 rounded-xl bg-[#1B5E20] hover:bg-[#144618] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Camera className="w-5 h-5 shrink-0" />
                <span className="whitespace-nowrap">
                  {languageCode === "en" ? "Take Photo (Camera)" : "कैमरा से फोटो खींचें"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              <label className="min-h-[52px] px-4 rounded-xl border-2 border-[#1B5E20] bg-white hover:bg-[#D7F0D9]/40 text-[#1B5E20] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Leaf className="w-5 h-5 shrink-0" />
                <span className="whitespace-nowrap">
                  {languageCode === "en" ? "Pick from Gallery" : "गैलरी से फोटो चुनें"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            </div>
          )}
        </div>

        <div className="relative">
          <textarea
            rows={3}
            value={symptomsText}
            onChange={(e) => setSymptomsText(e.target.value)}
            placeholder={t.symptomsPlaceholder}
            className="w-full px-4 py-3 pr-14 rounded-xl border border-[#D5D1C5] focus:border-[#1B5E20] focus:ring-2 focus:ring-[#1B5E20]/15 bg-[#FAF8F2] text-sm text-[#1B2118] outline-none"
          />
          <button
            type="button"
            onClick={handleVoiceSymptoms}
            aria-label={languageCode === "en" ? "Speak symptoms" : "लक्षण बोलकर लिखें"}
            className={`absolute right-2.5 bottom-2.5 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              listeningVoice
                ? "bg-[#C62828] text-white"
                : "bg-[#E65100] hover:bg-[#CC4700] text-white"
            }`}
          >
            {listeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        </div>

        {!userId && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#566052] bg-[#F0EDE4] rounded-xl px-3.5 py-2.5">
            <span>
              {languageCode === "en"
                ? "Sign in to save your reports to the cloud."
                : "रिपोर्ट अपने खाते में सेव रखने के लिए लॉगिन करें।"}
            </span>
            <button
              type="button"
              onClick={onRequireLogin}
              className="text-[#1B5E20] font-bold shrink-0 cursor-pointer hover:underline whitespace-nowrap"
            >
              {t.loginTitle}
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[50px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{loading ? t.diagnosingBtn : t.diagnoseBtn}</span>
        </button>
      </form>

      {/* Error Card with Retry */}
      {errorMsg && (
        <div className="rounded-2xl bg-[#FFEBEE] border border-[#EF9A9A] p-4 space-y-2.5 text-[#C62828]">
          <p className="text-sm font-medium">{errorMsg}</p>
          {(photoDataUrl || symptomsText.trim()) && (
            <button
              type="button"
              onClick={() => void runDiagnosis()}
              className="min-h-[42px] px-4 rounded-xl bg-[#C62828] hover:bg-[#B71C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{languageCode === "en" ? "Retry" : "दोबारा जांचें"}</span>
            </button>
          )}
        </div>
      )}

      {/* Diagnosis Result */}
      {result && (
        <div className="bg-white rounded-2xl border border-[#E5E2D7] p-4 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F0EDE4]">
            <h3 className="text-base sm:text-lg font-bold text-[#1B2118]">
              {languageCode === "en" ? "AI Diagnosis Report" : "AI डॉक्टर जांच रिपोर्ट"}
            </h3>
            {renderUrgency(result.urgency)}
          </div>

          <div className="rounded-xl bg-[#FFEBEE] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#C62828]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{t.diseaseLabel}</span>
            </div>
            <p className="text-sm font-semibold text-[#1B2118]">{result.diseaseName}</p>
          </div>

          <div className="rounded-xl bg-[#FFF3E0] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#E65100]">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>{t.causeLabel}</span>
            </div>
            <p className="text-sm text-[#1B2118] leading-relaxed">{result.cause}</p>
          </div>

          <div className="rounded-xl bg-[#E8F5E9] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#1B5E20]">
              <HeartPulse className="w-4 h-4 shrink-0" />
              <span>{t.medicineLabel}</span>
            </div>
            <p className="text-sm text-[#1B2118] leading-relaxed">{result.medicineAndDosage}</p>
          </div>

          <div className="rounded-xl bg-[#E0F2F1] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#00695C]">
              <Shield className="w-4 h-4 shrink-0" />
              <span>{t.preventionLabel}</span>
            </div>
            <p className="text-sm text-[#1B2118] leading-relaxed">{result.preventionTip}</p>
          </div>

          <div className={`grid gap-2 ${onAskFollowUp ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
            <button
              type="button"
              onClick={() =>
                speakText(
                  `${t.diseaseLabel}: ${result.diseaseName}. ${t.causeLabel}: ${result.cause}. ${t.medicineLabel}: ${result.medicineAndDosage}. ${t.preventionLabel}: ${result.preventionTip}`,
                  languageCode
                )
              }
              className="w-full min-h-[48px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Volume2 className="w-5 h-5" />
              <span>{languageCode === "en" ? "Listen Aloud" : "आवाज़ में सुनें"}</span>
            </button>
            {onAskFollowUp && (
              <button
                type="button"
                onClick={() =>
                  onAskFollowUp(
                    symptomsText.trim() || `${result.diseaseName} के बारे में बताएं`,
                    `${result.diseaseName}: ${result.medicineAndDosage}`,
                    `AI Doctor diagnosis (${targetType}): Disease=${result.diseaseName}; Cause=${result.cause}; Treatment=${result.medicineAndDosage}; Prevention=${result.preventionTip}; Urgency=${result.urgency}`
                  )
                }
                className="w-full min-h-[48px] rounded-xl bg-[#004D40] hover:bg-[#00382E] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                <span>
                  {languageCode === "en" ? "Ask Follow-Up" : "AI डॉक्टर से और पूछें"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Past Doctor Logs */}
      {doctorLogs.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#1B5E20]" />
            <h3 className="text-base font-bold text-[#1B2118]">
              {languageCode === "en" ? "Past AI Doctor Reports" : "पिछली AI डॉक्टर रिपोर्ट"}
            </h3>
          </div>
          <div className="space-y-2.5">
            {doctorLogs.slice(0, 8).map((log) => {
              const urgencyInfo = formatUrgency(log.urgency, languageCode);
              return (
                <div
                  key={log.logId}
                  className="bg-white rounded-2xl border border-[#E5E2D7] p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1B2118] truncate">
                      {log.diseaseName}
                    </span>
                    <span className="text-[11px] text-[#566052] tabular-nums shrink-0 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleDateString(
                        languageCode === "en" ? "en-IN" : "hi-IN"
                      )}
                    </span>
                  </div>
                  <div className={`text-[11px] font-semibold ${urgencyInfo.className}`}>
                    {urgencyInfo.label}
                  </div>
                  <p className="text-xs text-[#566052] leading-relaxed">{log.medicineAndDosage}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

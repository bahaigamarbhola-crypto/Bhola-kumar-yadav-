import React, { useState } from "react";
import {
  Camera,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { createListing } from "../lib/firestoreService";
import { TRANSLATIONS } from "../i18n/translations";
import type { CategoryId, LanguageCode, ModeId, ModerationStatus, UserProfile } from "../types";
import { compressImageWithStats, formatFileSize } from "../utils/fuzzySearch";

interface PhotoCheckItem {
  id: string;
  uri: string;
  originalBytes: number;
  compressedBytes: number;
  status: "checking" | "APPROVED" | "REJECTED" | "PENDING";
  detectedItem?: string;
  reason?: string;
}

interface CreateListingModalProps {
  languageCode: LanguageCode;
  userId: string;
  profile: UserProfile;
  defaultCategory?: CategoryId;
  defaultMode?: ModeId;
  onClose: () => void;
  onPublished: (status: ModerationStatus) => void;
}

export const CreateListingModal: React.FC<CreateListingModalProps> = ({
  languageCode,
  userId,
  profile,
  defaultCategory = "CROPS",
  defaultMode = "SELL",
  onClose,
  onPublished,
}) => {
  const t = TRANSLATIONS[languageCode];

  const [categoryId, setCategoryId] = useState<CategoryId>(defaultCategory);
  const [modeId, setModeId] = useState<ModeId>(defaultMode);
  const [titleHi, setTitleHi] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [priceRupees, setPriceRupees] = useState("");
  const [priceUnitHi, setPriceUnitHi] = useState("कुल कीमत");
  const [quantityHi, setQuantityHi] = useState("");
  const [descriptionHi, setDescriptionHi] = useState("");
  const [sellerName, setSellerName] = useState(profile.farmerName || "");
  const [phone, setPhone] = useState((profile.phone || "").replace(/^\+91/, ""));
  const [photos, setPhotos] = useState<PhotoCheckItem[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [rejectedReason, setRejectedReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const verifySinglePhoto = async (photoId: string, uri: string, targetCategory: CategoryId) => {
    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, status: "checking", reason: undefined } : p))
    );
    try {
      const res = await fetch("/api/ai/check-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photoDataUrl: uri,
          categoryId: targetCategory,
          languageCode,
        }),
      });
      if (!res.ok) {
        throw new Error("Photo check failed");
      }
      const data = (await res.json()) as {
        status?: ModerationStatus;
        detectedItem?: string;
        reason?: string;
      };
      const nextStatus: "APPROVED" | "REJECTED" | "PENDING" =
        data.status === "APPROVED" || data.status === "REJECTED" || data.status === "PENDING"
          ? data.status
          : "PENDING";
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                status: nextStatus,
                detectedItem: data.detectedItem || "",
                reason: data.reason || "",
              }
            : p
        )
      );
    } catch {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                status: "PENDING",
                reason:
                  languageCode === "en"
                    ? "Could not verify right now. Will recheck on submit."
                    : "अभी जांच नहीं हो सकी — सबमिट करने पर दोबारा जांच होगी।",
              }
            : p
        )
      );
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg("");
    setRejectedReason("");
    try {
      const remaining = 6 - photos.length;
      const picked = files.slice(0, remaining);
      const compressed = await Promise.all(
        picked.map((f) =>
          compressImageWithStats(f, {
            maxWidth: 640,
            quality: 0.68,
            maxBytes: 70 * 1024,
            minWidth: 340,
            minQuality: 0.36,
          })
        )
      );
      const newItems: PhotoCheckItem[] = compressed.map((res, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        uri: res.dataUrl,
        originalBytes: res.originalBytes,
        compressedBytes: res.compressedBytes,
        status: "checking",
      }));
      setPhotos((prev) => [...prev, ...newItems].slice(0, 6));
      // Fire instant AI verification for every newly uploaded photo immediately
      for (const item of newItems) {
        void verifySinglePhoto(item.id, item.uri, categoryId);
      }
    } catch {
      setErrorMsg(
        languageCode === "en"
          ? "Could not read photo. Please choose a JPG or PNG image."
          : "फोटो पढ़ने में समस्या आई। कृपया JPG या PNG फोटो चुनें।"
      );
    } finally {
      e.target.value = "";
    }
  };

  const removePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setRejectedReason("");
  };

  const checkingCount = photos.filter((p) => p.status === "checking").length;
  const approvedCount = photos.filter((p) => p.status === "APPROVED").length;
  const rejectedPhotos = photos.filter((p) => p.status === "REJECTED");
  const pendingCount = photos.filter((p) => p.status === "PENDING").length;
  const totalOriginalBytes = photos.reduce((sum, p) => sum + (p.originalBytes || 0), 0);
  const totalCompressedBytes = photos.reduce((sum, p) => sum + (p.compressedBytes || 0), 0);
  const savedPercent =
    totalOriginalBytes > totalCompressedBytes && totalOriginalBytes > 0
      ? Math.round(((totalOriginalBytes - totalCompressedBytes) / totalOriginalBytes) * 100)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRejectedReason("");
    setErrorMsg("");

    if (checkingCount > 0) {
      setErrorMsg(
        languageCode === "en"
          ? "Please wait a moment while AI finishes checking your uploaded photo."
          : "कृपया 1-2 सेकंड रुकें, AI आपकी फ़ोटो की जांच कर रहा है।"
      );
      return;
    }

    if (rejectedPhotos.length > 0) {
      setRejectedReason(
        rejectedPhotos[0].reason ||
          (languageCode === "en"
            ? "Please remove the rejected non-farm photo before publishing."
            : "कृपया पहले लाल (अस्वीकार) फ़ोटो हटाएं और खेती से जुड़ी सही फ़ोटो लगाएं।")
      );
      return;
    }

    if (!titleHi.trim() || !priceRupees || Number(priceRupees) <= 0) {
      setErrorMsg(
        languageCode === "en"
          ? "Please enter item name and a valid price (₹)."
          : "कृपया सामान का नाम और सही कीमत (₹) दर्ज करें।"
      );
      return;
    }

    setSubmitting(true);
    setStatusMessage(t.aiCheckingMsg);

    const photoUris = photos.map((p) => p.uri);
    let moderationStatus: ModerationStatus = "PENDING";
    let moderationReason = "";

    try {
      const res = await fetch("/api/ai/moderate-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleHi: titleHi.trim(),
          titleEn: titleEn.trim() || titleHi.trim(),
          categoryId,
          modeId,
          descriptionHi: descriptionHi.trim(),
          priceRupees: Number(priceRupees),
          photoDataUrls: photoUris,
          languageCode,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { status?: ModerationStatus; reason?: string };
        moderationStatus =
          data.status === "APPROVED" || data.status === "REJECTED" || data.status === "PENDING"
            ? data.status
            : "PENDING";
        moderationReason = data.reason || "";
      } else {
        moderationStatus = "PENDING";
        moderationReason = "AI जांच सेवा से संपर्क नहीं हो सका — Pending में सहेजा गया।";
      }
    } catch {
      moderationStatus = "PENDING";
      moderationReason = "ऑफ़लाइन / नेटवर्क त्रुटि — विज्ञापन Pending में सहेजा गया।";
    }

    if (moderationStatus === "REJECTED") {
      setRejectedReason(
        moderationReason ||
          "यह फोटो या विवरण खेती-किसानी (फसल, पशु, ट्रैक्टर, ज़मीन, बीज-खाद) से जुड़ा नहीं है।"
      );
      setSubmitting(false);
      setStatusMessage("");
      return;
    }

    try {
      await createListing({
        userId,
        titleHi: titleHi.trim(),
        titleEn: titleEn.trim() || titleHi.trim(),
        categoryId,
        modeId,
        priceRupees: Number(priceRupees),
        priceUnitHi: priceUnitHi.trim(),
        quantityHi: quantityHi.trim(),
        descriptionHi: descriptionHi.trim(),
        sellerName: sellerName.trim() || profile.farmerName || "किसान भाई",
        phone: phone.trim() || profile.phone,
        state: profile.state,
        district: profile.district,
        block: profile.block,
        panchayat: profile.panchayat,
        village: profile.village,
        latitude: profile.latitude,
        longitude: profile.longitude,
        photoUris,
        moderationStatus,
        moderationReason,
      });

      onPublished(moderationStatus);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "विज्ञापन सेव करने में त्रुटि आई।");
    } finally {
      setSubmitting(false);
      setStatusMessage("");
    }
  };

  const categories: CategoryId[] = ["CROPS", "LIVESTOCK", "MACHINERY", "LAND", "SEEDS"];
  const modes: ModeId[] = ["SELL", "RENT"];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.createListingTitle}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl border border-[#E5E2D7] shadow-2xl max-w-2xl w-full max-h-[92vh] sm:my-auto overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#0F3D14] to-[#1B5E20] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold leading-tight">{t.createListingTitle}</h2>
            <p className="text-[11px] text-white/80 mt-0.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#FFD54F]" />
              {languageCode === "en"
                ? "AI checks every photo instantly as you upload"
                : "फ़ोटो चुनते ही AI तुरंत जांच कर बताता है कि अपलोड होगी या नहीं"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {rejectedReason && (
            <div className="rounded-2xl bg-red-50 border border-red-300 p-4 text-red-900 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
                <span>{t.aiRejectedTitle}</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed">{rejectedReason}</p>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900 text-xs sm:text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.categoryLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryId(cat)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    categoryId === cat
                      ? "bg-[#1B5E20] text-white border-[#1B5E20]"
                      : "bg-white text-slate-700 border-slate-200 hover:border-[#2E7D32]"
                  }`}
                >
                  {t.categories[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Mode */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.modeLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeId(m)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    modeId === m
                      ? "bg-[#E65100] text-white border-[#E65100]"
                      : "bg-white text-slate-700 border-slate-200 hover:border-[#E65100]"
                  }`}
                >
                  {t.modes[m]}
                </button>
              ))}
            </div>
          </div>

          {/* Photos with Instant Live AI Verification */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-700">
                {t.photosLabel} ({photos.length}/6)
              </label>
              {photos.length > 0 && (
                <span className="text-[11px] font-semibold flex items-center gap-1.5">
                  {checkingCount > 0 && (
                    <span className="text-[#1B5E20] inline-flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {languageCode === "en" ? "Checking..." : "AI जांच जारी..."}
                    </span>
                  )}
                  {approvedCount > 0 && (
                    <span className="text-[#1B5E20] inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {approvedCount} {languageCode === "en" ? "OK" : "सही"}
                    </span>
                  )}
                  {rejectedPhotos.length > 0 && (
                    <span className="text-[#C62828] inline-flex items-center gap-0.5">
                      <XCircle className="w-3.5 h-3.5" />
                      {rejectedPhotos.length} {languageCode === "en" ? "Rejected" : "अस्वीकार"}
                    </span>
                  )}
                  {pendingCount > 0 && (
                    <span className="text-[#B45309] inline-flex items-center gap-0.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {pendingCount}
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {photos.map((photo) => {
                const borderClass =
                  photo.status === "APPROVED"
                    ? "border-[#2E7D32] ring-2 ring-[#2E7D32]/20"
                    : photo.status === "REJECTED"
                    ? "border-[#C62828] ring-2 ring-[#C62828]/25"
                    : photo.status === "PENDING"
                    ? "border-[#F59E0B] ring-1 ring-[#F59E0B]/30"
                    : "border-[#1B5E20]/40";
                return (
                  <div
                    key={photo.id}
                    className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 bg-slate-100 ${borderClass}`}
                  >
                    <img
                      src={photo.uri}
                      alt={photo.detectedItem || ""}
                      className={`w-full h-full object-cover transition-opacity ${
                        photo.status === "REJECTED" ? "opacity-55 grayscale-[30%]" : ""
                      }`}
                    />

                    {/* Remove button */}
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      className="absolute top-1 right-1 z-10 w-6 h-6 rounded-full bg-black/75 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                      aria-label={languageCode === "en" ? "Remove photo" : "फ़ोटो हटाएं"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Live AI status overlay strip */}
                    {photo.status === "checking" && (
                      <div className="absolute inset-0 bg-[#0F3D14]/65 text-white flex flex-col items-center justify-center gap-1 p-1 text-center">
                        <Loader2 className="w-5 h-5 animate-spin text-[#FFD54F]" />
                        <span className="text-[10px] font-bold leading-tight">
                          {languageCode === "en" ? "AI Checking..." : "AI जांच..."}
                        </span>
                      </div>
                    )}

                    {photo.status === "APPROVED" && (
                      <div className="absolute bottom-0 inset-x-0 bg-[#1B5E20]/92 text-white px-1.5 py-1 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#A5D6A7] shrink-0" />
                        <span className="text-[10px] font-bold truncate">
                          {photo.detectedItem || (languageCode === "en" ? "Approved" : "सही फ़ोटो")}
                        </span>
                      </div>
                    )}

                    {photo.status === "REJECTED" && (
                      <div className="absolute bottom-0 inset-x-0 bg-[#C62828]/95 text-white px-1.5 py-1 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5 text-white shrink-0" />
                        <span className="text-[10px] font-bold truncate">
                          {languageCode === "en" ? "Not allowed" : "अपलोड नहीं होगी"}
                        </span>
                      </div>
                    )}

                    {photo.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={() => void verifySinglePhoto(photo.id, photo.uri, categoryId)}
                        className="absolute bottom-0 inset-x-0 bg-[#B45309]/92 hover:bg-[#92400E] text-white px-1.5 py-1 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 shrink-0" />
                        <span className="text-[10px] font-bold truncate">
                          {languageCode === "en" ? "Recheck" : "दोबारा जांचें"}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}

              {photos.length < 6 && (
                <>
                  <label className="aspect-[4/3] rounded-xl border-2 border-dashed border-[#E65100]/55 bg-[#FFF8F1] hover:bg-[#FFEDD5] flex flex-col items-center justify-center gap-1 text-[#C2410C] text-xs font-semibold cursor-pointer p-2 text-center transition-colors">
                    <Camera className="w-5 h-5" />
                    <span className="text-[11px] leading-tight">
                      {languageCode === "en" ? "Camera" : "कैमरा"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                  </label>
                  <label className="aspect-[4/3] rounded-xl border-2 border-dashed border-[#2E7D32]/50 bg-[#F1F8E9] hover:bg-[#E8F5E9] flex flex-col items-center justify-center gap-1 text-[#1B5E20] text-xs font-semibold cursor-pointer p-2 text-center transition-colors">
                    <ImagePlus className="w-5 h-5" />
                    <span className="text-[11px] leading-tight">
                      {languageCode === "en" ? "Gallery" : "गैलरी / फ़ाइल"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                  </label>
                </>
              )}
            </div>

            {photos.length > 0 && totalCompressedBytes > 0 && (
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#566052] bg-[#FAF8F2] border border-[#E5E2D7] rounded-xl px-3 py-1.5">
                <span>
                  {languageCode === "en"
                    ? "Auto-compressed for fast upload & low storage"
                    : "कम स्टोरेज और तेज़ अपलोड के लिए फ़ोटो अपने-आप छोटी हो गई"}
                </span>
                <span className="font-num font-bold text-[#1B5E20] whitespace-nowrap">
                  {savedPercent > 0
                    ? `${formatFileSize(totalOriginalBytes)} → ${formatFileSize(totalCompressedBytes)} (${savedPercent}%)`
                    : formatFileSize(totalCompressedBytes)}
                </span>
              </div>
            )}

            {/* Instant per-photo AI verdict feedback cards */}
            {photos.some((p) => p.status !== "checking") && (
              <div className="space-y-1.5">
                {photos
                  .filter((p) => p.status === "REJECTED")
                  .map((p) => (
                    <div
                      key={`rej-${p.id}`}
                      className="rounded-xl bg-[#FFEBEE] border border-[#EF9A9A] px-3 py-2 text-xs text-[#B71C1C] flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C62828]" />
                        <div className="min-w-0">
                          <span className="font-bold">
                            {languageCode === "en"
                              ? "Cannot upload this photo"
                              : "यह फ़ोटो अपलोड नहीं होगी"}
                            {p.detectedItem ? ` (${p.detectedItem})` : ""}:{" "}
                          </span>
                          <span>{p.reason}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(p.id)}
                        className="px-2 py-1 rounded-lg bg-[#C62828] hover:bg-[#B71C1C] text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {languageCode === "en" ? "Remove" : "हटाएं"}
                      </button>
                    </div>
                  ))}

                {rejectedPhotos.length === 0 && approvedCount > 0 && checkingCount === 0 && (
                  <div className="rounded-xl bg-[#E8F5E9] border border-[#A5D6A7] px-3 py-2 text-xs text-[#1B5E20] flex items-center gap-2 font-medium">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {languageCode === "en"
                        ? `${approvedCount} photo(s) instantly approved by AI — ready to upload!`
                        : `AI ने ${approvedCount} फ़ोटो तुरंत पास कर दी है — अब विज्ञापन अपलोड कर सकते हैं!`}
                    </span>
                  </div>
                )}

                {photos
                  .filter((p) => p.status === "PENDING" && p.reason)
                  .slice(0, 1)
                  .map((p) => (
                    <div
                      key={`pen-${p.id}`}
                      className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] px-3 py-2 text-xs text-[#92400E] flex items-center gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{p.reason}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.titleHiLabel} *
              </label>
              <input
                type="text"
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                placeholder="जैसे: महिंद्रा 575 DI ट्रैक्टर / मुर्रा भैंस / शरबती गेहूँ"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.titleEnLabel}
              </label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Mahindra 575 DI Tractor"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.priceLabel} *
              </label>
              <input
                type="number"
                min={1}
                value={priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
                placeholder="450000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm tabular-nums outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.priceUnitLabel}
              </label>
              <input
                type="text"
                value={priceUnitHi}
                onChange={(e) => setPriceUnitHi(e.target.value)}
                placeholder="कुल कीमत / प्रति क्विंटल / प्रति घंटा"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.quantityLabel}
              </label>
              <input
                type="text"
                value={quantityHi}
                onChange={(e) => setQuantityHi(e.target.value)}
                placeholder="20 क्विंटल / 45 HP"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.descriptionLabel}
            </label>
            <textarea
              rows={3}
              value={descriptionHi}
              onChange={(e) => setDescriptionHi(e.target.value)}
              placeholder="सामान की स्थिति, मॉडल साल, दूध क्षमता या फसल की गुणवत्ता लिखें..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.farmerNameLabel}
              </label>
              <input
                type="text"
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.phoneLabel}
              </label>
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#1B5E20] bg-[#F1F8E9] rounded-xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {languageCode === "en"
                  ? "Only farm-related items (crops, livestock, machinery, land, seeds) are approved by AI."
                  : "केवल खेती से जुड़े सामान (फसल, पशु, ट्रैक्टर/मशीनरी, ज़मीन, बीज-खाद) ही AI द्वारा प्रकाशित किए जाएंगे।"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#4A1900] bg-[#FFF3E0] rounded-xl px-3.5 py-2.5">
              <Clock className="w-4 h-4 text-[#E65100] shrink-0" />
              <span>
                {languageCode === "en"
                  ? "Your ad stays live for 30 days and auto-expires after that. You can renew it for 30 more days anytime from Profile."
                  : "आपका विज्ञापन 30 दिन तक बाज़ार में दिखेगा और फिर अपने-आप बंद हो जाएगा। प्रोफ़ाइल से कभी भी '30 दिन बढ़ाएं' दबाकर फिर से चालू कर सकते हैं।"}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || checkingCount > 0 || rejectedPhotos.length > 0}
            className="w-full min-h-[50px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:bg-[#CFCBC0] disabled:text-[#566052] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {(submitting || checkingCount > 0) && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? statusMessage
                : checkingCount > 0
                ? languageCode === "en"
                  ? "Checking photo with AI..."
                  : "AI आपकी फ़ोटो जांच रहा है..."
                : rejectedPhotos.length > 0
                ? languageCode === "en"
                  ? "Remove rejected photo to continue"
                  : "आगे बढ़ने के लिए अस्वीकार फ़ोटो हटाएं"
                : t.submitListingBtn}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Send,
  Share2,
  ShieldCheck,
  Sprout,
  Video,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import type { LanguageCode, Listing } from "../types";
import { formatRupees, getListingExpiryInfo } from "../utils/fuzzySearch";
import { validateAndParseVideoUrl } from "../utils/videoUrl";
import { getCategoryFallbackImage } from "./ListingCard";

interface ListingDetailModalProps {
  listing: Listing;
  languageCode: LanguageCode;
  distanceKm: number | null;
  isSaved: boolean;
  onToggleSave: (listingId: string) => void;
  onShareToast?: (msg: string) => void;
  currentUserId?: string | null;
  startingChat?: boolean;
  onStartChat?: (listing: Listing, initialMessage?: string, offerPrice?: number) => void;
  onClose: () => void;
}

export const ListingDetailModal: React.FC<ListingDetailModalProps> = ({
  listing,
  languageCode,
  distanceKm,
  isSaved,
  onToggleSave,
  onShareToast,
  currentUserId,
  startingChat = false,
  onStartChat,
  onClose,
}) => {
  const isEn = languageCode === "en";
  const t = TRANSLATIONS[languageCode];
  const isOwnListing = Boolean(currentUserId && listing.userId && currentUserId === listing.userId);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [customOffer, setCustomOffer] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    setImgError(false);
    setActivePhotoIndex(0);
    setCustomOffer("");
  }, [listing.listingId]);

  const photos =
    listing.photoUris.length > 0
      ? listing.photoUris
      : [getCategoryFallbackImage(listing.categoryId, listing.drawableKey)];

  const displayTitle = isEn ? listing.titleEn || listing.titleHi : listing.titleHi || listing.titleEn;

  const cleanPhone = listing.phone.replace(/\D/g, "").slice(-10);
  const fullAddress = [
    listing.village,
    listing.panchayat,
    listing.block,
    listing.district,
    listing.state,
  ]
    .filter(Boolean)
    .join(", ");

  const directionsUrl =
    listing.latitude && listing.longitude
      ? `https://www.google.com/maps/dir/?api=1&destination=${listing.latitude},${listing.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;

  const buildWhatsAppUrl = (text: string) =>
    cleanPhone ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(text)}` : "#";

  const activePhotoSrc = photos[activePhotoIndex];
  const expiry = listing.isUserCreated ? getListingExpiryInfo(listing) : null;
  const parsedVideo = validateAndParseVideoUrl(listing.videoUrl);
  const hasVideo = parsedVideo.valid && parsedVideo.platform !== "none" && Boolean(parsedVideo.normalizedUrl);
  const offer5Off = Math.round(listing.priceRupees * 0.95);
  const offer10Off = Math.round(listing.priceRupees * 0.9);

  const quickMessages: Array<{ label: string; text: string; offerPrice: number }> = isEn
    ? [
        {
          label: "Still available?",
          text: `Hello, I saw "${displayTitle}" on Smart Kisan Bazaar. Is it still available?`,
          offerPrice: 0,
        },
        {
          label: `Offer ₹${formatRupees(offer5Off)}`,
          text: `Hello, I am interested in "${displayTitle}". Can we finalize at ₹${formatRupees(offer5Off)}?`,
          offerPrice: offer5Off,
        },
        {
          label: `Offer ₹${formatRupees(offer10Off)}`,
          text: `Hello, for "${displayTitle}" (listed at ₹${formatRupees(listing.priceRupees)}), would you consider ₹${formatRupees(offer10Off)}?`,
          offerPrice: offer10Off,
        },
        {
          label: "Visit & inspect",
          text: `Hello, I want to visit your village and inspect "${displayTitle}". Please share a suitable time.`,
          offerPrice: 0,
        },
      ]
    : [
        {
          label: "अभी उपलब्ध है?",
          text: `नमस्ते, मैंने स्मार्ट किसान बाज़ार पर आपका विज्ञापन "${displayTitle}" देखा। क्या यह अभी उपलब्ध है?`,
          offerPrice: 0,
        },
        {
          label: `भाव ₹${formatRupees(offer5Off)}`,
          text: `नमस्ते, मुझे "${displayTitle}" पसंद है। क्या अंतिम सौदा ₹${formatRupees(offer5Off)} में हो सकता है?`,
          offerPrice: offer5Off,
        },
        {
          label: `भाव ₹${formatRupees(offer10Off)}`,
          text: `नमस्ते, "${displayTitle}" (कीमत ₹${formatRupees(listing.priceRupees)}) के लिए मेरा ऑफ़र ₹${formatRupees(offer10Off)} है। कृपया बताएं।`,
          offerPrice: offer10Off,
        },
        {
          label: "गाँव आकर देखना है",
          text: `नमस्ते, मैं "${displayTitle}" को सामने आकर देखना चाहता हूँ। मिलने का सही समय और पता बताएं।`,
          offerPrice: 0,
        },
      ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
    >
      <div
        className="animate-modal-rise bg-white rounded-t-3xl sm:rounded-2xl border border-[#E0E0D8] shadow-2xl max-w-5xl w-full max-h-[94vh] sm:my-auto flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag affordance */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#C9C9BF] mx-auto my-2 shrink-0" />

        {/* Split-screen OLX Product Detail Layout */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Gallery + Description + Specs */}
          <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-[#EFEFEA]">
            <div className="relative bg-[#111711] aspect-[4/3] sm:aspect-[16/10] lg:aspect-[4/3] w-full overflow-hidden">
              {!imgError && activePhotoSrc ? (
                <img
                  src={activePhotoSrc}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-contain bg-[#111711]"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#E6F4EA] to-[#EFEFEA] flex flex-col items-center justify-center text-[#14532D]">
                  <Sprout className="w-12 h-12 opacity-75 mb-2" />
                  <span className="text-sm font-semibold">{displayTitle}</span>
                </div>
              )}

              {photos.length > 1 && (
                <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs font-semibold tabular-nums">
                  {activePhotoIndex + 1}/{photos.length}
                </span>
              )}

              {/* Close button (mobile + tablet top-right) */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="lg:hidden absolute top-3 right-3 w-10 h-10 rounded-full bg-black/65 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="absolute top-3 left-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleSave(listing.listingId)}
                  aria-label={isSaved ? "Unsave listing" : "Save listing"}
                  className="w-10 h-10 rounded-full bg-white/95 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm transition-colors"
                >
                  <Heart
                    className={`w-5 h-5 ${isSaved ? "fill-[#B91C1C] text-[#B91C1C]" : "text-[#161C15]"}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const shareText = `${displayTitle} — ₹${formatRupees(listing.priceRupees)}${
                      fullAddress ? ` (${fullAddress})` : ""
                    }`;
                    try {
                      if (navigator.share) {
                        await navigator.share({
                          title: displayTitle,
                          text: shareText,
                          url: window.location.href,
                        });
                      } else if (navigator.clipboard) {
                        await navigator.clipboard.writeText(shareText);
                        onShareToast?.(
                          isEn
                            ? "Ad details copied — share anywhere!"
                            : "विज्ञापन की जानकारी कॉपी हो गई, कहीं भी शेयर करें!"
                        );
                      }
                    } catch {
                      // user cancelled share dialog
                    }
                  }}
                  aria-label={isEn ? "Share listing" : "शेयर करें"}
                  className="w-10 h-10 rounded-full bg-white/95 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm transition-colors text-[#161C15]"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {photos.length > 1 && (
              <div className="flex items-center gap-2 px-5 pt-3 pb-1 overflow-x-auto no-scrollbar">
                {photos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                      activePhotoIndex === idx
                        ? "border-[#14532D] opacity-100"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Specs & Description */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 pb-4 border-b border-[#EFEFEA] text-xs">
                <div>
                  <div className="text-[#535D50]">{isEn ? "Category" : "श्रेणी"}</div>
                  <div className="font-semibold text-[#161C15] mt-0.5 text-sm">
                    {t.categories[listing.categoryId]}
                  </div>
                </div>
                <div>
                  <div className="text-[#535D50]">{isEn ? "Type" : "प्रकार"}</div>
                  <div className="font-semibold text-[#161C15] mt-0.5 text-sm">
                    {t.modes[listing.modeId]}
                  </div>
                </div>
                {listing.quantityHi && (
                  <div className="col-span-2 sm:col-span-1">
                    <div className="text-[#535D50]">{isEn ? "Quantity / Spec" : "मात्रा / विवरण"}</div>
                    <div className="font-semibold text-[#161C15] mt-0.5 text-sm">
                      {listing.quantityHi}
                    </div>
                  </div>
                )}
              </div>

              {listing.descriptionHi && (
                <div>
                  <h3 className="text-xs font-bold text-[#535D50] mb-1.5">
                    {isEn ? "Full Description" : "पूरी जानकारी"}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-[#161C15] leading-relaxed whitespace-pre-line">
                    {listing.descriptionHi}
                  </p>
                </div>
              )}

              {hasVideo && (
                <div className="rounded-2xl border border-[#E0E0D8] bg-[#FAF9F5] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#161C15] flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-[#E65100] shrink-0" />
                      <span>
                        {isEn
                          ? `Farmer Video (${parsedVideo.platformLabelEn})`
                          : `किसान का वीडियो संदेश (${parsedVideo.platformLabelHi})`}
                      </span>
                    </h3>
                    <a
                      href={parsedVideo.normalizedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-[#14532D] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>{isEn ? "Open Link" : "लिंक खोलें"}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {parsedVideo.embedUrl ? (
                    <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black">
                      <iframe
                        src={parsedVideo.embedUrl}
                        title={displayTitle}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        className="w-full h-full border-0"
                      />
                    </div>
                  ) : (
                    <a
                      href={parsedVideo.normalizedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-full rounded-xl px-4 py-3 text-white font-bold text-sm flex items-center justify-between gap-3 transition-opacity hover:opacity-95 ${
                        parsedVideo.platform === "facebook"
                          ? "bg-[#1877F2]"
                          : parsedVideo.platform === "instagram"
                          ? "bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737]"
                          : "bg-[#14532D]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 truncate">
                        <Video className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          {isEn
                            ? `Watch on ${parsedVideo.platformLabelEn}`
                            : `${parsedVideo.platformLabelHi} यहाँ देखें`}
                        </span>
                      </span>
                      <ExternalLink className="w-4 h-4 shrink-0" />
                    </a>
                  )}
                </div>
              )}

              {/* Buyer Safety Tip */}
              <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F7F5] border border-[#E0E0D8] p-3.5 text-xs text-[#535D50] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? "Safety check: Always inspect the item and original documents in person before making any advance payment."
                    : "सुरक्षा सलाह: किसी को पहले पैसे (एडवांस) न दें — सामान और कागज़ात सामने देखकर ही सीधा सौदा करें।"}
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Contiguous Purchase / Offer Module */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col gap-5 bg-[#FAFAF8]">
            {/* Top title + Desktop close button */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#535D50]">
                  <span className="text-[#14532D]">{t.categories[listing.categoryId]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E65100]">{t.modes[listing.modeId]}</span>
                  {listing.sold && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#B91C1C]">{t.soldBadge}</span>
                    </>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#161C15] mt-1 leading-snug">
                  {displayTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="hidden lg:flex w-9 h-9 rounded-full bg-[#EFEFEA] hover:bg-[#E0E0D8] text-[#161C15] items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Price block */}
            <div className="bg-white rounded-2xl border border-[#E0E0D8] p-4 space-y-1">
              <div className="font-num text-3xl font-bold text-[#14532D]">
                ₹{formatRupees(listing.priceRupees)}
              </div>
              {(listing.priceUnitHi || listing.quantityHi) && (
                <div className="text-xs sm:text-sm text-[#535D50]">
                  {[listing.priceUnitHi, listing.quantityHi].filter(Boolean).join(" · ")}
                </div>
              )}
              {expiry && (
                <div
                  className={`pt-2 flex items-center gap-1.5 text-xs font-semibold ${
                    expiry.isExpired
                      ? "text-[#B91C1C]"
                      : expiry.isExpiringSoon
                      ? "text-[#E65100]"
                      : "text-[#14532D]"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {expiry.isExpired
                      ? isEn
                        ? "30-day period ended"
                        : "30 दिन पूरे हो गए"
                      : isEn
                      ? `${expiry.daysRemaining} of 30 days remaining`
                      : `वैधता: ${expiry.daysRemaining} दिन बाकी`}
                  </span>
                </div>
              )}
            </div>

            {/* Seller & Location Card */}
            <div className="bg-white rounded-2xl border border-[#E0E0D8] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#14532D] text-white font-bold text-base flex items-center justify-center shrink-0">
                  {(listing.sellerName || "क").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-[#161C15] flex items-center gap-1.5 truncate">
                    <span className="truncate">{listing.sellerName || "किसान विक्रेता"}</span>
                    {listing.moderationStatus === "APPROVED" && (
                      <CheckCircle2 className="w-4 h-4 text-[#14532D] shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-[#535D50]">
                    {isEn ? "Verified Kisan Bazaar Seller" : "सत्यापित किसान विक्रेता"}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 text-xs text-[#161C15] pt-2.5 border-t border-[#EFEFEA]">
                <MapPin className="w-4 h-4 text-[#E65100] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span>{fullAddress || "भारत"}</span>
                  {distanceKm !== null && (
                    <span className="ml-1.5 font-num font-bold text-[#E65100]">
                      · {distanceKm} {t.kmAway}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Bargaining / Offer Builder — sends directly into in-app Chat */}
            {onStartChat && !listing.sold && !isOwnListing && listing.userId && (
              <div className="bg-white rounded-2xl border border-[#E0E0D8] p-4 space-y-3">
                <div className="text-xs font-bold text-[#14532D] flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isEn
                      ? "Make a quick offer (sends to Chat)"
                      : "सीधा मोल-भाव करें (चैट में संदेश भेजें)"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {quickMessages.map((msg) => (
                    <button
                      key={msg.label}
                      type="button"
                      disabled={startingChat}
                      onClick={() => onStartChat(listing, msg.text, msg.offerPrice)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#F7F7F5] hover:bg-[#ECFDF3] border border-[#E0E0D8] hover:border-[#14532D]/50 text-[11px] font-semibold text-[#161C15] flex items-center justify-center text-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {msg.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="number"
                    min="1"
                    value={customOffer}
                    onChange={(e) => setCustomOffer(e.target.value)}
                    placeholder={isEn ? "Enter your offer (₹)" : "अपना भाव लिखें (₹)"}
                    className="flex-1 min-h-[40px] rounded-xl border border-[#D4D4CC] bg-[#F7F7F5] px-3 text-xs font-semibold font-num text-[#161C15] outline-none focus:border-[#14532D]"
                  />
                  <button
                    type="button"
                    disabled={startingChat || !(Number(customOffer) > 0)}
                    onClick={() => {
                      const amt = Math.round(Number(customOffer));
                      if (!(amt > 0)) return;
                      const offerText = isEn
                        ? `Hello, for "${displayTitle}" my offer is ₹${formatRupees(amt)}. Let me know if interested.`
                        : `नमस्ते, "${displayTitle}" के लिए मेरा भाव ₹${formatRupees(amt)} है। क्या आप इस दाम में देना चाहेंगे?`;
                      onStartChat(listing, offerText, amt);
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      Number(customOffer) > 0 && !startingChat
                        ? "bg-[#14532D] hover:bg-[#0B331B] text-white cursor-pointer"
                        : "bg-[#E0E0D8] text-[#535D50] cursor-not-allowed"
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isEn ? "Send to Chat" : "चैट में भेजें"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Primary Actions (desktop inline inside sticky column) */}
            <div className="hidden lg:grid grid-cols-2 gap-2.5 mt-auto">
              {onStartChat && listing.userId && (
                <button
                  type="button"
                  disabled={startingChat}
                  onClick={() => onStartChat(listing)}
                  className="col-span-2 min-h-[48px] rounded-xl bg-[#14532D] hover:bg-[#0B331B] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {startingChat
                      ? isEn
                        ? "Opening chat..."
                        : "चैट खुल रही है..."
                      : isOwnListing
                      ? isEn
                        ? "View Buyer Chats"
                        : "खरीदारों के संदेश देखें"
                      : isEn
                      ? "Chat with Seller"
                      : "विक्रेता से चैट करें"}
                  </span>
                </button>
              )}
              <a
                href={cleanPhone ? `tel:+91${cleanPhone}` : "#"}
                onClick={(e) => {
                  if (!cleanPhone) e.preventDefault();
                }}
                className={`min-h-[48px] rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  cleanPhone ? "bg-[#1565C0] hover:bg-[#0D47A1]" : "bg-slate-300 pointer-events-none"
                }`}
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{isEn ? "Call Seller" : "कॉल करें"}</span>
              </a>
              <a
                href={buildWhatsAppUrl(
                  `नमस्ते, मुझे स्मार्ट किसान बाज़ार पर आपका विज्ञापन '${displayTitle}' देखना है।`
                )}
                target={cleanPhone ? "_blank" : undefined}
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (!cleanPhone) e.preventDefault();
                }}
                className={`min-h-[48px] rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  cleanPhone ? "bg-[#128C7E] hover:bg-[#0E7065]" : "bg-slate-300 pointer-events-none"
                }`}
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 min-h-[44px] rounded-xl border border-[#14532D] bg-white hover:bg-[#E6F4EA] text-[#14532D] font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>{isEn ? "Open Route in Google Maps" : "Google Maps में रास्ता देखें"}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Mobile Sticky Action Bar */}
        <div className="lg:hidden p-3.5 pb-safe bg-white border-t border-[#E0E0D8] grid grid-cols-3 gap-2 shrink-0">
          {onStartChat && listing.userId ? (
            <button
              type="button"
              disabled={startingChat}
              onClick={() => onStartChat(listing)}
              className="min-h-[46px] rounded-xl bg-[#14532D] hover:bg-[#0B331B] disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{isOwnListing ? (isEn ? "Chats" : "संदेश") : isEn ? "Chat" : "चैट"}</span>
            </button>
          ) : (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] rounded-xl border border-[#14532D] bg-white hover:bg-[#E6F4EA] text-[#14532D] font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Navigation className="w-4 h-4 shrink-0" />
              <span>{isEn ? "Route" : "रास्ता"}</span>
            </a>
          )}
          <a
            href={cleanPhone ? `tel:+91${cleanPhone}` : "#"}
            onClick={(e) => {
              if (!cleanPhone) e.preventDefault();
            }}
            className={`min-h-[46px] rounded-xl text-white font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap ${
              cleanPhone ? "bg-[#1565C0] hover:bg-[#0D47A1]" : "bg-slate-300 pointer-events-none"
            }`}
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>{isEn ? "Call" : "कॉल"}</span>
          </a>
          <a
            href={buildWhatsAppUrl(
              `नमस्ते, मुझे स्मार्ट किसान बाज़ार पर आपका विज्ञापन '${displayTitle}' देखना है।`
            )}
            target={cleanPhone ? "_blank" : undefined}
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!cleanPhone) e.preventDefault();
            }}
            className={`min-h-[46px] rounded-xl text-white font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap ${
              cleanPhone ? "bg-[#128C7E] hover:bg-[#0E7065]" : "bg-slate-300 pointer-events-none"
            }`}
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};

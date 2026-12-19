import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  ShieldCheck,
  Sprout,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import type { LanguageCode, Listing } from "../types";
import { formatRupees, getListingExpiryInfo } from "../utils/fuzzySearch";
import { getCategoryFallbackImage } from "./ListingCard";

interface ListingDetailModalProps {
  listing: Listing;
  languageCode: LanguageCode;
  distanceKm: number | null;
  isSaved: boolean;
  onToggleSave: (listingId: string) => void;
  onShareToast?: (msg: string) => void;
  onClose: () => void;
}

export const ListingDetailModal: React.FC<ListingDetailModalProps> = ({
  listing,
  languageCode,
  distanceKm,
  isSaved,
  onToggleSave,
  onShareToast,
  onClose,
}) => {
  const t = TRANSLATIONS[languageCode];
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    setImgError(false);
  }, [activePhotoIndex, listing.listingId]);

  const photos =
    listing.photoUris.length > 0
      ? listing.photoUris
      : [getCategoryFallbackImage(listing.categoryId, listing.drawableKey)];

  const displayTitle =
    languageCode === "en" ? listing.titleEn || listing.titleHi : listing.titleHi || listing.titleEn;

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

  const activePhotoSrc = photos[activePhotoIndex];
  const expiry = listing.isUserCreated ? getListingExpiryInfo(listing) : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl border border-[#E5E2D7] shadow-2xl max-w-2xl w-full max-h-[92vh] sm:my-auto flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag affordance */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#D5D1C5] mx-auto my-2 shrink-0" />

        <div className="relative bg-[#F0EDE4] aspect-[16/10] max-h-[300px] sm:max-h-[340px] w-full overflow-hidden shrink-0">
          {!imgError && activePhotoSrc ? (
            <img
              src={activePhotoSrc}
              alt={displayTitle}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#D7F0D9] to-[#F0EDE4] flex flex-col items-center justify-center text-[#1B5E20]">
              <Sprout className="w-12 h-12 opacity-75 mb-2" />
              <span className="text-sm font-semibold">{displayTitle}</span>
            </div>
          )}

          {photos.length > 1 && (
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-black/65 text-white text-xs font-semibold tabular-nums">
              {activePhotoIndex + 1}/{photos.length}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/65 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer transition-colors"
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
                className={`w-5 h-5 ${isSaved ? "fill-[#C62828] text-[#C62828]" : "text-[#1B2118]"}`}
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
                      languageCode === "en"
                        ? "Ad details copied — share anywhere!"
                        : "विज्ञापन की जानकारी कॉपी हो गई, कहीं भी शेयर करें!"
                    );
                  }
                } catch {
                  // user cancelled share dialog
                }
              }}
              aria-label={languageCode === "en" ? "Share listing" : "शेयर करें"}
              className="w-10 h-10 rounded-full bg-white/95 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm transition-colors text-[#1B2118]"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {photos.length > 1 && (
          <div className="flex items-center gap-2 px-5 pt-3 pb-1 overflow-x-auto no-scrollbar shrink-0">
            {photos.map((src, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActivePhotoIndex(idx)}
                className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                  activePhotoIndex === idx
                    ? "border-[#1B5E20] opacity-100"
                    : "border-transparent opacity-65 hover:opacity-100"
                }`}
              >
                <img src={src} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#566052]">
              <span className="text-[#1B5E20]">{t.categories[listing.categoryId]}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#E65100]">{t.modes[listing.modeId]}</span>
              {listing.sold && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#C62828]">{t.soldBadge}</span>
                </>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1B2118] mt-1 leading-snug">
              {displayTitle}
            </h2>
            <div className="flex items-baseline gap-2 mt-2 flex-wrap">
              <span className="font-num text-2xl font-bold text-[#1B5E20]">
                ₹{formatRupees(listing.priceRupees)}
              </span>
              {listing.priceUnitHi && (
                <span className="text-sm text-[#566052]">· {listing.priceUnitHi}</span>
              )}
              {listing.quantityHi && (
                <span className="text-sm text-[#566052]">· {listing.quantityHi}</span>
              )}
            </div>
          </div>

          {/* OLX-style Details / Highlights Grid */}
          <div className="border-t border-[#F0EDE4] pt-3 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
            <div>
              <div className="text-[#566052]">{languageCode === "en" ? "Category" : "श्रेणी"}</div>
              <div className="font-semibold text-[#1B2118] mt-0.5">{t.categories[listing.categoryId]}</div>
            </div>
            <div>
              <div className="text-[#566052]">{languageCode === "en" ? "Type" : "प्रकार"}</div>
              <div className="font-semibold text-[#1B2118] mt-0.5">{t.modes[listing.modeId]}</div>
            </div>
            {listing.quantityHi && (
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[#566052]">{languageCode === "en" ? "Details" : "विवरण"}</div>
                <div className="font-semibold text-[#1B2118] mt-0.5">{listing.quantityHi}</div>
              </div>
            )}
          </div>

          {listing.descriptionHi && (
            <div className="border-t border-[#F0EDE4] pt-3">
              <div className="text-xs font-bold text-[#566052] mb-1">
                {languageCode === "en" ? "Description" : "पूरी जानकारी"}
              </div>
              <p className="text-sm text-[#1B2118] leading-relaxed whitespace-pre-line">
                {listing.descriptionHi}
              </p>
            </div>
          )}

          {/* Seller Profile Card (OLX style) */}
          <div className="rounded-xl bg-[#FAF8F2] border border-[#E5E2D7] p-3.5 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#1B5E20] text-white font-bold text-base flex items-center justify-center shrink-0">
                {(listing.sellerName || "क").slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-[#1B2118] flex items-center gap-1.5 truncate">
                  <span className="truncate">{listing.sellerName || "किसान विक्रेता"}</span>
                  {listing.moderationStatus === "APPROVED" && (
                    <CheckCircle2 className="w-4 h-4 text-[#1B5E20] shrink-0" />
                  )}
                </div>
                <div className="text-xs text-[#566052]">
                  {languageCode === "en" ? "Verified Kisan Bazaar Seller" : "सत्यापित किसान विक्रेता"}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2 text-xs text-[#1B2118] pt-1 border-t border-[#E5E2D7]">
              <MapPin className="w-4 h-4 text-[#E65100] shrink-0 mt-0.5" />
              <div>
                <span>{fullAddress || "भारत"}</span>
                {distanceKm !== null && (
                  <span className="ml-2 font-num font-bold text-[#E65100]">
                    ({distanceKm} {t.kmAway})
                  </span>
                )}
              </div>
            </div>
            {expiry && (
              <div
                className={`flex items-start gap-2 text-xs font-semibold ${
                  expiry.isExpired
                    ? "text-[#C62828]"
                    : expiry.isExpiringSoon
                    ? "text-[#E65100]"
                    : "text-[#1B5E20]"
                }`}
              >
                <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {expiry.isExpired
                    ? languageCode === "en"
                      ? "30-day listing period ended — renew from Profile to make it live again."
                      : "30 दिन पूरे हो गए — दोबारा लाइव करने के लिए प्रोफ़ाइल से '30 दिन बढ़ाएं' दबाएं।"
                    : languageCode === "en"
                    ? `Active listing · ${expiry.daysRemaining} of 30 days remaining`
                    : `विज्ञापन वैधता: ${expiry.daysRemaining} दिन बाकी (30 दिन बाद स्वतः समाप्त)`}
                </span>
              </div>
            )}
          </div>

          {/* Buyer Safety Tip (OLX trust convention) */}
          <div className="flex items-start gap-2 text-[11px] text-[#566052] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#1B5E20] shrink-0 mt-0.5" />
            <span>
              {languageCode === "en"
                ? "Safety tip: Always inspect the item and documents in person before making any payment."
                : "सुरक्षा सलाह: पैसे देने से पहले सामान और ज़रूरी कागज़ात खुद देखकर ही सीधा लेन-देन करें।"}
            </span>
          </div>
        </div>

        {/* Route / Call / WhatsApp Bottom Action Bar */}
        <div className="p-4 sm:p-5 pb-safe bg-[#FAF8F2] border-t border-[#E5E2D7] grid grid-cols-3 gap-2 shrink-0">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] rounded-xl border border-[#1B5E20] bg-white hover:bg-[#D7F0D9]/40 text-[#1B5E20] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Navigation className="w-4 h-4 shrink-0" />
            <span>{languageCode === "en" ? "Route" : "रास्ता"}</span>
          </a>
          <a
            href={cleanPhone ? `tel:+91${cleanPhone}` : "#"}
            onClick={(e) => {
              if (!cleanPhone) e.preventDefault();
            }}
            className={`min-h-[48px] rounded-xl text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              cleanPhone
                ? "bg-[#1565C0] hover:bg-[#0D47A1]"
                : "bg-slate-300 pointer-events-none"
            }`}
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>{languageCode === "en" ? "Call" : "कॉल"}</span>
          </a>
          <a
            href={
              cleanPhone
                ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
                    `नमस्ते, मुझे किसान बाज़ार पर आपका विज्ञापन '${displayTitle}' देखना है।`
                  )}`
                : "#"
            }
            target={cleanPhone ? "_blank" : undefined}
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!cleanPhone) e.preventDefault();
            }}
            className={`min-h-[48px] rounded-xl text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              cleanPhone
                ? "bg-[#128C7E] hover:bg-[#0E7065]"
                : "bg-slate-300 pointer-events-none"
            }`}
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>WA</span>
          </a>
        </div>
      </div>
    </div>
  );
};

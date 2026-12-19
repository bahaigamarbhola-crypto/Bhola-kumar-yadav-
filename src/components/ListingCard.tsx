import React, { useState } from "react";
import { Camera, Heart, MapPin, MessageCircle, Phone, Sprout } from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import type { CategoryId, LanguageCode, Listing } from "../types";
import { formatRupees, getListingExpiryInfo } from "../utils/fuzzySearch";

interface ListingCardProps {
  listing: Listing;
  languageCode: LanguageCode;
  distanceKm: number | null;
  isSaved: boolean;
  onToggleSave: (listingId: string) => void;
  onOpenDetail: (listing: Listing) => void;
}

export function getCategoryFallbackImage(categoryId: CategoryId, drawableKey?: string): string {
  switch (drawableKey) {
    case "img_rotavator_rent":
      return "/src/assets/images/listing_rotavator_rent_1797660059800.jpg";
    case "img_harvester_rent":
      return "/src/assets/images/listing_combine_harvester_1797660063648.jpg";
    case "img_murrah_buffalo":
      return "/src/assets/images/listing_murrah_buffalo_1797660064975.jpg";
    case "img_thresher_machine":
      return "/src/assets/images/listing_thresher_machine_1797660066408.jpg";
    case "img_farm_land":
      return "/src/assets/images/listing_farm_land_1797660063183.jpg";
    case "img_tractor_sample":
      return "/src/assets/images/category_tractor_machinery_1797606302024.jpg";
    case "img_livestock_cow":
      return "/src/assets/images/category_livestock_dairy_1797606303445.jpg";
    case "img_seeds_fertilizer":
      return "/src/assets/images/category_seeds_fertilizer_1797606302052.jpg";
    case "img_crop_wheat":
      return "/src/assets/images/kisan_hero_harvest_1797606302058.jpg";
  }
  switch (categoryId) {
    case "MACHINERY":
      return "/src/assets/images/category_tractor_machinery_1797606302024.jpg";
    case "SEEDS":
      return "/src/assets/images/category_seeds_fertilizer_1797606302052.jpg";
    case "LIVESTOCK":
      return "/src/assets/images/category_livestock_dairy_1797606303445.jpg";
    case "LAND":
      return "/src/assets/images/listing_farm_land_1797660063183.jpg";
    default:
      return "/src/assets/images/kisan_hero_harvest_1797606302058.jpg";
  }
}

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  languageCode,
  distanceKm,
  isSaved,
  onToggleSave,
  onOpenDetail,
}) => {
  const t = TRANSLATIONS[languageCode];
  const [imgError, setImgError] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);

  const hasCustomPhoto = !imgError && listing.photoUris.length > 0 && Boolean(listing.photoUris[0]);
  const primaryImage = hasCustomPhoto
    ? listing.photoUris[0]
    : getCategoryFallbackImage(listing.categoryId, listing.drawableKey);

  const displayTitle =
    languageCode === "en" ? listing.titleEn || listing.titleHi : listing.titleHi || listing.titleEn;

  const cleanPhone = listing.phone.replace(/\D/g, "").slice(-10);
  const isRent = listing.modeId === "RENT";
  const categoryLabel = t.categories[listing.categoryId] || listing.categoryId;
  const modeLabel = isRent ? (languageCode === "en" ? "Rent" : "किराया") : categoryLabel;
  const expiry = listing.isUserCreated ? getListingExpiryInfo(listing) : null;

  return (
    <article className="group bg-white rounded-xl border border-[#E5E2D7] overflow-hidden flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1B5E20]/40 hover:shadow-lg">
      <div
        onClick={() => onOpenDetail(listing)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenDetail(listing);
          }
        }}
        className="cursor-pointer flex-1 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B5E20]"
      >
        {/* Photo Container with resilient CSS fallback */}
        <div className="relative aspect-[4/3] bg-[#F0EDE4] overflow-hidden">
          {!fallbackError ? (
            <img
              src={primaryImage}
              alt={displayTitle}
              referrerPolicy="no-referrer"
              onError={() => {
                if (hasCustomPhoto) {
                  setImgError(true);
                } else {
                  setFallbackError(true);
                }
              }}
              className="w-full h-full object-cover transition-transform duration-200 hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#D7F0D9] to-[#F0EDE4] flex flex-col items-center justify-center p-3 text-center text-[#1B5E20]">
              <Sprout className="w-8 h-8 mb-1 opacity-75" />
              <span className="text-[11px] font-semibold line-clamp-2">{displayTitle}</span>
            </div>
          )}

          {/* Subtle scrim behind top save button for bright photos */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/25 to-transparent" />

          {/* Save Heart Button (44px tap zone visually compact) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(listing.listingId);
            }}
            aria-label={isSaved ? "Unsave listing" : "Save listing"}
            className="absolute top-1.5 right-1.5 w-9 h-9 rounded-full bg-white/95 hover:bg-white flex items-center justify-center shadow-sm transition-transform active:scale-95 cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${isSaved ? "fill-[#C62828] text-[#C62828]" : "text-[#1B2118]"}`}
            />
          </button>

          {listing.sold && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
              <span className="px-3 py-1 rounded-lg bg-[#C62828] text-white font-bold text-xs tracking-wide">
                {t.soldBadge}
              </span>
            </div>
          )}

          {/* Bottom overlays: Rent indicator + multi-photo count */}
          {isRent && !listing.sold && (
            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#E65100] text-white text-[10px] font-bold shadow-xs">
              {modeLabel}
            </span>
          )}
          {listing.photoUris.length > 1 && (
            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-semibold inline-flex items-center gap-1 tabular-nums">
              <Camera className="w-3 h-3" />
              {listing.photoUris.length}
            </span>
          )}
        </div>

        {/* Clean Metadata Hierarchy (no badge sandwich) */}
        <div className="p-3 sm:p-3.5 flex-1 flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-1.5">
            <div className="font-num text-base sm:text-lg font-bold text-[#1B5E20] leading-tight truncate">
              ₹{formatRupees(listing.priceRupees)}
            </div>
            <span className="text-[11px] font-semibold text-[#566052] truncate shrink-0 max-w-[48%]">
              {isRent ? (languageCode === "en" ? "Rent" : "किराया") : categoryLabel}
            </span>
          </div>

          {listing.priceUnitHi && (
            <div className="text-[11px] text-[#566052] truncate">{listing.priceUnitHi}</div>
          )}

          <h3 className="text-[13px] sm:text-sm font-semibold text-[#1B2118] line-clamp-2 leading-snug min-h-[2.35rem] pt-0.5">
            {displayTitle}
          </h3>

          <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#566052] mt-auto pt-1">
            <div className="flex items-center gap-1 min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#E65100] shrink-0" />
              <span className="truncate">
                {listing.village || listing.district || "भारत"}
                {distanceKm !== null ? ` · ${distanceKm} ${t.kmAway}` : ""}
              </span>
            </div>
            {expiry && (
              <span
                className={`shrink-0 font-semibold tabular-nums whitespace-nowrap ${
                  expiry.isExpired
                    ? "text-[#C62828]"
                    : expiry.isExpiringSoon
                    ? "text-[#E65100]"
                    : "text-[#1B5E20]/80"
                }`}
              >
                {expiry.isExpired
                  ? languageCode === "en"
                    ? "Expired"
                    : "समाप्त"
                  : languageCode === "en"
                  ? `${expiry.daysRemaining}d left`
                  : `${expiry.daysRemaining} दिन बाकी`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* OLX-style bottom hairline + crisp Call (#1565C0) & WhatsApp (#128C7E) actions */}
      <div className="px-2.5 sm:px-3 py-2 border-t border-[#F0EDE4] grid grid-cols-2 gap-1.5 bg-[#FDFCF8]">
        <a
          href={cleanPhone ? `tel:+91${cleanPhone}` : "#"}
          onClick={(e) => {
            if (!cleanPhone) e.preventDefault();
          }}
          className={`min-h-[38px] rounded-lg text-white text-xs font-semibold flex items-center justify-center gap-1 transition-all active:scale-[0.98] whitespace-nowrap ${
            cleanPhone
              ? "bg-[#1565C0] hover:bg-[#0D47A1]"
              : "bg-slate-300 cursor-not-allowed pointer-events-none"
          }`}
        >
          <Phone className="w-3.5 h-3.5 shrink-0" />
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
          className={`min-h-[38px] rounded-lg text-white text-xs font-semibold flex items-center justify-center gap-1 transition-all active:scale-[0.98] whitespace-nowrap ${
            cleanPhone
              ? "bg-[#128C7E] hover:bg-[#0E7065]"
              : "bg-slate-300 cursor-not-allowed pointer-events-none"
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
          <span>WA</span>
        </a>
      </div>
    </article>
  );
};

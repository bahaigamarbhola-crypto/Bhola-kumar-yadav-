import React, { useMemo, useState } from "react";
import { BadgeCheck, MapPin, MessageCircle, Phone } from "lucide-react";
import { SEEDS_AND_FERTILIZERS } from "../data/sampleData";
import { TRANSLATIONS } from "../i18n/translations";
import type { LanguageCode, Listing } from "../types";
import { calculateDistanceKm, formatRupees } from "../utils/fuzzySearch";
import { ListingCard } from "./ListingCard";

interface SeedsFertilizersViewProps {
  languageCode: LanguageCode;
  userLat: number | null;
  userLng: number | null;
  userSeedListings: Listing[];
  savedIds: Set<string>;
  onToggleSave: (listingId: string) => void;
  onOpenDetail: (listing: Listing) => void;
  onPostSeedAd: () => void;
}

const FILTER_TYPES = [
  { key: "सभी", labelEn: "All" },
  { key: "खाद", labelEn: "Fertilizer" },
  { key: "बीज", labelEn: "Seeds" },
  { key: "दवाई", labelEn: "Pesticide" },
];

export const SeedsFertilizersView: React.FC<SeedsFertilizersViewProps> = ({
  languageCode,
  userLat,
  userLng,
  userSeedListings,
  savedIds,
  onToggleSave,
  onOpenDetail,
  onPostSeedAd,
}) => {
  const t = TRANSLATIONS[languageCode];
  const [selectedType, setSelectedType] = useState("सभी");

  const sortedShopItems = useMemo(() => {
    return SEEDS_AND_FERTILIZERS.filter((item) => {
      if (selectedType === "सभी") return true;
      return item.typeHi.includes(selectedType);
    }).sort((a, b) => {
      const dA = calculateDistanceKm(userLat, userLng, a.latitude, a.longitude) ?? 9999;
      const dB = calculateDistanceKm(userLat, userLng, b.latitude, b.longitude) ?? 9999;
      return dA - dB;
    });
  }, [selectedType, userLat, userLng]);

  return (
    <div className="space-y-4">
      {/* Compact Hero Banner with Thumbnail side-by-side so prices sit above the fold */}
      <div className="rounded-2xl overflow-hidden bg-[#1B5E20] text-white grid grid-cols-1 sm:grid-cols-[1fr_220px] items-stretch">
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
              {languageCode === "en"
                ? "Certified Seeds & Fertilizers"
                : "प्रमाणित खाद, बीज और दवाइयाँ"}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-1 max-w-xl">
              {languageCode === "en"
                ? "Latest government & market rates at nearby Krishi Seva Kendras"
                : "आस-पास की कृषि सेवा केंद्र दुकानों के ताज़ा सरकारी व बाज़ार रेट"}
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={onPostSeedAd}
              className="min-h-[42px] px-4 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors"
            >
              {languageCode === "en" ? "+ Sell Seed / Fertilizer" : "+ बीज / खाद बेचें"}
            </button>
          </div>
        </div>
        <div className="hidden sm:block relative bg-[#144618]">
          <img
            src="/src/assets/images/category_seeds_fertilizer_1797606302052.jpg"
            alt={languageCode === "en" ? "Certified Seeds & Fertilizers" : "प्रमाणित बीज और खाद"}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Interactive Filter Segmented Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {FILTER_TYPES.map((ft) => {
          const active = selectedType === ft.key;
          return (
            <button
              key={ft.key}
              type="button"
              onClick={() => setSelectedType(ft.key)}
              className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? "bg-[#1B5E20] text-white border-[#1B5E20]"
                  : "bg-white text-[#1B2118] border-[#D5D1C5] hover:bg-[#F0EDE4]"
              }`}
            >
              {languageCode === "en" ? ft.labelEn : ft.key}
            </button>
          );
        })}
        <span className="ml-auto text-xs text-[#566052] whitespace-nowrap shrink-0 tabular-nums pl-2">
          {sortedShopItems.length + userSeedListings.length}{" "}
          {languageCode === "en" ? "items" : "उत्पाद"}
        </span>
      </div>

      {/* Certified Shop Items Grid (only if real data exists) */}
      {sortedShopItems.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {sortedShopItems.map((item) => {
            const distKm = calculateDistanceKm(userLat, userLng, item.latitude, item.longitude);
            const cleanPhone = item.phone.replace(/\D/g, "").slice(-10);
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#E5E2D7] p-4 flex flex-col justify-between gap-3.5 transition-all hover:border-[#1B5E20]/35 hover:shadow-sm"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1B5E20] truncate">
                      {item.certified && <BadgeCheck className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate">
                        {item.brand} · {item.typeHi}
                      </span>
                    </span>
                    <span
                      className={`font-semibold whitespace-nowrap shrink-0 ${
                        item.inStock ? "text-[#1B5E20]" : "text-[#C62828]"
                      }`}
                    >
                      {item.inStock
                        ? languageCode === "en"
                          ? "In Stock"
                          : "उपलब्ध"
                        : languageCode === "en"
                        ? "Out of Stock"
                        : "स्टॉक खत्म"}
                    </span>
                  </div>

                  <h3 className="text-[15px] sm:text-base font-bold text-[#1B2118] leading-snug">
                    {languageCode === "en" ? item.nameEn : item.nameHi}
                  </h3>

                  <div className="font-num text-xl font-bold text-[#1B5E20]">
                    ₹{formatRupees(item.priceRupees)}{" "}
                    <span className="text-xs font-medium text-[#566052]">· {item.unitHi}</span>
                  </div>

                  <div className="flex items-start gap-1.5 text-xs text-[#566052] pt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#E65100] shrink-0 mt-0.5" />
                    <span>
                      {item.shopNameHi} ({item.village})
                      {distKm !== null ? ` · ${distKm} ${t.kmAway}` : ""}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    href={`tel:+91${cleanPhone}`}
                    className="min-h-[44px] rounded-xl bg-[#1565C0] hover:bg-[#0D47A1] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{languageCode === "en" ? "Call" : "कॉल करें"}</span>
                  </a>
                  <a
                    href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
                      `नमस्ते, मुझे '${item.nameHi}' के बारे में जानकारी चाहिए।`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] rounded-xl bg-[#128C7E] hover:bg-[#0E7065] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* User-posted SEEDS listings from Firestore */}
      {userSeedListings.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-[#1B2118]">
            {languageCode === "en"
              ? "Farmer Listings (Seeds & Fertilizers)"
              : "किसानों द्वारा डाले गए खाद-बीज विज्ञापन"}
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {userSeedListings.map((item) => (
              <ListingCard
                key={item.listingId}
                listing={item}
                languageCode={languageCode}
                distanceKm={calculateDistanceKm(userLat, userLng, item.latitude, item.longitude)}
                isSaved={savedIds.has(item.listingId)}
                onToggleSave={onToggleSave}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        </div>
      ) : (
        sortedShopItems.length === 0 && (
          <div className="bg-white rounded-2xl border border-[#E5E2D7] p-10 text-center space-y-3">
            <h3 className="text-base font-bold text-[#1B2118]">
              {languageCode === "en"
                ? "No seeds or fertilizer listings yet"
                : "अभी कोई खाद, बीज या दवाई का विज्ञापन नहीं है"}
            </h3>
            <p className="text-xs sm:text-sm text-[#566052] max-w-md mx-auto">
              {languageCode === "en"
                ? "All demo items have been removed. Post the first real seed, fertilizer, or pesticide listing for farmers in your area."
                : "सभी डेमो खाद-बीज हटा दिए गए हैं। अपने क्षेत्र के किसानों के लिए पहला असली खाद, बीज या दवाई का विज्ञापन डालें।"}
            </p>
            <button
              type="button"
              onClick={onPostSeedAd}
              className="min-h-[44px] px-5 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white text-sm font-bold cursor-pointer transition-colors"
            >
              {languageCode === "en" ? "+ Sell Seed / Fertilizer" : "+ खाद / बीज बेचें"}
            </button>
          </div>
        )
      )}
    </div>
  );
};

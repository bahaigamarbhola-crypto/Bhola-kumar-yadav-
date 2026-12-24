import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import type { LanguageCode } from "../types";
import { formatRupees } from "../utils/fuzzySearch";

export interface MandiRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  arrivalDate: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
}

interface MandiApiResponse {
  configured: boolean;
  scope: "district" | "state" | "nearby" | "india" | "unconfigured" | "error";
  requestedState?: string;
  requestedDistrict?: string;
  matchedLocation?: string;
  updatedDate?: string;
  arrivalDate?: string;
  records: MandiRecord[];
  stale?: boolean;
  rateLimited?: boolean;
  retryAfterSec?: number;
  message?: string;
  error?: string;
}

interface MandiBhavBarProps {
  languageCode: LanguageCode;
  selectedState: string;
  selectedDistrict: string;
  onChangeLocation: () => void;
}

const COMMODITY_HI_MAP: Record<string, string> = {
  wheat: "गेहूँ",
  paddy: "धान",
  rice: "चावल",
  potato: "आलू",
  onion: "प्याज",
  tomato: "टमाटर",
  brinjal: "बैंगन",
  bhindi: "भिंडी",
  cauliflower: "फूलगोभी",
  cabbage: "पत्तागोभी",
  mustard: "सरसों",
  maize: "मक्का",
  "green chilli": "हरी मिर्च",
  chilli: "मिर्च",
  ginger: "अदरक",
  garlic: "लहसुन",
  banana: "केला",
  apple: "सेब",
  "bottle gourd": "लौकी",
  "bitter gourd": "करेला",
  "ridge gourd": "तोरई",
  pumpkin: "कद्दू",
  peas: "मटर",
  carrot: "गाजर",
  radish: "मूली",
  spinach: "पालक",
  coriander: "धनिया",
  lemon: "नींबू",
  papaya: "पपीता",
  guava: "अमरूद",
  orange: "संतरा",
  mango: "आम",
  arhar: "अरहर / तूर",
  tur: "अरहर / तूर",
  gram: "चना",
  chana: "चना",
  lentil: "मसूर",
  moong: "मूँग",
  urad: "उड़द",
  soyabean: "सोयाबीन",
  groundnut: "मूँगफली",
  sugarcane: "गन्ना",
  turmeric: "हल्दी",
  cucumber: "खीरा",
  capsicum: "शिमला मिर्च",
  beetroot: "चुकंदर",
  cucumbar: "खीरा",
  point: "परवल",
  pointed: "परवल",
  "sweet potato": "शकरकंद",
};

function getHindiCommodityName(englishName: string): string {
  const lower = englishName.toLowerCase();
  for (const [key, hi] of Object.entries(COMMODITY_HI_MAP)) {
    if (lower.includes(key)) return hi;
  }
  return englishName;
}

export const MandiBhavBar: React.FC<MandiBhavBarProps> = ({
  languageCode,
  selectedState,
  selectedDistrict,
  onChangeLocation,
}) => {
  const [data, setData] = useState<MandiApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFullModal, setShowFullModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchRates = useCallback(
    async (isManual = false, signal?: AbortSignal) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedState) params.set("state", selectedState);
        if (selectedDistrict) params.set("district", selectedDistrict);
        const res = await fetch(`/api/mandi/prices?${params.toString()}`, { signal });
        const json = (await res.json()) as MandiApiResponse;
        if (!signal?.aborted) {
          setData(json);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        if (!signal?.aborted) {
          setData({
            configured: true,
            scope: "error",
            records: [],
          });
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [selectedState, selectedDistrict]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchRates(false, controller.signal);
    return () => controller.abort();
  }, [fetchRates]);

  useEffect(() => {
    if (!showFullModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowFullModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showFullModal]);

  const scopeLabel = useMemo(() => {
    if (!data) return "";
    if (data.scope === "district") {
      return languageCode === "en"
        ? `Live · ${data.matchedLocation}`
        : `लाइव · ${selectedDistrict || data.matchedLocation}`;
    }
    if (data.scope === "state") {
      return languageCode === "en"
        ? `${data.matchedLocation} State Rates`
        : `${selectedState || data.matchedLocation} मंडी भाव`;
    }
    if (data.scope === "nearby") {
      return languageCode === "en"
        ? `Nearby: ${data.matchedLocation} (no report today in ${selectedState})`
        : `पड़ोसी मंडी (${data.matchedLocation}) — आज ${selectedState} से रिपोर्ट नहीं`;
    }
    if (data.scope === "india") {
      return languageCode === "en"
        ? "National Live APMC Rates"
        : "देश की ताज़ा मंडी दरें";
    }
    return "";
  }, [data, languageCode, selectedDistrict, selectedState]);

  const filteredModalRecords = useMemo(() => {
    const records = data?.records ?? [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const hi = getHindiCommodityName(r.commodity).toLowerCase();
      return (
        r.commodity.toLowerCase().includes(q) ||
        hi.includes(q) ||
        r.market.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q) ||
        r.variety.toLowerCase().includes(q)
      );
    });
  }, [data?.records, searchTerm]);

  const previewRecords = (data?.records ?? []).slice(0, 10);

  return (
    <>
      <section
        aria-label={languageCode === "en" ? "Live Mandi Rates" : "लाइव मंडी भाव"}
        className="rounded-2xl bg-[#0B331B] border border-[#14532D] text-white p-3.5 sm:p-5 space-y-3"
      >
        {/* Header row */}
        <div className="flex items-start sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-[#FFD54F] shrink-0" />
              <h2 className="text-sm sm:text-base font-bold leading-tight">
                {languageCode === "en" ? "Today's Live Mandi Bhav" : "आज का लाइव मंडी भाव"}
              </h2>
              {data?.arrivalDate && (
                <span className="text-[11px] font-medium text-[#FFD54F] tabular-nums">
                  · {data.arrivalDate}
                  {data.stale
                    ? languageCode === "en"
                      ? " (cached)"
                      : " (सहेजा गया)"
                    : ""}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-white/85 mt-0.5 truncate">
              <MapPin className="w-3 h-3 text-[#FFD54F] shrink-0" />
              <span className="truncate">
                {loading
                  ? languageCode === "en"
                    ? `Fetching rates for ${[selectedDistrict, selectedState].filter(Boolean).join(", ") || "India"}...`
                    : `${[selectedDistrict, selectedState].filter(Boolean).join(", ") || "भारत"} का ताज़ा भाव ला रहे हैं...`
                  : scopeLabel ||
                    [selectedDistrict, selectedState].filter(Boolean).join(", ") ||
                    "Agmarknet"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void fetchRates(true)}
              disabled={refreshing || loading}
              aria-label={languageCode === "en" ? "Refresh mandi rates" : "भाव ताज़ा करें"}
              className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            {data?.configured && (data.records?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => setShowFullModal(true)}
                className="min-h-[32px] px-2.5 rounded-lg bg-[#FF8F00] hover:bg-[#F57C00] text-white text-[11px] font-bold inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <span>{languageCode === "en" ? "All Rates" : "सभी भाव"}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Content strip */}
        {loading ? (
          <div className="flex items-center gap-2 py-2.5 text-xs text-white/90">
            <Loader2 className="w-4 h-4 animate-spin text-[#FFD54F]" />
            <span>
              {languageCode === "en"
                ? "Connecting to official Agmarknet market prices..."
                : "सरकारी Agmarknet मंडी पोर्टल से भाव जुड़ रहे हैं..."}
            </span>
          </div>
        ) : data?.scope === "unconfigured" ? (
          <div className="rounded-xl bg-white/10 px-3 py-2.5 text-xs text-white/95 leading-relaxed">
            {languageCode === "en"
              ? "Add your data.gov.in key as MANDI_API_KEY in Settings → Secrets to turn on live district Mandi rates."
              : "लाइव मंडी भाव चालू करने के लिए Settings → Secrets में MANDI_API_KEY जोड़ें।"}
          </div>
        ) : data?.scope === "error" || (data?.records?.length ?? 0) === 0 ? (
          <div className="rounded-xl bg-white/10 px-3 py-2.5 text-xs text-white/95 flex items-center justify-between gap-2 flex-wrap">
            <span>
              {data?.rateLimited
                ? languageCode === "en"
                  ? `Agmarknet server is busy right now. Please retry in ~${data.retryAfterSec ?? 60}s.`
                  : `सरकारी मंडी सर्वर अभी व्यस्त है। कृपया ~${data.retryAfterSec ?? 60} सेकंड बाद फिर प्रयास करें।`
                : data?.error ||
                  (languageCode === "en"
                    ? "No live rates reported right now."
                    : "अभी इस मंडी का नया भाव उपलब्ध नहीं है।")}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void fetchRates(true)}
                className="underline font-bold text-[#FFD54F] whitespace-nowrap cursor-pointer"
              >
                {languageCode === "en" ? "Retry" : "फिर कोशिश करें"}
              </button>
              <button
                type="button"
                onClick={onChangeLocation}
                className="underline font-bold text-white/90 whitespace-nowrap cursor-pointer"
              >
                {languageCode === "en" ? "Change location" : "लोकेशन बदलें"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            {previewRecords.map((item, idx) => {
              const displayCrop =
                languageCode === "en" ? item.commodity : getHindiCommodityName(item.commodity);
              const span = Math.max(1, item.maxPrice - item.minPrice);
              const pct =
                item.maxPrice > item.minPrice
                  ? Math.min(100, Math.max(0, Math.round(((item.modalPrice - item.minPrice) / span) * 100)))
                  : 50;
              return (
                <div
                  key={`${item.market}-${item.commodity}-${idx}`}
                  className="text-left min-w-[172px] max-w-[196px] shrink-0 rounded-xl bg-white text-[#161C15] p-3 hover:bg-[#FAFDFB] transition-all flex flex-col justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm(item.commodity);
                      setShowFullModal(true);
                    }}
                    className="text-left cursor-pointer space-y-1.5 w-full"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[#161C15] truncate">{displayCrop}</div>
                      <div className="text-[11px] text-[#535D50] truncate">
                        {item.market.replace(/\s*APMC$/i, "")} · {item.district}
                      </div>
                    </div>
                    <div>
                      <div className="font-num text-base font-bold text-[#14532D] leading-tight">
                        ₹{formatRupees(item.modalPrice)}
                        <span className="text-[10px] font-medium text-[#535D50] ml-0.5">
                          /{languageCode === "en" ? "qtl" : "क्विं."}
                        </span>
                      </div>
                      {/* Visual min-modal-max position bar */}
                      <div className="mt-1.5 space-y-1">
                        <div className="relative h-1.5 rounded-full bg-[#EFEFEA] overflow-hidden">
                          <div
                            className="absolute inset-y-0 left-0 bg-[#14532D]/80 rounded-full"
                            style={{ width: `${Math.max(12, pct)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-[#535D50] font-num">
                          <span>₹{formatRupees(item.minPrice)}</span>
                          <span>₹{formatRupees(item.maxPrice)}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Full Live Mandi Bhav Modal */}
      {showFullModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5"
          onClick={() => setShowFullModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label={languageCode === "en" ? "Live Mandi Rates" : "लाइव मंडी भाव"}
        >
          <div
            className="bg-[#FAF8F2] rounded-t-3xl sm:rounded-3xl border border-[#E5E2D7] shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#0F3D14] to-[#004D40] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#FFD54F] shrink-0" />
                  <h3 className="text-base sm:text-lg font-bold truncate">
                    {languageCode === "en" ? "Live Mandi Rates (Agmarknet)" : "आज का पूरा लाइव मंडी भाव"}
                  </h3>
                </div>
                <p className="text-xs text-white/85 truncate mt-0.5">
                  {scopeLabel}
                  {data?.arrivalDate ? ` · ${data.arrivalDate}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFullModal(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search & Location Change Bar */}
            <div className="bg-white border-b border-[#E5E2D7] px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
              <div className="flex-1 flex items-center gap-2 rounded-xl border border-[#D5D1C5] bg-[#FAF8F2] px-3 min-h-[42px]">
                <Search className="w-4 h-4 text-[#566052] shrink-0" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    languageCode === "en"
                      ? "Search crop or mandi (e.g. Wheat, Potato, Bhagalpur)..."
                      : "फसल या मंडी खोजें (जैसे: गेहूँ, आलू, बैंगन, प्याज)..."
                  }
                  className="flex-1 bg-transparent text-sm text-[#1B2118] outline-none min-w-0"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="p-1 text-[#566052] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowFullModal(false);
                    onChangeLocation();
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl border border-[#E65100]/40 bg-[#FFF3E0] hover:bg-[#FFE0B2] text-[#E65100] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{languageCode === "en" ? "Change District" : "ज़िला बदलें"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void fetchRates(true)}
                  disabled={refreshing}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#1B5E20] hover:bg-[#144618] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                  <span>{languageCode === "en" ? "Refresh" : "ताज़ा करें"}</span>
                </button>
              </div>
            </div>

            {/* Records list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {filteredModalRecords.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E5E2D7] p-8 text-center text-sm text-[#566052]">
                  {languageCode === "en"
                    ? "No matching commodity found."
                    : "इस नाम की कोई फसल अभी मंडी सूची में नहीं मिली।"}
                </div>
              ) : (
                filteredModalRecords.map((r, i) => {
                  const hiName = getHindiCommodityName(r.commodity);
                  const showEnglishSub = languageCode !== "en" && hiName !== r.commodity;
                  return (
                    <div
                      key={`${r.market}-${r.commodity}-${r.variety}-${i}`}
                      className="bg-white rounded-xl border border-[#E5E2D7] px-3.5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-[#1B2118] truncate">
                          {languageCode === "en" ? r.commodity : hiName}
                          {showEnglishSub && (
                            <span className="ml-1.5 text-xs font-normal text-[#566052]">
                              ({r.commodity})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#566052] truncate mt-0.5">
                          {r.market} · {r.district}, {r.state}
                        </div>
                        {(r.variety || r.grade) && (
                          <div className="text-[11px] text-[#566052]/80 truncate">
                            {[r.variety, r.grade].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <div className="font-num text-base font-bold text-[#14532D]">
                          ₹{formatRupees(r.modalPrice)}
                          <span className="text-[11px] font-medium text-[#535D50] ml-0.5">
                            /{languageCode === "en" ? "qtl" : "क्विं."}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#535D50] font-num">
                          ₹{formatRupees(r.minPrice)} – ₹{formatRupees(r.maxPrice)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <p className="text-[11px] text-[#566052] text-center pt-2">
                {languageCode === "en"
                  ? "Source: Government of India — Agmarknet / data.gov.in (prices in ₹ per quintal / 100 kg)."
                  : "स्रोत: भारत सरकार — Agmarknet / data.gov.in (सभी भाव ₹ प्रति क्विंटल / 100 किलो में)।"}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

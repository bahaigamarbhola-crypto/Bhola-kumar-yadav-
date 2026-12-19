import React, { useState } from "react";
import { Loader2, Send, Sparkles, X } from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import type { LanguageCode, Listing } from "../types";
import { formatRupees } from "../utils/fuzzySearch";

interface AskAiModalProps {
  languageCode: LanguageCode;
  initialQuery?: string;
  approvedListings: Listing[];
  onClose: () => void;
  onSelectListing: (listing: Listing) => void;
  onApplySearch: (correctedQuery: string, keywords: string[]) => void;
}

export const AskAiModal: React.FC<AskAiModalProps> = ({
  languageCode,
  initialQuery = "",
  approvedListings,
  onClose,
  onSelectListing,
  onApplySearch,
}) => {
  const t = TRANSLATIONS[languageCode];

  const [queryText, setQueryText] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [matchedListings, setMatchedListings] = useState<Listing[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const summary = approvedListings.slice(0, 30).map((item) => ({
        id: item.listingId,
        titleHi: item.titleHi,
        titleEn: item.titleEn,
        categoryId: item.categoryId,
        priceRupees: item.priceRupees,
        village: item.village,
        district: item.district,
      }));
      const res = await fetch("/api/ai/search-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: queryText.trim(),
          languageCode,
          mode: "ASK_AI",
          listingsSummary: summary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI unavailable");
      setAnswer(data.answer || "");
      const matchedIds = new Set<string>(Array.isArray(data.matchedListingIds) ? data.matchedListingIds : []);
      setMatchedListings(approvedListings.filter((l) => matchedIds.has(l.listingId)));
      if (data.correctedQuery) {
        onApplySearch(data.correctedQuery, Array.isArray(data.keywords) ? data.keywords : []);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "AI उत्तर प्राप्त नहीं हो सका।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-[#DCE5D5] shadow-2xl max-w-xl w-full overflow-hidden">
        <div className="bg-[#1B5E20] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FFB74D]" />
            <h3 className="text-base sm:text-lg font-bold">{t.askAiBtn} — किसान सहायक</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleAsk} className="flex gap-2">
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="पूछें: जैसे '45 HP ट्रैक्टर या मुर्रा भैंस किस भाव मिल रही है?'"
              className="flex-1 px-4 py-3 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
            />
            <button
              type="submit"
              disabled={loading || !queryText.trim()}
              className="min-w-[48px] min-h-[48px] px-4 rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:opacity-50 text-white flex items-center justify-center cursor-pointer"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          {answer && (
            <div className="rounded-2xl bg-[#F4F9F2] border border-[#C8E6C9] p-4 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {answer}
            </div>
          )}

          {matchedListings.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-600">बाज़ार में संबंधित विज्ञापन:</div>
              {matchedListings.map((item) => (
                <button
                  key={item.listingId}
                  type="button"
                  onClick={() => {
                    onSelectListing(item);
                    onClose();
                  }}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#1B5E20] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">
                      {languageCode === "en" ? item.titleEn || item.titleHi : item.titleHi}
                    </div>
                    <div className="text-xs text-slate-500">
                      {[item.village, item.district].filter(Boolean).join(", ")}
                    </div>
                  </div>
                  <div className="font-bold text-sm text-[#1B5E20] shrink-0 tabular-nums">
                    ₹ {formatRupees(item.priceRupees)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

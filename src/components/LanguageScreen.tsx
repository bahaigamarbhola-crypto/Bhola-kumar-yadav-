import React from "react";
import { ArrowRight, CheckCircle2, Globe } from "lucide-react";
import { LANGUAGE_OPTIONS, TRANSLATIONS } from "../i18n/translations";
import type { LanguageCode } from "../types";

interface LanguageScreenProps {
  selectedLanguage: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  onContinue: () => void;
}

export const LanguageScreen: React.FC<LanguageScreenProps> = ({
  selectedLanguage,
  onSelectLanguage,
  onContinue,
}) => {
  const t = TRANSLATIONS[selectedLanguage];

  return (
    <div className="min-h-screen bg-[#FAF8F2] flex flex-col justify-center p-4 sm:p-8">
      <div className="max-w-lg w-full mx-auto space-y-6">
        {/* Android-exact gradient logo header card */}
        <div className="rounded-3xl bg-gradient-to-br from-[#1B5E20] to-[#00695C] text-white p-6 text-center shadow-sm">
          <img
            src="/src/assets/images/kisan_brand_logo_1797660063704.jpg"
            alt="Smart Kisan Bazaar"
            className="w-20 h-20 rounded-2xl object-cover mx-auto mb-3 bg-white p-1 shadow-md"
          />
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">स्मार्ट किसान बाज़ार</h1>
          <p className="text-sm text-white/90 mt-1">
            गाँव का अपना बाज़ार + AI फसल और पशु डॉक्टर
          </p>
        </div>

        <div className="flex items-center gap-2 text-[#1B5E20] px-1">
          <Globe className="w-5 h-5" />
          <h2 className="text-lg font-bold text-[#1B2118]">अपनी भाषा चुनें / Choose Language</h2>
        </div>

        {/* Android-exact stacked language cards */}
        <div className="space-y-3">
          {LANGUAGE_OPTIONS.map((lang) => {
            const active = selectedLanguage === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => onSelectLanguage(lang.code)}
                className={`w-full text-left px-5 py-4 rounded-[18px] bg-white flex items-center justify-between gap-3 transition-all cursor-pointer shadow-[0_1px_4px_rgba(27,33,24,0.06)] ${
                  active
                    ? "border-2 border-[#1B5E20] ring-2 ring-[#1B5E20]/15"
                    : "border border-[#D5D1C5] hover:border-[#2E7D32]"
                }`}
              >
                <div>
                  <div className="text-xl font-bold text-[#1B5E20]">{lang.nativeName}</div>
                  <div className="text-xs sm:text-sm text-[#566052] mt-0.5">{lang.sample}</div>
                </div>
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    active ? "bg-[#D7F0D9] text-[#1B5E20]" : "bg-[#F0EDE4] text-[#566052]/50"
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="w-full min-h-[54px] rounded-[14px] bg-[#E65100] hover:bg-[#CC4700] text-white font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
        >
          <span>{t.continueBtn}</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from "react";
import { CheckCircle2, Loader2, LocateFixed, MapPin, X } from "lucide-react";
import {
  DISTRICT_BLOCKS_SAMPLE,
  findDistrictCoordinates,
  geocodeLocationWithOsm,
  INDIA_STATES,
  resolveCanonicalStateName,
  reverseGeocodeWithOsm,
} from "../data/indiaLocations";
import { TRANSLATIONS } from "../i18n/translations";
import type { LanguageCode, UserProfile } from "../types";

interface LocationSetupModalProps {
  languageCode: LanguageCode;
  initialProfile: Partial<UserProfile>;
  canDismiss: boolean;
  onClose: () => void;
  onSave: (data: {
    farmerName: string;
    phone: string;
    state: string;
    district: string;
    block: string;
    panchayat: string;
    village: string;
    latitude: number | null;
    longitude: number | null;
  }) => Promise<void>;
}

export const LocationSetupModal: React.FC<LocationSetupModalProps> = ({
  languageCode,
  initialProfile,
  canDismiss,
  onClose,
  onSave,
}) => {
  const t = TRANSLATIONS[languageCode];

  const [farmerName, setFarmerName] = useState(initialProfile.farmerName || "");
  const [phone, setPhone] = useState(
    (initialProfile.phone || "").replace(/^\+91/, "")
  );
  const [stateName, setStateName] = useState(
    initialProfile.state ? resolveCanonicalStateName(initialProfile.state) : "Jharkhand"
  );
  const [district, setDistrict] = useState(initialProfile.district || "");
  const [block, setBlock] = useState(initialProfile.block || "");
  const [panchayat, setPanchayat] = useState(initialProfile.panchayat || "");
  const [village, setVillage] = useState(initialProfile.village || "");
  const [latitude, setLatitude] = useState<number | null>(initialProfile.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(initialProfile.longitude ?? null);

  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const districtOptions = useMemo(() => {
    const found = INDIA_STATES.find((s) => s.name === stateName);
    return found ? found.districts : [];
  }, [stateName]);

  const blockSuggestions = useMemo(() => {
    return DISTRICT_BLOCKS_SAMPLE[district] || [];
  }, [district]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus("error");
      return;
    }
    setGpsStatus("loading");
    setErrorMsg("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        const geo = await reverseGeocodeWithOsm(lat, lng);
        if (geo.state) setStateName(geo.state);
        if (geo.district) setDistrict(geo.district);
        if (geo.block) setBlock(geo.block);
        if (geo.panchayat) setPanchayat(geo.panchayat);
        if (geo.village) setVillage(geo.village);
        setGpsStatus("success");
      },
      () => {
        setGpsStatus("error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stateName.trim() || !district.trim() || !village.trim()) {
      setErrorMsg("कृपया राज्य, ज़िला और गाँव का नाम भरें।");
      return;
    }
    setErrorMsg("");
    setSaving(true);
    try {
      const hasManualCoords =
        latitude !== null && longitude !== null && !(latitude === 0 && longitude === 0);
      let coords = hasManualCoords
        ? { lat: latitude as number, lng: longitude as number }
        : findDistrictCoordinates(district.trim(), stateName.trim());
      if (!hasManualCoords) {
        const geocoded = await geocodeLocationWithOsm(
          village.trim(),
          block.trim(),
          district.trim(),
          stateName.trim()
        );
        if (geocoded) coords = geocoded;
      }
      await onSave({
        farmerName: farmerName.trim() || "किसान भाई",
        phone: phone.trim(),
        state: stateName.trim(),
        district: district.trim(),
        block: block.trim(),
        panchayat: panchayat.trim(),
        village: village.trim(),
        latitude: coords.lat,
        longitude: coords.lng,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save location.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      onClick={() => {
        if (canDismiss) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t.locationSetupTitle}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl border border-[#E5E2D7] shadow-xl max-w-xl w-full max-h-[92vh] sm:my-auto overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#1B5E20] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-[#FFB74D]" />
            <div>
              <h2 className="text-base sm:text-lg font-bold">{t.locationSetupTitle}</h2>
              <p className="text-xs text-white/85">{t.locationSetupSubtitle}</p>
            </div>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* GPS Box */}
          <div className="rounded-2xl border border-[#A5D6A7] bg-[#E8F5E9] p-4">
            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsStatus === "loading"}
              className="w-full min-h-[46px] rounded-xl bg-[#1B5E20] hover:bg-[#144618] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {gpsStatus === "loading" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
              <span>{gpsStatus === "loading" ? t.gpsFetching : t.useGpsBtn}</span>
            </button>
            {gpsStatus === "success" && (
              <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#1B5E20]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {t.gpsSuccess} ({latitude?.toFixed(4)}, {longitude?.toFixed(4)})
                </span>
              </div>
            )}
            {gpsStatus === "error" && (
              <p className="mt-2 text-xs text-amber-800">{t.gpsError}</p>
            )}
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.farmerNameLabel}
              </label>
              <input
                type="text"
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder="जैसे: रामकिशन यादव"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] focus:ring-2 focus:ring-[#1B5E20]/20 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.phoneLabel}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="9876543210"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] focus:ring-2 focus:ring-[#1B5E20]/20 text-sm tabular-nums outline-none"
              />
            </div>
          </div>

          {/* State -> District -> Block -> Panchayat -> Village */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.stateLabel} *
              </label>
              <select
                value={stateName}
                onChange={(e) => {
                  setStateName(e.target.value);
                  setDistrict("");
                  setBlock("");
                  setLatitude(null);
                  setLongitude(null);
                  setGpsStatus("idle");
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm bg-white outline-none"
              >
                {INDIA_STATES.map((st) => (
                  <option key={st.name} value={st.name}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.districtLabel} *
              </label>
              <input
                list="district-options-list"
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setLatitude(null);
                  setLongitude(null);
                  setGpsStatus("idle");
                }}
                placeholder={t.selectOrTypeHint}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
              <datalist id="district-options-list">
                {districtOptions.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.blockLabel}
              </label>
              <input
                list="block-options-list"
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                placeholder={t.selectOrTypeHint}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
              <datalist id="block-options-list">
                {blockSuggestions.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.panchayatLabel}
              </label>
              <input
                type="text"
                value={panchayat}
                onChange={(e) => setPanchayat(e.target.value)}
                placeholder={t.panchayatLabel}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.villageLabel} *
              </label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder={t.villageLabel}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#1B5E20] text-sm outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{t.saveLocationBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

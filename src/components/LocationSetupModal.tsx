import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from "lucide-react";
import {
  DISTRICT_BLOCKS_SAMPLE,
  findBlockCoordinates,
  findDistrictCoordinates,
  geocodeLocationWithOsm,
  getPanchayatOptions,
  getVillageOptions,
  INDIA_STATES,
  type LocationCandidate,
  resolveCanonicalStateName,
  reverseGeocodeWithOsm,
  searchLocalRuralDirectory,
  searchLocationsApi,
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

type CoordPrecision = "exact" | "panchayat" | "block" | "district" | "none";

const PRECISION_RANK: Record<LocationCandidate["precision"], number> = {
  village: 4,
  panchayat: 3,
  block: 2,
  district: 1,
  state: 0,
};

function mergeCandidates(
  localHits: LocationCandidate[],
  remoteHits: LocationCandidate[]
): LocationCandidate[] {
  const merged: LocationCandidate[] = [];
  const push = (item: LocationCandidate) => {
    const dup = merged.some(
      (ex) =>
        ex.id === item.id ||
        (ex.village.toLowerCase() === item.village.toLowerCase() &&
          ex.panchayat.toLowerCase() === item.panchayat.toLowerCase() &&
          ex.block.toLowerCase() === item.block.toLowerCase() &&
          ex.district.toLowerCase() === item.district.toLowerCase() &&
          Math.abs(ex.lat - item.lat) < 0.01 &&
          Math.abs(ex.lng - item.lng) < 0.01)
    );
    if (!dup) merged.push(item);
  };
  for (const h of localHits) push(h);
  for (const h of remoteHits) push(h);
  return merged.slice(0, 8);
}

export const LocationSetupModal: React.FC<LocationSetupModalProps> = ({
  languageCode,
  initialProfile,
  canDismiss,
  onClose,
  onSave,
}) => {
  const t = TRANSLATIONS[languageCode];
  const isEn = languageCode === "en";

  const [farmerName, setFarmerName] = useState(initialProfile.farmerName || "");
  const [phone, setPhone] = useState(
    (initialProfile.phone || "").replace(/^\+91/, "")
  );

  const [stateName, setStateName] = useState(
    initialProfile.state
      ? resolveCanonicalStateName(initialProfile.state)
      : "Jharkhand"
  );
  const [district, setDistrict] = useState(initialProfile.district || "");
  const [block, setBlock] = useState(initialProfile.block || "");
  const [panchayat, setPanchayat] = useState(initialProfile.panchayat || "");
  const [village, setVillage] = useState(initialProfile.village || "");

  const [latitude, setLatitude] = useState<number | null>(
    initialProfile.latitude ?? null
  );
  const [longitude, setLongitude] = useState<number | null>(
    initialProfile.longitude ?? null
  );
  const [coordPrecision, setCoordPrecision] = useState<CoordPrecision>(
    initialProfile.latitude && initialProfile.longitude ? "exact" : "none"
  );
  const [matchedSourceLabel, setMatchedSourceLabel] = useState("");

  // Quick Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<LocationCandidate[]>([]);
  const [searchAttempted, setSearchAttempted] = useState(false);
  const searchSeqRef = useRef(0);

  // Manual verify state
  const [verifying, setVerifying] = useState(false);
  const [verifyMatches, setVerifyMatches] = useState<LocationCandidate[]>([]);
  const [verifyNote, setVerifyNote] = useState("");

  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [gpsNote, setGpsNote] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Cascading lists derived from current selection
  const districtOptions = useMemo(() => {
    const found = INDIA_STATES.find((s) => s.name === stateName);
    return found ? found.districts : [];
  }, [stateName]);

  const blockSuggestions = useMemo(() => {
    if (!district) return [];
    const matchKey = Object.keys(DISTRICT_BLOCKS_SAMPLE).find(
      (k) => k.toLowerCase() === district.trim().toLowerCase()
    );
    return matchKey ? DISTRICT_BLOCKS_SAMPLE[matchKey] : [];
  }, [district]);

  const panchayatEntries = useMemo(() => {
    if (!district || !block) return [];
    return getPanchayatOptions(district, block);
  }, [district, block]);

  const villageEntries = useMemo(() => {
    if (!district || !block || !panchayat) return [];
    return getVillageOptions(district, block, panchayat);
  }, [district, block, panchayat]);

  // Helper: clear coordinates whenever any hierarchy level changes
  const resetCoordsAndStatus = () => {
    setLatitude(null);
    setLongitude(null);
    setCoordPrecision("none");
    setMatchedSourceLabel("");
    setGpsStatus("idle");
    setGpsNote("");
    setVerifyMatches([]);
    setVerifyNote("");
  };

  // Strict cascading handlers (prevents stale District/Block/Panchayat/Village/LatLng!)
  const handleStateChange = (nextState: string) => {
    setStateName(nextState);
    setDistrict("");
    setBlock("");
    setPanchayat("");
    setVillage("");
    resetCoordsAndStatus();
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    setBlock("");
    setPanchayat("");
    setVillage("");
    resetCoordsAndStatus();
  };

  const handleBlockChange = (nextBlock: string) => {
    setBlock(nextBlock);
    setPanchayat("");
    setVillage("");
    resetCoordsAndStatus();

    const matched = findBlockCoordinates(nextBlock, district, stateName);
    if (matched.precision === "block") {
      setLatitude(matched.lat);
      setLongitude(matched.lng);
      setCoordPrecision("block");
    }
  };

  const handlePanchayatChange = (nextPanchayat: string) => {
    setPanchayat(nextPanchayat);
    setVillage("");
    setVerifyMatches([]);
    setVerifyNote("");
    setGpsStatus("idle");
    setGpsNote("");
    setMatchedSourceLabel("");

    const pEntry = panchayatEntries.find(
      (p) => p.name.toLowerCase() === nextPanchayat.trim().toLowerCase()
    );
    if (pEntry?.lat && pEntry?.lng) {
      setLatitude(pEntry.lat);
      setLongitude(pEntry.lng);
      setCoordPrecision("panchayat");
      setMatchedSourceLabel(
        `${pEntry.name} ${isEn ? "Panchayat" : "पंचायत"}${
          pEntry.postcode ? ` (${pEntry.postcode})` : ""
        }`
      );
    } else {
      const bCoord = findBlockCoordinates(block, district, stateName);
      if (bCoord.precision === "block") {
        setLatitude(bCoord.lat);
        setLongitude(bCoord.lng);
        setCoordPrecision("block");
      } else {
        setLatitude(null);
        setLongitude(null);
        setCoordPrecision("none");
      }
    }
  };

  const handleVillageChange = (nextVillage: string) => {
    setVillage(nextVillage);
    setVerifyMatches([]);
    setVerifyNote("");
    setGpsStatus("idle");
    setGpsNote("");

    const vEntry = villageEntries.find(
      (v) => v.name.toLowerCase() === nextVillage.trim().toLowerCase()
    );
    if (vEntry?.lat && vEntry?.lng) {
      setLatitude(vEntry.lat);
      setLongitude(vEntry.lng);
      setCoordPrecision("exact");
      setMatchedSourceLabel(
        `${vEntry.name}${vEntry.postcode ? ` (${vEntry.postcode})` : ""}`
      );
      return;
    }

    const pEntry = panchayatEntries.find(
      (p) => p.name.toLowerCase() === panchayat.trim().toLowerCase()
    );
    if (pEntry?.lat && pEntry?.lng) {
      setLatitude(pEntry.lat);
      setLongitude(pEntry.lng);
      setCoordPrecision("panchayat");
      setMatchedSourceLabel(`${pEntry.name} (${isEn ? "Panchayat" : "पंचायत"})`);
    } else {
      setLatitude(null);
      setLongitude(null);
      setCoordPrecision("none");
      setMatchedSourceLabel("");
    }
  };

  // Apply a selected search/verification candidate cleanly across ALL 5 levels
  const applyCandidate = (cand: LocationCandidate) => {
    const canonicalState = cand.state
      ? resolveCanonicalStateName(cand.state)
      : stateName;
    setStateName(canonicalState);
    setDistrict(cand.district || "");
    setBlock(cand.block || "");
    setPanchayat(cand.panchayat || "");
    setVillage(cand.village || "");
    setLatitude(cand.lat);
    setLongitude(cand.lng);
    setCoordPrecision(
      cand.precision === "village"
        ? "exact"
        : cand.precision === "panchayat"
        ? "panchayat"
        : cand.precision === "block"
        ? "block"
        : "district"
    );
    setMatchedSourceLabel(
      cand.source === "verified"
        ? isEn
          ? "Verified Rural Directory"
          : "सत्यापित ग्रामीण रिकॉर्ड"
        : isEn
        ? "Map Match"
        : "मैप से सत्यापित"
    );
    setSearchQuery("");
    setSearchResults([]);
    setSearchAttempted(false);
    setVerifyMatches([]);
    setVerifyNote("");
    setGpsStatus("idle");
    setErrorMsg("");
  };

  // Quick search: instant local directory matches + debounced live proxy search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      setSearchAttempted(false);
      return;
    }

    const localHits = searchLocalRuralDirectory(q, {
      state: stateName || undefined,
      district: district || undefined,
      block: block || undefined,
    });
    setSearchResults(localHits);

    const seq = ++searchSeqRef.current;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const remoteHits = await searchLocationsApi({
        q,
        state: stateName || undefined,
        district: district || undefined,
        block: block || undefined,
      });
      if (seq !== searchSeqRef.current) return;
      const merged = mergeCandidates(localHits, remoteHits);
      setSearchResults(merged);
      setSearching(false);
      setSearchAttempted(true);
    }, 380);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchQuery, stateName, district, block]);

  // Manual Verify button for typed address
  const handleVerifyTypedLocation = async () => {
    const queryTarget = village.trim() || panchayat.trim() || block.trim() || district.trim();
    if (!queryTarget) {
      setErrorMsg(
        isEn
          ? "Please enter at least a village, block, or district to search."
          : "जांच के लिए कम से कम गाँव, ब्लॉक या ज़िला लिखें।"
      );
      return;
    }
    setErrorMsg("");
    setVerifying(true);
    setVerifyMatches([]);
    setVerifyNote("");
    try {
      const localHits = searchLocalRuralDirectory(
        village.trim() || panchayat.trim() || block.trim(),
        { state: stateName, district, block }
      );
      const remoteHits = await searchLocationsApi({
        state: stateName,
        district,
        block,
        village,
      });
      const merged = mergeCandidates(localHits, remoteHits).sort(
        (a, b) => PRECISION_RANK[b.precision] - PRECISION_RANK[a.precision]
      );
      if (merged.length > 0) {
        setVerifyMatches(merged);
        setVerifyNote(
          isEn
            ? "Pick your exact match below before saving:"
            : "सही लोकेशन चुनकर पक्का करें:"
        );
      } else {
        setVerifyNote(
          isEn
            ? "Exact village pin not found on map. You can still save using block/district center."
            : "मैप पर गाँव का सटीक पिन नहीं मिला — ब्लॉक/ज़िला केंद्र के साथ सेव कर सकते हैं।"
        );
      }
    } finally {
      setVerifying(false);
    }
  };

  // GPS Reverse Geocode (never blindly duplicates district into block or village into panchayat)
  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus("error");
      setGpsNote(
        isEn
          ? "GPS is not supported on this device/browser."
          : "इस फ़ोन/ब्राउज़र में GPS उपलब्ध नहीं है।"
      );
      return;
    }
    setGpsStatus("loading");
    setGpsNote("");
    setErrorMsg("");
    setVerifyMatches([]);
    setVerifyNote("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        setCoordPrecision("exact");

        const geo = await reverseGeocodeWithOsm(lat, lng);
        if (geo.state) setStateName(resolveCanonicalStateName(geo.state));
        if (geo.district) setDistrict(geo.district);
        if (geo.block) setBlock(geo.block);
        else setBlock("");
        if (geo.panchayat) setPanchayat(geo.panchayat);
        else setPanchayat("");
        if (geo.village) setVillage(geo.village);
        else setVillage("");

        setMatchedSourceLabel(
          geo.displayName || (isEn ? "Detected via GPS" : "GPS द्वारा पकड़ा गया")
        );
        setGpsStatus("success");
        setGpsNote(
          geo.panchayat
            ? isEn
              ? "Verify your detected address below and tap Save."
              : "नीचे पकड़ा गया पता जाँचें और फिर सेव करें।"
            : isEn
            ? "GPS coordinates captured! Please verify Block/Panchayat/Village below before saving."
            : "GPS मिल गया! सेव करने से पहले नीचे ब्लॉक, पंचायत और गाँव जाँच लें।"
        );
      },
      () => {
        setGpsStatus("error");
        setGpsNote(
          isEn
            ? "Could not access GPS. Please search your village above or select below."
            : "GPS चालू नहीं है या अनुमति नहीं मिली। ऊपर अपना गाँव खोजें या नीचे चुनें।"
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stateName.trim() || !district.trim() || !village.trim()) {
      setErrorMsg(
        isEn
          ? "Please select State, District, and Village name."
          : "कृपया राज्य, ज़िला और गाँव का नाम भरें।"
      );
      return;
    }
    setErrorMsg("");
    setSaving(true);
    try {
      const hasValidCoords =
        latitude !== null &&
        longitude !== null &&
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        !(latitude === 0 && longitude === 0);

      let coords: { lat: number; lng: number } | null = hasValidCoords
        ? { lat: latitude as number, lng: longitude as number }
        : null;

      if (!coords) {
        // Resolve best coordinates in order: verified village -> proxy search -> block -> district
        const geocoded = await geocodeLocationWithOsm(
          village.trim(),
          block.trim(),
          district.trim(),
          stateName.trim()
        );
        if (geocoded) {
          coords = geocoded;
        } else {
          const blk = findBlockCoordinates(
            block.trim(),
            district.trim(),
            stateName.trim()
          );
          coords = { lat: blk.lat, lng: blk.lng };
        }
      }

      if (!coords) {
        coords = findDistrictCoordinates(district.trim(), stateName.trim());
      }

      await onSave({
        farmerName: farmerName.trim() || (isEn ? "Farmer" : "किसान भाई"),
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
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save location."
      );
    } finally {
      setSaving(false);
    }
  };

  // Summary breadcrumb for confirm-before-save
  const summaryChain = [
    village.trim(),
    panchayat.trim(),
    block.trim(),
    district.trim(),
    stateName.trim(),
  ].filter(Boolean);

  const precisionBadge =
    coordPrecision === "exact"
      ? {
          text: isEn ? "Exact GPS / Village Match" : "सटीक गाँव / GPS पिन",
          cls: "bg-emerald-50 text-[#14532D] border-emerald-200",
        }
      : coordPrecision === "panchayat"
      ? {
          text: isEn ? "Panchayat Verified" : "पंचायत सत्यापित",
          cls: "bg-emerald-50 text-[#14532D] border-emerald-200",
        }
      : coordPrecision === "block"
      ? {
          text: isEn ? "Block Area Pin" : "ब्लॉक क्षेत्र पिन",
          cls: "bg-amber-50 text-amber-800 border-amber-200",
        }
      : district.trim()
      ? {
          text: isEn ? "Will verify on save" : "सेव करने पर लोकेशन जाँची जाएगी",
          cls: "bg-slate-50 text-slate-600 border-slate-200",
        }
      : null;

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
        className="bg-white rounded-t-3xl sm:rounded-3xl border border-[#E5E2D7] shadow-2xl max-w-xl w-full max-h-[93vh] sm:my-auto overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#0B331B] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="w-5 h-5 text-[#FFB74D] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate">
                {t.locationSetupTitle}
              </h2>
              <p className="text-xs text-white/80 truncate">
                {isEn
                  ? "State → District → Block → Panchayat → Village"
                  : "राज्य → ज़िला → ब्लॉक → पंचायत → गाँव चुनें या खोजें"}
              </p>
            </div>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1"
        >
          {/* 1. Fast Village / Panchayat / Block Search Box */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0B331B]">
              {isEn
                ? "Quick Search Village, Panchayat, Block or PIN"
                : "सीधे गाँव, पंचायत, ब्लॉक या पिन कोड खोजें"}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn
                    ? "e.g. Kanhaipakaria, Korka, Pathargama, 814133"
                    : "जैसे: Kanhaipakaria, Korka, Pathargama, 814133"
                }
                className="w-full pl-10 pr-10 py-3 rounded-xl border-2 border-[#14532D]/25 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 text-sm outline-none bg-[#F7F7F5]"
              />
              {searching && (
                <Loader2 className="w-4 h-4 animate-spin text-[#14532D] absolute right-3.5 top-1/2 -translate-y-1/2" />
              )}
              {!searching && searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    setSearchAttempted(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Live Search Results */}
            {searchResults.length > 0 && (
              <div className="rounded-xl border border-[#14532D]/20 bg-white shadow-sm divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {searchResults.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => applyCandidate(cand)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#ECFDF3] transition-colors flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {cand.village || cand.panchayat || cand.block || cand.district}
                        {cand.panchayat && cand.village ? (
                          <span className="text-xs font-medium text-[#14532D] ml-1.5">
                            ({cand.panchayat} {isEn ? "Panchayat" : "पंचायत"})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        {[cand.block, cand.district, cand.state]
                          .filter(Boolean)
                          .join(" → ")}
                        {cand.postcode ? ` · PIN ${cand.postcode}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        cand.source === "verified"
                          ? "bg-emerald-50 text-[#14532D] border-emerald-200"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {cand.source === "verified"
                        ? isEn
                          ? "Verified"
                          : "सत्यापित"
                        : isEn
                        ? "Map"
                        : "मैप"}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {searchAttempted && !searching && searchResults.length === 0 && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {isEn
                  ? "No exact match found. Select State → District → Block → Panchayat below."
                  : "सटीक नाम नहीं मिला। नीचे राज्य → ज़िला → ब्लॉक → पंचायत चुनें और अपना गाँव लिखें।"}
              </p>
            )}
          </div>

          {/* 2. GPS Auto-Detect */}
          <div className="rounded-xl border border-[#14532D]/20 bg-[#ECFDF3]/70 p-3">
            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsStatus === "loading"}
              className="w-full min-h-[42px] rounded-lg bg-[#14532D] hover:bg-[#0B331B] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {gpsStatus === "loading" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
              <span>{gpsStatus === "loading" ? t.gpsFetching : t.useGpsBtn}</span>
            </button>
            {gpsStatus === "success" && (
              <div className="mt-2 flex items-start gap-1.5 text-xs text-[#14532D]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {gpsNote} ({latitude?.toFixed(4)}, {longitude?.toFixed(4)})
                </span>
              </div>
            )}
            {gpsStatus === "error" && (
              <p className="mt-2 text-xs text-amber-800 flex items-start gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{gpsNote || t.gpsError}</span>
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm">
              {errorMsg}
            </div>
          )}

          {/* 3. Cascading Administrative Hierarchy */}
          <div className="space-y-3 pt-1 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* State */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  1. {t.stateLabel} *
                </label>
                <select
                  value={stateName}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-[#14532D] text-sm bg-white outline-none"
                >
                  {INDIA_STATES.map((st) => (
                    <option key={st.name} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* District */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  2. {t.districtLabel} *
                </label>
                <input
                  list="district-options-list"
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  placeholder={isEn ? "Select or type district" : "ज़िला चुनें या लिखें"}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-[#14532D] text-sm outline-none bg-white"
                />
                <datalist id="district-options-list">
                  {districtOptions.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Block */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  3. {t.blockLabel}
                </label>
                <input
                  list="block-options-list"
                  value={block}
                  onChange={(e) => handleBlockChange(e.target.value)}
                  placeholder={isEn ? "Block name" : "ब्लॉक चुनें"}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-[#14532D] text-sm outline-none bg-white"
                />
                <datalist id="block-options-list">
                  {blockSuggestions.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>

              {/* Gram Panchayat */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  4. {t.panchayatLabel}
                </label>
                <input
                  list="panchayat-options-list"
                  value={panchayat}
                  onChange={(e) => handlePanchayatChange(e.target.value)}
                  placeholder={
                    panchayatEntries.length > 0
                      ? isEn
                        ? "Choose panchayat"
                        : "पंचायत चुनें"
                      : isEn
                      ? "Panchayat name"
                      : "पंचायत लिखें"
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-[#14532D] text-sm outline-none bg-white"
                />
                <datalist id="panchayat-options-list">
                  {panchayatEntries.map((p) => (
                    <option key={p.name} value={p.name} />
                  ))}
                </datalist>
              </div>

              {/* Village */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  5. {t.villageLabel} *
                </label>
                <input
                  list="village-options-list"
                  value={village}
                  onChange={(e) => handleVillageChange(e.target.value)}
                  placeholder={
                    villageEntries.length > 0
                      ? isEn
                        ? "Choose village"
                        : "गाँव चुनें"
                      : isEn
                      ? "Village name"
                      : "गाँव का नाम"
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-[#14532D] text-sm outline-none bg-white"
                />
                <datalist id="village-options-list">
                  {villageEntries.map((v) => (
                    <option key={v.name} value={v.name} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Quick Tap Suggestions for Verified Panchayats / Villages */}
            {panchayatEntries.length > 0 && !panchayat && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-600">
                  {block} {isEn ? "Block Panchayats:" : "प्रखंड की ग्राम पंचायतें:"}
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {panchayatEntries.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => handlePanchayatChange(p.name)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-[#F7F7F5] hover:border-[#14532D] hover:bg-[#ECFDF3] text-xs font-medium text-slate-800 cursor-pointer transition-colors"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {villageEntries.length > 0 && !village && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#14532D]">
                  {panchayat} {isEn ? "Panchayat Villages:" : "पंचायत के गाँव:"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {villageEntries.map((v) => (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => handleVillageChange(v.name)}
                      className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-[#ECFDF3] hover:bg-[#14532D] hover:text-white text-xs font-semibold text-[#14532D] cursor-pointer transition-colors"
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Verify Button for custom-typed addresses */}
            {village.trim().length >= 2 && coordPrecision !== "exact" && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleVerifyTypedLocation}
                  disabled={verifying}
                  className="self-start px-3.5 py-2 rounded-lg border border-[#14532D]/30 bg-white hover:bg-[#ECFDF3] text-[#14532D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {verifying ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isEn
                      ? "Verify this village on map"
                      : "मैप पर इस गाँव की पुष्टि करें"}
                  </span>
                </button>
                {verifyNote && (
                  <p className="text-xs text-slate-600">{verifyNote}</p>
                )}
                {verifyMatches.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-white divide-y divide-slate-100 max-h-40 overflow-y-auto">
                    {verifyMatches.map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => applyCandidate(cand)}
                        className="w-full px-3 py-2 text-left hover:bg-[#ECFDF3] text-xs flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-medium text-slate-800 truncate">
                          {cand.label}
                        </span>
                        <span className="shrink-0 font-semibold text-[#14532D]">
                          {isEn ? "Select" : "चुनें"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. Farmer Name & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.farmerNameLabel}
              </label>
              <input
                type="text"
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder={isEn ? "e.g. Ramkishan Yadav" : "जैसे: रामकिशन यादव"}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-[#14532D] text-sm outline-none"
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
                onChange={(e) =>
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="9876543210"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-[#14532D] text-sm tabular-nums outline-none"
              />
            </div>
          </div>

          {/* 5. Confirm-Before-Save Full Hierarchy Summary */}
          {summaryChain.length > 0 && (
            <div className="rounded-xl border border-[#E5E2D7] bg-[#F7F7F5] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  {isEn ? "Confirm Your Location" : "सेव होने वाली लोकेशन की जाँच करें"}
                </span>
                {precisionBadge && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${precisionBadge.cls}`}
                  >
                    {precisionBadge.text}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 text-xs sm:text-sm font-semibold text-[#0B331B]">
                {summaryChain.map((part, idx) => (
                  <React.Fragment key={`${part}-${idx}`}>
                    {idx > 0 && (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span>{part}</span>
                  </React.Fragment>
                ))}
              </div>
              {latitude !== null && longitude !== null && (
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {matchedSourceLabel ? `${matchedSourceLabel} · ` : ""}
                  {latitude.toFixed(4)}, {longitude.toFixed(4)}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {saving
                ? isEn
                  ? "Saving..."
                  : "सेव हो रहा है..."
                : isEn
                ? "Confirm & Save Location"
                : "सही है — लोकेशन सेव करें"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};

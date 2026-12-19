import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  BadgeCheck,
  Clock,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Maximize2,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  Sprout,
  X,
} from "lucide-react";
import {
  findDistrictCoordinates,
  findStateCoordinates,
  locationNamesMatch,
} from "../data/indiaLocations";
import { SEEDS_AND_FERTILIZERS } from "../data/sampleData";
import { TRANSLATIONS } from "../i18n/translations";
import type { CategoryId, LanguageCode, Listing, SeedFertilizerItem } from "../types";
import { calculateDistanceKm, formatRupees, getListingExpiryInfo } from "../utils/fuzzySearch";
import { getCategoryFallbackImage } from "./ListingCard";

export type LocationScope = "district" | "state" | "all";

interface MapViewProps {
  listings: Listing[];
  languageCode: LanguageCode;
  userLat: number | null;
  userLng: number | null;
  selectedState: string;
  selectedDistrict: string;
  selectedVillage: string;
  locationScope: LocationScope;
  onChangeLocationScope: (scope: LocationScope) => void;
  onChangeLocation: () => void;
  onPostListing: () => void;
  onSelectListing: (listing: Listing) => void;
}

const RADIUS_OPTIONS = [0, 10, 25, 50, 100] as const;

const STREET_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const SATELLITE_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

type SelectedItem =
  | { type: "listing"; data: Listing }
  | { type: "shop"; data: SeedFertilizerItem };

export const MapView: React.FC<MapViewProps> = ({
  listings,
  languageCode,
  userLat,
  userLng,
  selectedState,
  selectedDistrict,
  selectedVillage,
  locationScope,
  onChangeLocationScope,
  onChangeLocation,
  onPostListing,
  onSelectListing,
}) => {
  const t = TRANSLATIONS[languageCode];
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const lastLocationKeyRef = useRef<string>("");

  const [mapStyle, setMapStyle] = useState<"street" | "satellite">("street");
  const [radiusKm, setRadiusKm] = useState<number>(0); // 0 = Full selected area
  const [mapCategory, setMapCategory] = useState<CategoryId | "ALL">("ALL");
  const [showShops, setShowShops] = useState(true);
  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState("");

  // Upgrade old state-center fallback coords to accurate district coords when available
  const resolvedProfileCoords = useMemo(() => {
    const stateFallback = selectedState ? findStateCoordinates(selectedState) : null;
    const distFallback = selectedDistrict
      ? findDistrictCoordinates(selectedDistrict, selectedState)
      : stateFallback;
    const hasCoords = Boolean(userLat && userLng && !(userLat === 0 && userLng === 0));
    if (hasCoords) {
      const looksLikeStateCenter =
        stateFallback &&
        selectedDistrict &&
        Math.abs((userLat as number) - stateFallback.lat) < 0.005 &&
        Math.abs((userLng as number) - stateFallback.lng) < 0.005;
      if (looksLikeStateCenter && distFallback) {
        return distFallback;
      }
      return { lat: userLat as number, lng: userLng as number };
    }
    return distFallback;
  }, [userLat, userLng, selectedDistrict, selectedState]);

  const activeLat = gpsCoords?.lat ?? resolvedProfileCoords?.lat ?? 24.8267;
  const activeLng = gpsCoords?.lng ?? resolvedProfileCoords?.lng ?? 87.2142;
  const hasRealOrigin = Boolean(gpsCoords || resolvedProfileCoords);
  const currentLocationKey = `${selectedState}|${selectedDistrict}|${selectedVillage}|${locationScope}`;

  const locationDisplayLabel =
    locationScope === "district" && selectedDistrict
      ? [selectedDistrict, selectedState].filter(Boolean).join(", ")
      : locationScope === "state" && selectedState
      ? selectedState
      : languageCode === "en"
      ? "All India"
      : "पूरा भारत";

  const visibleListings = useMemo(() => {
    return listings.filter((item) => {
      if (mapCategory !== "ALL" && item.categoryId !== mapCategory) return false;
      if (locationScope === "district" && selectedDistrict) {
        const distMatch = locationNamesMatch(item.district, selectedDistrict, "district");
        const stateOk =
          !selectedState || !item.state || locationNamesMatch(item.state, selectedState, "state");
        if (!distMatch || !stateOk) return false;
      } else if (locationScope === "state" && selectedState) {
        if (!locationNamesMatch(item.state, selectedState, "state")) return false;
      }
      if (radiusKm > 0 && hasRealOrigin) {
        const d = calculateDistanceKm(activeLat, activeLng, item.latitude, item.longitude);
        if (d !== null && d > radiusKm) return false;
      }
      return true;
    });
  }, [
    listings,
    mapCategory,
    locationScope,
    selectedDistrict,
    selectedState,
    radiusKm,
    hasRealOrigin,
    activeLat,
    activeLng,
  ]);

  const visibleShops = useMemo(() => {
    if (!showShops) return [];
    return SEEDS_AND_FERTILIZERS.filter((shop) => {
      if (!hasRealOrigin) return true;
      const d = calculateDistanceKm(activeLat, activeLng, shop.latitude, shop.longitude);
      if (d === null) return false;
      if (radiusKm > 0) return d <= radiusKm;
      if (locationScope === "district") return d <= 60;
      if (locationScope === "state") return d <= 200;
      return true;
    });
  }, [showShops, radiusKm, hasRealOrigin, activeLat, activeLng, locationScope]);

  // Clear preview & gps override when user switches selected location
  useEffect(() => {
    setSelected(null);
    setGpsCoords(null);
  }, [selectedState, selectedDistrict, selectedVillage]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [activeLat, activeLng],
      zoom: hasRealOrigin ? 10 : 6,
      zoomControl: true,
    });

    const initialTiles = L.tileLayer(STREET_TILE_URL, {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = initialTiles;
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      radiusCircleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between Street (OSM) & Satellite (Esri World Imagery)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const nextLayer = L.tileLayer(
      mapStyle === "satellite" ? SATELLITE_TILE_URL : STREET_TILE_URL,
      {
        attribution:
          mapStyle === "satellite" ? "&copy; Esri World Imagery" : "&copy; OpenStreetMap",
        maxZoom: 19,
      }
    ).addTo(map);
    nextLayer.bringToBack();
    tileLayerRef.current = nextLayer;
  }, [mapStyle]);

  const fitAllPoints = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const pts: Array<[number, number]> = [];
    if (hasRealOrigin) pts.push([activeLat, activeLng]);
    visibleListings.forEach((item) => {
      if (item.latitude && item.longitude) pts.push([item.latitude, item.longitude]);
    });
    visibleShops.forEach((shop) => {
      pts.push([shop.latitude, shop.longitude]);
    });
    if (pts.length >= 2) {
      map.fitBounds(pts, { padding: [46, 46], maxZoom: 13 });
    } else if (pts.length === 1) {
      map.flyTo(pts[0], 11, { duration: 0.6 });
    }
  };

  // Render markers + live radius circle
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (radiusCircleRef.current) {
      map.removeLayer(radiusCircleRef.current);
      radiusCircleRef.current = null;
    }

    // Active village / GPS marker + optional radius circle
    if (hasRealOrigin) {
      if (radiusKm > 0) {
        radiusCircleRef.current = L.circle([activeLat, activeLng], {
          radius: radiusKm * 1000,
          color: "#1B5E20",
          weight: 2,
          dashArray: "6 6",
          fillColor: "#1B5E20",
          fillOpacity: 0.08,
        }).addTo(map);
      }

      const userIcon = L.divIcon({
        className: "kisan-user-pin",
        html: `<div style="position:relative;width:18px;height:18px;transform:translate(-50%,-50%);">
          <div style="width:18px;height:18px;border-radius:999px;background:#1565C0;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const userMarker = L.marker([activeLat, activeLng], { icon: userIcon, zIndexOffset: 500 });
      userMarker.bindTooltip(
        gpsCoords
          ? languageCode === "en"
            ? "My Live GPS Location"
            : "मेरी लाइव GPS लोकेशन"
          : languageCode === "en"
          ? "My Village"
          : "मेरा गाँव",
        { direction: "top", offset: [0, -10] }
      );
      userMarker.addTo(layer);
    }

    const bounds: Array<[number, number]> = [];
    if (hasRealOrigin) bounds.push([activeLat, activeLng]);

    // Listing pins
    visibleListings.forEach((item) => {
      let lat = item.latitude;
      let lng = item.longitude;
      if (!lat || !lng || (lat === 0 && lng === 0)) {
        const fallback = findStateCoordinates(item.state);
        lat = fallback.lat;
        lng = fallback.lng;
      }
      bounds.push([lat, lng]);

      const title = languageCode === "en" ? item.titleEn || item.titleHi : item.titleHi;
      const pinColor =
        item.categoryId === "MACHINERY"
          ? "#E65100"
          : item.categoryId === "LIVESTOCK"
          ? "#6D4C41"
          : item.categoryId === "LAND"
          ? "#00695C"
          : "#1B5E20";
      const isActive = selected?.type === "listing" && selected.data.listingId === item.listingId;

      const icon = L.divIcon({
        className: "kisan-map-pin-wrapper",
        html: `<div style="display:inline-block;transform:translate(-50%,-50%) scale(${
          isActive ? 1.15 : 1
        });background:${pinColor};color:#fff;padding:4px 9px;border-radius:10px;font-size:11px;font-weight:700;white-space:nowrap;border:${
          isActive ? "3px solid #FFD54F" : "2px solid #fff"
        };box-shadow:0 2px 8px rgba(0,0,0,0.32);font-variant-numeric:tabular-nums;transition:transform 0.15s;">₹${formatRupees(
          item.priceRupees
        )}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: isActive ? 400 : 100,
      });
      marker.bindTooltip(title, { direction: "top", offset: [0, -14] });
      marker.on("click", () => {
        setSelected({ type: "listing", data: item });
        map.flyTo([lat as number, lng as number], Math.max(map.getZoom(), 11), {
          duration: 0.45,
        });
      });
      marker.addTo(layer);
    });

    // Certified Seed/Fertilizer Shop pins
    visibleShops.forEach((shop) => {
      bounds.push([shop.latitude, shop.longitude]);
      const isActive = selected?.type === "shop" && selected.data.id === shop.id;
      const icon = L.divIcon({
        className: "kisan-shop-pin-wrapper",
        html: `<div style="display:inline-flex;align-items:center;gap:3px;transform:translate(-50%,-50%) scale(${
          isActive ? 1.15 : 1
        });background:#004D40;color:#fff;padding:4px 8px;border-radius:10px;font-size:10px;font-weight:700;white-space:nowrap;border:${
          isActive ? "3px solid #FFD54F" : "2px solid #fff"
        };box-shadow:0 2px 6px rgba(0,0,0,0.28);">🌱 ₹${shop.priceRupees}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([shop.latitude, shop.longitude], {
        icon,
        zIndexOffset: isActive ? 390 : 80,
      });
      marker.bindTooltip(
        languageCode === "en" ? shop.nameEn : shop.nameHi,
        { direction: "top", offset: [0, -12] }
      );
      marker.on("click", () => {
        setSelected({ type: "shop", data: shop });
        map.flyTo([shop.latitude, shop.longitude], Math.max(map.getZoom(), 12), {
          duration: 0.45,
        });
      });
      marker.addTo(layer);
    });

    const locationChanged = lastLocationKeyRef.current !== currentLocationKey;
    if (locationChanged) {
      lastLocationKeyRef.current = currentLocationKey;
    }

    if (radiusCircleRef.current) {
      map.fitBounds(radiusCircleRef.current.getBounds(), { padding: [24, 24], maxZoom: 12 });
    } else if (!selected && bounds.length >= 2) {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 12 });
    } else if (locationChanged || (!selected && bounds.length <= 1)) {
      const targetZoom =
        locationScope === "district" ? 11 : locationScope === "state" ? 7 : 5;
      map.flyTo([activeLat, activeLng], targetZoom, { duration: 0.65 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    visibleListings,
    visibleShops,
    radiusKm,
    hasRealOrigin,
    activeLat,
    activeLng,
    languageCode,
    selected,
    currentLocationKey,
    locationScope,
  ]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsError(
        languageCode === "en"
          ? "GPS not supported in this browser."
          : "इस ब्राउज़र में GPS उपलब्ध नहीं है।"
      );
      return;
    }
    setLocating(true);
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setGpsCoords({ lat, lng });
        setLocating(false);
        mapInstanceRef.current?.flyTo([lat, lng], 11, { duration: 0.7 });
      },
      () => {
        setLocating(false);
        setGpsError(
          languageCode === "en"
            ? "Could not fetch GPS. Please allow location access."
            : "GPS लोकेशन नहीं मिली। कृपया लोकेशन परमिशन चालू करें।"
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const categoryChips: Array<{ id: CategoryId | "ALL"; label: string }> = [
    { id: "ALL", label: t.allCategories },
    { id: "MACHINERY", label: t.categories.MACHINERY },
    { id: "LIVESTOCK", label: t.categories.LIVESTOCK },
    { id: "CROPS", label: t.categories.CROPS },
    { id: "LAND", label: t.categories.LAND },
    { id: "SEEDS", label: t.categories.SEEDS },
  ];

  const selectedListing = selected?.type === "listing" ? selected.data : null;
  const selectedShop = selected?.type === "shop" ? selected.data : null;

  const activeDist = selectedListing
    ? calculateDistanceKm(activeLat, activeLng, selectedListing.latitude, selectedListing.longitude)
    : selectedShop
    ? calculateDistanceKm(activeLat, activeLng, selectedShop.latitude, selectedShop.longitude)
    : null;
  const activePhone = (selectedListing?.phone || selectedShop?.phone || "")
    .replace(/\D/g, "")
    .slice(-10);

  const selectedCoords = selectedListing
    ? { lat: selectedListing.latitude, lng: selectedListing.longitude }
    : selectedShop
    ? { lat: selectedShop.latitude, lng: selectedShop.longitude }
    : null;

  const directionsUrl =
    selectedCoords?.lat && selectedCoords?.lng
      ? `https://www.google.com/maps/dir/?api=1&destination=${selectedCoords.lat},${selectedCoords.lng}`
      : "#";

  const expiryInfo = selectedListing ? getListingExpiryInfo(selectedListing) : null;

  return (
    <div className="space-y-2.5">
      {/* Top Map Controls: Location Scope Lock + Radius Filter + Category Filter */}
      <div className="bg-white rounded-2xl border border-[#E5E2D7] p-2.5 sm:p-3 space-y-2">
        {/* Strict Location Scope Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-[#F0EDE4]">
          <MapPin className="w-4 h-4 text-[#E65100] shrink-0" />
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {selectedDistrict && (
              <button
                type="button"
                onClick={() => onChangeLocationScope("district")}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  locationScope === "district"
                    ? "bg-[#1B5E20] text-white"
                    : "bg-[#F0EDE4] text-[#1B2118] hover:bg-[#E5E2D7]"
                }`}
              >
                {languageCode === "en"
                  ? `Only ${selectedDistrict}`
                  : `सिर्फ़ ${selectedDistrict}`}
              </button>
            )}
            {selectedState && (
              <button
                type="button"
                onClick={() => onChangeLocationScope("state")}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  locationScope === "state"
                    ? "bg-[#1B5E20] text-white"
                    : "bg-[#F0EDE4] text-[#1B2118] hover:bg-[#E5E2D7]"
                }`}
              >
                {selectedState}
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeLocationScope("all")}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                locationScope === "all"
                  ? "bg-[#1B5E20] text-white"
                  : "bg-[#F0EDE4] text-[#1B2118] hover:bg-[#E5E2D7]"
              }`}
            >
              {languageCode === "en" ? "All India" : "पूरा भारत"}
            </button>
          </div>
          <button
            type="button"
            onClick={onChangeLocation}
            className="ml-auto min-h-[32px] px-2.5 rounded-lg border border-[#E65100]/40 bg-[#FFF3E0] hover:bg-[#FFE0B2] text-[#E65100] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {languageCode === "en" ? "Change" : "बदलें"}
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-bold text-[#566052] shrink-0 mr-1 whitespace-nowrap">
            {languageCode === "en" ? "Radius:" : "दूरी:"}
          </span>
          {RADIUS_OPTIONS.map((km) => {
            const active = radiusKm === km;
            return (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? "bg-[#1B5E20] text-white"
                    : "bg-[#F0EDE4] text-[#1B2118] hover:bg-[#E5E2D7]"
                }`}
              >
                {km === 0
                  ? languageCode === "en"
                    ? "All"
                    : "सभी"
                  : `${km} km`}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowShops((v) => !v)}
            className={`ml-auto min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors ${
              showShops
                ? "bg-[#004D40] text-white"
                : "bg-[#F0EDE4] text-[#566052]"
            }`}
          >
            <Sprout className="w-3.5 h-3.5 shrink-0" />
            <span>{languageCode === "en" ? "Seed Shops" : "बीज-खाद दुकानें"}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {categoryChips.map((chip) => {
            const active = mapCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setMapCategory(chip.id);
                  setSelected(null);
                }}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? "bg-[#D7F0D9] text-[#0A3810] border-[#1B5E20]"
                    : "bg-white text-[#566052] border-[#D5D1C5] hover:bg-[#FAF8F2]"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {gpsError && (
        <div className="rounded-xl bg-[#FFF3E0] border border-[#FFCC80] text-[#E65100] px-3 py-2 text-xs font-semibold">
          {gpsError}
        </div>
      )}

      {/* Legend + Live Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#566052] px-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B5E20]" />
            {t.categories.CROPS}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E65100]" />
            {t.categories.MACHINERY}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6D4C41]" />
            {t.categories.LIVESTOCK}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00695C]" />
            {t.categories.LAND}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#004D40]" />
            {languageCode === "en" ? "Krishi Kendra" : "कृषि केंद्र"}
          </span>
        </div>
        <span className="font-bold text-[#1B2118] tabular-nums">
          {visibleListings.length} {languageCode === "en" ? "ads" : "विज्ञापन"}
          {showShops ? ` · ${visibleShops.length} ${languageCode === "en" ? "shops" : "दुकानें"}` : ""}
        </span>
      </div>

      {/* Main Map Container */}
      <div className="relative rounded-2xl overflow-hidden border border-[#E5E2D7] bg-white shadow-xs">
        <div ref={mapContainerRef} className="w-full h-[470px] sm:h-[560px]" />

        {/* Right-side Floating Map Action Buttons (Satellite / GPS / Fit All) */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === "street" ? "satellite" : "street"))}
            title={mapStyle === "street" ? "Switch to Satellite view" : "Switch to Street map"}
            className="min-h-[40px] px-3 rounded-xl bg-white/95 hover:bg-white text-[#1B2118] border border-[#D5D1C5] shadow-md text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-4 h-4 text-[#1B5E20]" />
            <span>
              {mapStyle === "street"
                ? languageCode === "en"
                  ? "Satellite"
                  : "सैटेलाइट"
                : languageCode === "en"
                ? "Street"
                : "नक्शा"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            title={languageCode === "en" ? "Locate me (GPS)" : "मेरी लाइव लोकेशन लें"}
            className="min-h-[40px] px-3 rounded-xl bg-white/95 hover:bg-white text-[#1565C0] border border-[#D5D1C5] shadow-md text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            <span>{languageCode === "en" ? "GPS" : "मेरा गाँव"}</span>
          </button>

          <button
            type="button"
            onClick={fitAllPoints}
            title={languageCode === "en" ? "Fit all pins" : "सभी पिन देखें"}
            className="min-h-[40px] px-3 rounded-xl bg-white/95 hover:bg-white text-[#1B2118] border border-[#D5D1C5] shadow-md text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-4 h-4 text-[#E65100]" />
            <span>{languageCode === "en" ? "Fit All" : "सब देखें"}</span>
          </button>
        </div>

        {/* Empty Location / Radius Notice */}
        {visibleListings.length === 0 && (
          <div className="absolute top-3 left-3 right-3 sm:right-auto z-[400] sm:max-w-[290px] bg-white/95 backdrop-blur-xs rounded-2xl border border-[#E5E2D7] shadow-lg p-3.5 text-xs text-[#1B2118] space-y-2.5">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#E65100] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-sm leading-snug">
                  {radiusKm > 0
                    ? languageCode === "en"
                      ? `No ads within ${radiusKm} km of ${locationDisplayLabel}`
                      : `${locationDisplayLabel} के ${radiusKm} km में कोई विज्ञापन नहीं`
                    : languageCode === "en"
                    ? `No ads in ${locationDisplayLabel} yet`
                    : `${locationDisplayLabel} में अभी कोई विज्ञापन नहीं है`}
                </div>
                <p className="text-[11px] text-[#566052] leading-snug">
                  {languageCode === "en"
                    ? "Only listings from your selected location are shown here."
                    : "यहाँ सिर्फ़ आपकी चुनी हुई लोकेशन के ही सामान दिखते हैं।"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={onPostListing}
                className="min-h-[34px] px-3 rounded-lg bg-[#E65100] hover:bg-[#CC4700] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {languageCode === "en"
                    ? `Sell in ${selectedDistrict || locationDisplayLabel}`
                    : `${selectedDistrict || locationDisplayLabel} में बेचें`}
                </span>
              </button>
              {radiusKm > 0 ? (
                <button
                  type="button"
                  onClick={() => setRadiusKm(0)}
                  className="min-h-[34px] px-3 rounded-lg border border-[#1B5E20] text-[#1B5E20] bg-white font-bold cursor-pointer"
                >
                  {languageCode === "en" ? "Clear radius" : "दूरी हटाएं"}
                </button>
              ) : locationScope === "district" && selectedState ? (
                <button
                  type="button"
                  onClick={() => onChangeLocationScope("state")}
                  className="min-h-[34px] px-3 rounded-lg border border-[#1B5E20] text-[#1B5E20] bg-white font-bold cursor-pointer"
                >
                  {languageCode === "en" ? `See ${selectedState}` : `पूरा ${selectedState}`}
                </button>
              ) : locationScope !== "all" ? (
                <button
                  type="button"
                  onClick={() => onChangeLocationScope("all")}
                  className="min-h-[34px] px-3 rounded-lg border border-[#1B5E20] text-[#1B5E20] bg-white font-bold cursor-pointer"
                >
                  {languageCode === "en" ? "All India" : "पूरा भारत"}
                </button>
              ) : null}
            </div>
          </div>
        )}

        {/* Selected Listing or Shop Preview Card */}
        {(selectedListing || selectedShop) && (
          <div className="absolute bottom-3 left-3 right-3 z-[400] bg-white rounded-2xl border border-[#E5E2D7] shadow-2xl p-3 sm:p-3.5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close preview"
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#F0EDE4] hover:bg-[#E5E2D7] text-[#1B2118] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div
              className={`flex items-start gap-3 pr-8 ${selectedListing ? "cursor-pointer" : ""}`}
              onClick={() => {
                if (selectedListing) onSelectListing(selectedListing);
              }}
            >
              {selectedListing ? (
                <img
                  src={
                    selectedListing.photoUris[0] ||
                    getCategoryFallbackImage(selectedListing.categoryId, selectedListing.drawableKey)
                  }
                  alt={selectedListing.titleHi}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-xl object-cover shrink-0 bg-[#F0EDE4]"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-[#D7F0D9] text-[#004D40] flex items-center justify-center shrink-0">
                  <Sprout className="w-8 h-8" />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-0.5">
                {selectedListing ? (
                  <>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1B5E20] flex-wrap">
                      <span>
                        {t.categories[selectedListing.categoryId]} · {t.modes[selectedListing.modeId]}
                      </span>
                      {selectedListing.isUserCreated && expiryInfo && !expiryInfo.isExpired && (
                        <span className="inline-flex items-center gap-0.5 text-[#E65100]">
                          <Clock className="w-3 h-3" />
                          {expiryInfo.daysRemaining}{" "}
                          {languageCode === "en" ? "d left" : "दिन बाकी"}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-[#1B2118] truncate">
                      {languageCode === "en"
                        ? selectedListing.titleEn || selectedListing.titleHi
                        : selectedListing.titleHi}
                    </h4>
                    <div className="font-num text-base font-bold text-[#1B5E20]">
                      ₹{formatRupees(selectedListing.priceRupees)}
                      {selectedListing.priceUnitHi ? ` · ${selectedListing.priceUnitHi}` : ""}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-[#566052] truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#E65100] shrink-0" />
                      <span className="truncate">
                        {[selectedListing.village, selectedListing.district].filter(Boolean).join(", ")}
                        {activeDist !== null ? ` · ${activeDist} km` : ""}
                      </span>
                    </div>
                  </>
                ) : selectedShop ? (
                  <>
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#004D40]">
                      {selectedShop.certified && <BadgeCheck className="w-3.5 h-3.5" />}
                      <span>
                        {selectedShop.brand} · {selectedShop.typeHi}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[#1B2118] truncate">
                      {languageCode === "en" ? selectedShop.nameEn : selectedShop.nameHi}
                    </h4>
                    <div className="font-num text-base font-bold text-[#1B5E20]">
                      ₹{formatRupees(selectedShop.priceRupees)} · {selectedShop.unitHi}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-[#566052] truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#E65100] shrink-0" />
                      <span className="truncate">
                        {selectedShop.shopNameHi} ({selectedShop.village})
                        {activeDist !== null ? ` · ${activeDist} km` : ""}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-2 rounded-xl border border-[#1B5E20] bg-white hover:bg-[#D7F0D9]/40 text-[#1B5E20] text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Navigation className="w-3.5 h-3.5 shrink-0" />
                <span>{languageCode === "en" ? "Route" : "रास्ता"}</span>
              </a>
              <a
                href={activePhone ? `tel:+91${activePhone}` : "#"}
                className="min-h-[42px] px-2 rounded-xl bg-[#1565C0] hover:bg-[#0D47A1] text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>{languageCode === "en" ? "Call" : "कॉल"}</span>
              </a>
              <a
                href={activePhone ? `https://wa.me/91${activePhone}` : "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-2 rounded-xl bg-[#128C7E] hover:bg-[#0E7065] text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WA</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

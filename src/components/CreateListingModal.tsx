import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImagePlus,
  Loader2,
  Map as MapIcon,
  Package,
  PawPrint,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sprout,
  Tractor,
  Trash2,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { createListing } from "../lib/firestoreService";
import { TRANSLATIONS } from "../i18n/translations";
import type { CategoryId, LanguageCode, ModeId, ModerationStatus, UserProfile } from "../types";
import { compressImageWithStats, formatFileSize } from "../utils/fuzzySearch";
import { validateAndParseVideoUrl } from "../utils/videoUrl";

interface PhotoCheckItem {
  id: string;
  uri: string;
  originalBytes: number;
  compressedBytes: number;
  status: "checking" | "APPROVED" | "REJECTED" | "PENDING";
  detectedItem?: string;
  reason?: string;
}

interface CreateListingModalProps {
  languageCode: LanguageCode;
  userId: string;
  profile: UserProfile;
  defaultCategory?: CategoryId;
  defaultMode?: ModeId;
  onClose: () => void;
  onPublished: (status: ModerationStatus) => void;
}

interface ChipOption {
  hi: string;
  en: string;
}

const CROP_CHIPS: ChipOption[] = [
  { hi: "गेहूँ", en: "Wheat" },
  { hi: "धान", en: "Paddy" },
  { hi: "मक्का", en: "Maize" },
  { hi: "सरसों", en: "Mustard" },
  { hi: "चना", en: "Chickpea" },
  { hi: "मूंग", en: "Moong" },
  { hi: "अरहर", en: "Arhar" },
  { hi: "आलू", en: "Potato" },
  { hi: "प्याज़", en: "Onion" },
  { hi: "सब्ज़ी", en: "Vegetables" },
];

const CROP_UNITS: ChipOption[] = [
  { hi: "क्विंटल", en: "Quintal" },
  { hi: "किलो", en: "KG" },
  { hi: "बोरी", en: "Bags" },
  { hi: "टन", en: "Ton" },
];

const CROP_QUALITIES: ChipOption[] = [
  { hi: "साफ़ व सूखी", en: "Clean & Dry" },
  { hi: "ताज़ा कटी", en: "Fresh Harvest" },
  { hi: "जैविक (ऑर्गेनिक)", en: "Organic" },
  { hi: "बीज योग्य", en: "Seed Quality" },
];

const ANIMAL_CHIPS: ChipOption[] = [
  { hi: "गाय", en: "Cow" },
  { hi: "भैंस", en: "Buffalo" },
  { hi: "बकरी", en: "Goat" },
  { hi: "बकरा", en: "Buck Goat" },
  { hi: "बैल", en: "Ox / Bull" },
  { hi: "बछिया", en: "Heifer" },
  { hi: "भेड़", en: "Sheep" },
  { hi: "मुर्गी", en: "Poultry" },
];

const MACHINE_CHIPS: ChipOption[] = [
  { hi: "ट्रैक्टर", en: "Tractor" },
  { hi: "रोटावेटर", en: "Rotavator" },
  { hi: "हार्वेस्टर", en: "Harvester" },
  { hi: "थ्रेशर", en: "Thresher" },
  { hi: "पानी पंप", en: "Water Pump" },
  { hi: "स्प्रेयर", en: "Sprayer" },
  { hi: "ट्रॉली", en: "Trolley" },
  { hi: "कल्टीवेटर", en: "Cultivator" },
];

const LAND_TYPE_CHIPS: ChipOption[] = [
  { hi: "सिंचित खेत", en: "Irrigated Land" },
  { hi: "असिंचित खेत", en: "Non-Irrigated Land" },
  { hi: "बगीचा", en: "Orchard / Garden" },
  { hi: "तालाब / मत्स्य भूमि", en: "Pond / Fishery Land" },
  { hi: "खाली कृषि भूमि", en: "Open Farmland" },
];

const LAND_UNITS: ChipOption[] = [
  { hi: "कट्ठा", en: "Kattha" },
  { hi: "बीघा", en: "Bigha" },
  { hi: "एकड़", en: "Acre" },
  { hi: "डिसमिल", en: "Decimal" },
  { hi: "हेक्टेयर", en: "Hectare" },
];

const LAND_FEATURE_CHIPS: ChipOption[] = [
  { hi: "बोरिंग / नहर सुविधा", en: "Borewell / Canal" },
  { hi: "सड़क से सटी ज़मीन", en: "Road Touch" },
  { hi: "साफ़ कागज़ात / खतियान", en: "Clear Papers" },
  { hi: "बिजली उपलब्ध", en: "Electricity" },
];

const SEED_CHIPS: ChipOption[] = [
  { hi: "धान बीज", en: "Paddy Seed" },
  { hi: "गेहूँ बीज", en: "Wheat Seed" },
  { hi: "मक्का बीज", en: "Maize Seed" },
  { hi: "सब्ज़ी बीज", en: "Vegetable Seed" },
  { hi: "यूरिया", en: "Urea" },
  { hi: "DAP खाद", en: "DAP Fertilizer" },
  { hi: "NPK खाद", en: "NPK Fertilizer" },
  { hi: "जैविक खाद", en: "Organic Manure" },
];

const SEED_UNITS: ChipOption[] = [
  { hi: "बोरी", en: "Bag" },
  { hi: "किलो", en: "KG" },
  { hi: "पैकेट", en: "Packet" },
  { hi: "लीटर", en: "Litre" },
];

function getPriceUnitOptions(categoryId: CategoryId, modeId: ModeId): string[] {
  if (modeId === "RENT") {
    if (categoryId === "LAND") return ["प्रति वर्ष", "प्रति एकड़", "प्रति कट्ठा", "प्रति बीघा", "कुल किराया"];
    return ["प्रति घंटा", "प्रति एकड़", "प्रति कट्ठा", "प्रति दिन", "कुल किराया"];
  }
  switch (categoryId) {
    case "CROPS":
      return ["प्रति क्विंटल", "प्रति किलो", "प्रति बोरी", "कुल कीमत"];
    case "LIVESTOCK":
      return ["कुल कीमत", "प्रति पशु", "प्रति किलो"];
    case "MACHINERY":
      return ["कुल कीमत", "प्रति नग"];
    case "LAND":
      return ["प्रति कट्ठा", "प्रति बीघा", "प्रति एकड़", "प्रति डिसमिल", "कुल कीमत"];
    case "SEEDS":
      return ["प्रति बोरी", "प्रति पैकेट", "प्रति किलो", "प्रति लीटर", "कुल कीमत"];
  }
}

function getDefaultPriceUnit(categoryId: CategoryId, modeId: ModeId): string {
  const opts = getPriceUnitOptions(categoryId, modeId);
  return opts[0] || "कुल कीमत";
}

function findEnLabel(list: ChipOption[], hiOrEn: string): string {
  const q = hiOrEn.trim().toLowerCase();
  const hit = list.find((c) => c.hi.toLowerCase() === q || c.en.toLowerCase() === q);
  return hit ? hit.en : hiOrEn.trim();
}

export const CreateListingModal: React.FC<CreateListingModalProps> = ({
  languageCode,
  userId,
  profile,
  defaultCategory = "CROPS",
  defaultMode = "SELL",
  onClose,
  onPublished,
}) => {
  const isEn = languageCode === "en";
  const t = TRANSLATIONS[languageCode];

  const [categoryId, setCategoryId] = useState<CategoryId>(defaultCategory);
  const [modeId, setModeId] = useState<ModeId>(defaultMode);

  // Smart Category Fields — CROPS
  const [cropName, setCropName] = useState("");
  const [cropVariety, setCropVariety] = useState("");
  const [cropQty, setCropQty] = useState("");
  const [cropUnit, setCropUnit] = useState("क्विंटल");
  const [cropQuality, setCropQuality] = useState("");

  // Smart Category Fields — LIVESTOCK
  const [animalName, setAnimalName] = useState("");
  const [animalBreed, setAnimalBreed] = useState("");
  const [animalWeightKg, setAnimalWeightKg] = useState("");
  const [animalAgeMilk, setAnimalAgeMilk] = useState("");
  const [animalCount, setAnimalCount] = useState("1");

  // Smart Category Fields — MACHINERY
  const [machineName, setMachineName] = useState("");
  const [machineBrand, setMachineBrand] = useState("");
  const [machineYear, setMachineYear] = useState("");
  const [machinePower, setMachinePower] = useState("");

  // Smart Category Fields — LAND
  const [landType, setLandType] = useState("सिंचित खेत");
  const [landArea, setLandArea] = useState("");
  const [landUnit, setLandUnit] = useState("कट्ठा");
  const [landFeatures, setLandFeatures] = useState<string[]>([]);

  // Smart Category Fields — SEEDS
  const [seedName, setSeedName] = useState("");
  const [seedBrand, setSeedBrand] = useState("");
  const [seedQty, setSeedQty] = useState("");
  const [seedUnit, setSeedUnit] = useState("बोरी");

  // Common Fields
  const [customTitleHi, setCustomTitleHi] = useState("");
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);
  const [priceRupees, setPriceRupees] = useState("");
  const [priceUnitHi, setPriceUnitHi] = useState(() =>
    getDefaultPriceUnit(defaultCategory, defaultMode)
  );
  const [extraNotes, setExtraNotes] = useState("");
  const [sellerName, setSellerName] = useState(profile.farmerName || "");
  const [phone, setPhone] = useState((profile.phone || "").replace(/^\+91/, ""));
  const [photos, setPhotos] = useState<PhotoCheckItem[]>([]);

  // Optional Video Link at the very bottom
  const [videoUrlInput, setVideoUrlInput] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [rejectedReason, setRejectedReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleCategoryChange = (nextCat: CategoryId) => {
    setCategoryId(nextCat);
    setPriceUnitHi(getDefaultPriceUnit(nextCat, modeId));
    setErrorMsg("");
    setRejectedReason("");
    if (!titleManuallyEdited) {
      setCustomTitleHi("");
    }
  };

  const handleModeChange = (nextMode: ModeId) => {
    setModeId(nextMode);
    setPriceUnitHi(getDefaultPriceUnit(categoryId, nextMode));
    setErrorMsg("");
  };

  const toggleLandFeature = (feat: string) => {
    setLandFeatures((prev) =>
      prev.includes(feat) ? prev.filter((item) => item !== feat) : [...prev, feat]
    );
  };

  // Auto-compose clean title, quantity, and structured summary from category fields
  const smartSummary = useMemo(() => {
    let autoTitleHi = "";
    let autoTitleEn = "";
    let autoQtyHi = "";
    const detailLines: string[] = [];

    if (categoryId === "CROPS") {
      const name = cropName.trim();
      const variety = cropVariety.trim();
      const qty = cropQty.trim();
      const nameEn = name ? findEnLabel(CROP_CHIPS, name) : "";

      if (name) {
        autoTitleHi = [name, variety ? `(${variety})` : "", qty ? `- ${qty} ${cropUnit}` : ""]
          .filter(Boolean)
          .join(" ");
        autoTitleEn = [nameEn, variety ? `(${variety})` : "", qty ? `- ${qty} ${findEnLabel(CROP_UNITS, cropUnit)}` : ""]
          .filter(Boolean)
          .join(" ");
        detailLines.push(`फ़सल का नाम: ${name}`);
      }
      if (variety) detailLines.push(`किस्म: ${variety}`);
      if (qty) {
        autoQtyHi = `${qty} ${cropUnit}`;
        detailLines.push(`मात्रा: ${qty} ${cropUnit}`);
      }
      if (cropQuality) detailLines.push(`गुणवत्ता: ${cropQuality}`);
    } else if (categoryId === "LIVESTOCK") {
      const name = animalName.trim();
      const breed = animalBreed.trim();
      const wt = animalWeightKg.trim();
      const count = animalCount.trim();
      const numCount = Number(count) > 1 ? Number(count) : 1;
      const nameEn = name ? findEnLabel(ANIMAL_CHIPS, name) : "";

      if (name) {
        autoTitleHi = [
          breed ? `${breed} ${name}` : name,
          wt ? `- ${wt} किलो` : "",
          numCount > 1 ? `(${numCount} पशु)` : "",
        ]
          .filter(Boolean)
          .join(" ");
        autoTitleEn = [
          breed ? `${breed} ${nameEn}` : nameEn,
          wt ? `- ${wt} kg` : "",
          numCount > 1 ? `(${numCount} animals)` : "",
        ]
          .filter(Boolean)
          .join(" ");
        detailLines.push(`पशु का नाम: ${name}`);
      }
      if (breed) detailLines.push(`नस्ल: ${breed}`);
      if (wt) {
        autoQtyHi = `${wt} किलो वज़न${numCount > 1 ? ` · ${numCount} पशु` : ""}`;
        detailLines.push(`वज़न: ${wt} किलो (KG)`);
      } else if (numCount > 1) {
        autoQtyHi = `${numCount} पशु`;
      } else if (name) {
        autoQtyHi = `1 ${name}`;
      }
      if (numCount > 1) detailLines.push(`संख्या: ${numCount} पशु`);
      if (animalAgeMilk.trim()) detailLines.push(`उम्र / दूध क्षमता: ${animalAgeMilk.trim()}`);
    } else if (categoryId === "MACHINERY") {
      const name = machineName.trim();
      const brand = machineBrand.trim();
      const year = machineYear.trim();
      const power = machinePower.trim();
      const nameEn = name ? findEnLabel(MACHINE_CHIPS, name) : "";

      if (name || brand) {
        autoTitleHi = [
          brand || "",
          name || "",
          year ? `(${year})` : "",
          modeId === "RENT" ? "- किराए पर" : "",
        ]
          .filter(Boolean)
          .join(" ");
        autoTitleEn = [
          brand || "",
          nameEn || "",
          year ? `(${year})` : "",
          modeId === "RENT" ? "- For Rent" : "",
        ]
          .filter(Boolean)
          .join(" ");
      }
      if (name) detailLines.push(`मशीन: ${name}`);
      if (brand) detailLines.push(`कंपनी / मॉडल: ${brand}`);
      if (year) detailLines.push(`मॉडल साल: ${year}`);
      if (power) {
        autoQtyHi = power;
        detailLines.push(`ताकत / स्थिति: ${power}`);
      } else if (year) {
        autoQtyHi = `मॉडल ${year}`;
      } else if (name) {
        autoQtyHi = `1 ${name}`;
      }
    } else if (categoryId === "LAND") {
      const area = landArea.trim();
      const type = landType.trim() || "खेती की ज़मीन";
      const typeEn = findEnLabel(LAND_TYPE_CHIPS, type);
      const unitEn = findEnLabel(LAND_UNITS, landUnit);

      if (area) {
        autoQtyHi = `${area} ${landUnit}`;
        autoTitleHi = `${area} ${landUnit} ${type}${modeId === "RENT" ? " (पट्टे/किराए पर)" : ""}`;
        autoTitleEn = `${area} ${unitEn} ${typeEn}${modeId === "RENT" ? " (For Lease)" : ""}`;
        detailLines.push(`क्षेत्रफल: ${area} ${landUnit}`);
      } else {
        autoTitleHi = type;
        autoTitleEn = typeEn;
      }
      detailLines.push(`ज़मीन का प्रकार: ${type}`);
      if (landFeatures.length > 0) detailLines.push(`सुविधाएँ: ${landFeatures.join(", ")}`);
    } else if (categoryId === "SEEDS") {
      const name = seedName.trim();
      const brand = seedBrand.trim();
      const qty = seedQty.trim();
      const nameEn = name ? findEnLabel(SEED_CHIPS, name) : "";

      if (name) {
        autoTitleHi = [brand ? `${brand}` : "", name, qty ? `- ${qty} ${seedUnit}` : ""]
          .filter(Boolean)
          .join(" ");
        autoTitleEn = [
          brand ? `${brand}` : "",
          nameEn,
          qty ? `- ${qty} ${findEnLabel(SEED_UNITS, seedUnit)}` : "",
        ]
          .filter(Boolean)
          .join(" ");
        detailLines.push(`बीज / खाद: ${name}`);
      }
      if (brand) detailLines.push(`कंपनी / ब्रांड: ${brand}`);
      if (qty) {
        autoQtyHi = `${qty} ${seedUnit}`;
        detailLines.push(`मात्रा: ${qty} ${seedUnit}`);
      }
    }

    const finalTitleHi = (titleManuallyEdited ? customTitleHi : autoTitleHi).trim();
    const finalTitleEn = (titleManuallyEdited ? customTitleHi : autoTitleEn || autoTitleHi).trim();
    const structuredDesc = [detailLines.join(" | "), extraNotes.trim()].filter(Boolean).join("\n");

    return {
      autoTitleHi,
      autoTitleEn,
      finalTitleHi,
      finalTitleEn,
      autoQtyHi,
      detailLines,
      structuredDesc,
    };
  }, [
    categoryId,
    modeId,
    cropName,
    cropVariety,
    cropQty,
    cropUnit,
    cropQuality,
    animalName,
    animalBreed,
    animalWeightKg,
    animalAgeMilk,
    animalCount,
    machineName,
    machineBrand,
    machineYear,
    machinePower,
    landType,
    landArea,
    landUnit,
    landFeatures,
    seedName,
    seedBrand,
    seedQty,
    seedUnit,
    titleManuallyEdited,
    customTitleHi,
    extraNotes,
  ]);

  const parsedVideo = useMemo(() => validateAndParseVideoUrl(videoUrlInput), [videoUrlInput]);
  const priceUnitOptions = useMemo(() => getPriceUnitOptions(categoryId, modeId), [categoryId, modeId]);

  const verifySinglePhoto = async (photoId: string, uri: string, targetCategory: CategoryId) => {
    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, status: "checking", reason: undefined } : p))
    );
    try {
      const res = await fetch("/api/ai/check-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photoDataUrl: uri,
          categoryId: targetCategory,
          languageCode,
        }),
      });
      if (!res.ok) {
        throw new Error("Photo check failed");
      }
      const data = (await res.json()) as {
        status?: ModerationStatus;
        detectedItem?: string;
        reason?: string;
      };
      const nextStatus: "APPROVED" | "REJECTED" | "PENDING" =
        data.status === "APPROVED" || data.status === "REJECTED" || data.status === "PENDING"
          ? data.status
          : "PENDING";
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                status: nextStatus,
                detectedItem: data.detectedItem || "",
                reason: data.reason || "",
              }
            : p
        )
      );
    } catch {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                status: "PENDING",
                reason: isEn
                  ? "Could not verify right now. Will recheck on submit."
                  : "अभी जांच नहीं हो सकी — सबमिट करने पर दोबारा जांच होगी।",
              }
            : p
        )
      );
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg("");
    setRejectedReason("");
    try {
      const remaining = 6 - photos.length;
      const picked = files.slice(0, remaining);
      const compressed = await Promise.all(
        picked.map((f) =>
          compressImageWithStats(f, {
            maxWidth: 640,
            quality: 0.68,
            maxBytes: 70 * 1024,
            minWidth: 340,
            minQuality: 0.36,
          })
        )
      );
      const newItems: PhotoCheckItem[] = compressed.map((res, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        uri: res.dataUrl,
        originalBytes: res.originalBytes,
        compressedBytes: res.compressedBytes,
        status: "checking",
      }));
      setPhotos((prev) => [...prev, ...newItems].slice(0, 6));
      for (const item of newItems) {
        void verifySinglePhoto(item.id, item.uri, categoryId);
      }
    } catch {
      setErrorMsg(
        isEn
          ? "Could not read photo. Please choose a JPG or PNG image."
          : "फोटो पढ़ने में समस्या आई। कृपया JPG या PNG फोटो चुनें।"
      );
    } finally {
      e.target.value = "";
    }
  };

  const removePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setRejectedReason("");
  };

  const checkingCount = photos.filter((p) => p.status === "checking").length;
  const approvedCount = photos.filter((p) => p.status === "APPROVED").length;
  const rejectedPhotos = photos.filter((p) => p.status === "REJECTED");
  const pendingCount = photos.filter((p) => p.status === "PENDING").length;
  const totalOriginalBytes = photos.reduce((sum, p) => sum + (p.originalBytes || 0), 0);
  const totalCompressedBytes = photos.reduce((sum, p) => sum + (p.compressedBytes || 0), 0);
  const savedPercent =
    totalOriginalBytes > totalCompressedBytes && totalOriginalBytes > 0
      ? Math.round(((totalOriginalBytes - totalCompressedBytes) / totalOriginalBytes) * 100)
      : 0;

  const validateBeforeSubmit = (): string | null => {
    if (checkingCount > 0) {
      return isEn
        ? "Please wait a moment while AI finishes checking your uploaded photo."
        : "कृपया 1-2 सेकंड रुकें, AI आपकी फ़ोटो की जांच कर रहा है।";
    }
    if (categoryId === "CROPS" && !cropName.trim() && !smartSummary.finalTitleHi) {
      return isEn ? "Please enter the crop name." : "कृपया फसल का नाम चुनें या लिखें।";
    }
    if (categoryId === "CROPS" && !cropQty.trim()) {
      return isEn
        ? "Please enter crop quantity (e.g. quintal/kg)."
        : "कृपया बताएं कि फसल कितनी है (क्विंटल / किलो / बोरी)।";
    }
    if (categoryId === "LIVESTOCK" && !animalName.trim() && !smartSummary.finalTitleHi) {
      return isEn ? "Please enter the animal name." : "कृपया पशु का नाम चुनें या लिखें (गाय, भैंस, बकरी आदि)।";
    }
    if (categoryId === "LIVESTOCK" && !animalWeightKg.trim()) {
      return isEn
        ? "Please enter the animal's approximate weight in KG."
        : "कृपया पशु का अनुमानित वज़न किलो (KG) में लिखें।";
    }
    if (categoryId === "MACHINERY" && !machineName.trim() && !machineBrand.trim() && !smartSummary.finalTitleHi) {
      return isEn ? "Please enter the machine name or model." : "कृपया मशीन का नाम या मॉडल लिखें।";
    }
    if (categoryId === "LAND" && !landArea.trim()) {
      return isEn
        ? "Please enter land size (Kattha / Bigha / Acre)."
        : "कृपया बताएं कि ज़मीन कितनी है (कट्ठा / बीघा / एकड़)।";
    }
    if (categoryId === "SEEDS" && !seedName.trim() && !smartSummary.finalTitleHi) {
      return isEn ? "Please enter seed or fertilizer name." : "कृपया बीज या खाद का नाम लिखें।";
    }
    if (!smartSummary.finalTitleHi) {
      return isEn ? "Please enter item details." : "कृपया सामान की जानकारी दर्ज करें।";
    }
    if (!priceRupees || Number(priceRupees) <= 0) {
      return isEn ? "Please enter a valid price (₹)." : "कृपया सही कीमत (₹) दर्ज करें।";
    }
    if (videoUrlInput.trim() && !parsedVideo.valid) {
      return isEn ? parsedVideo.errorEn || "Invalid video link." : parsedVideo.errorHi || "सही वीडियो लिंक डालें।";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRejectedReason("");
    setErrorMsg("");

    if (rejectedPhotos.length > 0) {
      setRejectedReason(
        rejectedPhotos[0].reason ||
          (isEn
            ? "Please remove the rejected non-farm photo before publishing."
            : "कृपया पहले लाल (अस्वीकार) फ़ोटो हटाएं और खेती से जुड़ी सही फ़ोटो लगाएं।")
      );
      return;
    }

    const validationError = validateBeforeSubmit();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    setStatusMessage(t.aiCheckingMsg);

    const finalTitleHi = smartSummary.finalTitleHi.slice(0, 160);
    const finalTitleEn = (smartSummary.finalTitleEn || smartSummary.finalTitleHi).slice(0, 160);
    const finalQtyHi = (smartSummary.autoQtyHi || "1 नग").slice(0, 100);
    const finalDescHi = (smartSummary.structuredDesc || finalTitleHi).slice(0, 1000);
    const finalVideoUrl = parsedVideo.valid ? parsedVideo.normalizedUrl : "";

    const photoUris = photos.map((p) => p.uri);
    let moderationStatus: ModerationStatus = "PENDING";
    let moderationReason = "";

    try {
      const res = await fetch("/api/ai/moderate-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleHi: finalTitleHi,
          titleEn: finalTitleEn,
          categoryId,
          modeId,
          descriptionHi: finalDescHi,
          priceRupees: Number(priceRupees),
          photoDataUrls: photoUris,
          languageCode,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { status?: ModerationStatus; reason?: string };
        moderationStatus =
          data.status === "APPROVED" || data.status === "REJECTED" || data.status === "PENDING"
            ? data.status
            : "PENDING";
        moderationReason = data.reason || "";
      } else {
        moderationStatus = "PENDING";
        moderationReason = "AI जांच सेवा से संपर्क नहीं हो सका — Pending में सहेजा गया।";
      }
    } catch {
      moderationStatus = "PENDING";
      moderationReason = "ऑफ़लाइन / नेटवर्क त्रुटि — विज्ञापन Pending में सहेजा गया।";
    }

    if (moderationStatus === "REJECTED") {
      setRejectedReason(
        moderationReason ||
          "यह फोटो या विवरण खेती-किसानी (फसल, पशु, ट्रैक्टर, ज़मीन, बीज-खाद) से जुड़ा नहीं है।"
      );
      setSubmitting(false);
      setStatusMessage("");
      return;
    }

    try {
      await createListing({
        userId,
        titleHi: finalTitleHi,
        titleEn: finalTitleEn,
        categoryId,
        modeId,
        priceRupees: Number(priceRupees),
        priceUnitHi: priceUnitHi.trim() || getDefaultPriceUnit(categoryId, modeId),
        quantityHi: finalQtyHi,
        descriptionHi: finalDescHi,
        sellerName: sellerName.trim() || profile.farmerName || "किसान भाई",
        phone: phone.trim() || profile.phone,
        state: profile.state,
        district: profile.district,
        block: profile.block,
        panchayat: profile.panchayat,
        village: profile.village,
        latitude: profile.latitude,
        longitude: profile.longitude,
        photoUris,
        videoUrl: finalVideoUrl,
        moderationStatus,
        moderationReason,
      });

      onPublished(moderationStatus);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "विज्ञापन सेव करने में त्रुटि आई।");
    } finally {
      setSubmitting(false);
      setStatusMessage("");
    }
  };

  const categoryMeta: Array<{ id: CategoryId; Icon: React.FC<{ className?: string }> }> = [
    { id: "CROPS", Icon: Sprout },
    { id: "LIVESTOCK", Icon: PawPrint },
    { id: "MACHINERY", Icon: Tractor },
    { id: "LAND", Icon: MapIcon },
    { id: "SEEDS", Icon: Package },
  ];
  const modes: ModeId[] = ["SELL", "RENT"];

  const renderChip = (
    opt: ChipOption,
    selected: boolean,
    onClick: () => void,
    keyPrefix: string
  ) => (
    <button
      key={`${keyPrefix}-${opt.hi}`}
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
        selected
          ? "bg-[#14532D] text-white border-[#14532D]"
          : "bg-white text-[#161C15] border-[#D4D4CC] hover:border-[#14532D]"
      }`}
    >
      {isEn ? opt.en : opt.hi}
    </button>
  );

  const smartCardHeading = (() => {
    switch (categoryId) {
      case "CROPS":
        return isEn ? "Crop Details" : "फ़सल की जानकारी";
      case "LIVESTOCK":
        return isEn ? "Animal Details & Weight (KG)" : "पशु की जानकारी व वज़न (KG)";
      case "MACHINERY":
        return isEn ? "Machine / Tractor Details" : "मशीनरी / ट्रैक्टर की जानकारी";
      case "LAND":
        return isEn ? "Land Type & Size (Kattha / Acre)" : "ज़मीन का प्रकार व नाप (कट्ठा / एकड़)";
      case "SEEDS":
        return isEn ? "Seeds / Fertilizer Details" : "बीज व खाद की जानकारी";
    }
  })();

  const pricePlaceholder = (() => {
    switch (categoryId) {
      case "CROPS":
        return "2400";
      case "LIVESTOCK":
        return "45000";
      case "MACHINERY":
        return modeId === "RENT" ? "800" : "450000";
      case "LAND":
        return "150000";
      case "SEEDS":
        return "1350";
    }
  })();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.createListingTitle}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl border border-[#E0E0D8] shadow-2xl max-w-2xl w-full max-h-[92vh] sm:my-auto overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#0B331B] to-[#14532D] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold leading-tight">{t.createListingTitle}</h2>
            <p className="text-[11px] text-white/80 mt-0.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#FFD54F]" />
              {isEn
                ? "Smart fields change automatically for crop, animal, land & machine"
                : "फ़सल, पशु, ज़मीन या मशीनरी चुनते ही सही खाने अपने-आप आ जाएंगे"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {rejectedReason && (
            <div className="rounded-2xl bg-red-50 border border-red-300 p-4 text-red-900 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
                <span>{t.aiRejectedTitle}</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed">{rejectedReason}</p>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-amber-950 text-xs sm:text-sm flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Category Selector */}
          <div>
            <label className="block text-xs font-bold text-[#161C15] mb-1.5">
              {isEn ? "1. What do you want to list?" : "1. आप क्या बेचना या किराए पर देना चाहते हैं?"}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {categoryMeta.map(({ id, Icon }) => {
                const active = categoryId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleCategoryChange(id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                      active
                        ? "bg-[#14532D] text-white border-[#14532D] shadow-xs"
                        : "bg-white text-[#161C15] border-[#D4D4CC] hover:border-[#14532D]"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#FFD54F]" : "text-[#14532D]"}`} />
                    <span className="truncate">{t.categories[id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Mode Selector */}
          <div>
            <label className="block text-xs font-bold text-[#161C15] mb-1.5">
              {t.modeLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeChange(m)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    modeId === m
                      ? "bg-[#E65100] text-white border-[#E65100]"
                      : "bg-white text-[#161C15] border-[#D4D4CC] hover:border-[#E65100]"
                  }`}
                >
                  {t.modes[m]}
                </button>
              ))}
            </div>
          </div>

          {/* 3. SMART CATEGORY-SPECIFIC FORM SECTION */}
          <section className="rounded-2xl bg-[#F4F8F4] border border-[#C6DEC8] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0B331B] flex items-center gap-2">
                {categoryId === "CROPS" && <Sprout className="w-4 h-4 text-[#14532D]" />}
                {categoryId === "LIVESTOCK" && <PawPrint className="w-4 h-4 text-[#14532D]" />}
                {categoryId === "MACHINERY" && <Tractor className="w-4 h-4 text-[#14532D]" />}
                {categoryId === "LAND" && <MapIcon className="w-4 h-4 text-[#14532D]" />}
                {categoryId === "SEEDS" && <Package className="w-4 h-4 text-[#14532D]" />}
                <span>2. {smartCardHeading}</span>
              </h3>
              <span className="text-[10px] font-bold text-[#14532D] bg-white px-2 py-0.5 rounded border border-[#C6DEC8]">
                {t.categories[categoryId]}
              </span>
            </div>

            {/* CROPS SMART FIELDS */}
            {categoryId === "CROPS" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "Crop Name *" : "फ़सल का नाम चुनें या लिखें *"}
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {CROP_CHIPS.map((chip) =>
                      renderChip(
                        chip,
                        cropName === chip.hi,
                        () => setCropName(chip.hi),
                        "crop"
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={cropName}
                    onChange={(e) => setCropName(e.target.value)}
                    placeholder={isEn ? "Or type crop name (e.g. Wheat, Paddy)" : "या फ़सल का नाम लिखें (जैसे: गेहूँ, धान, मक्का)"}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "How much crop (Quantity) *" : "फ़सल कितनी है? *"}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        value={cropQty}
                        onChange={(e) => setCropQty(e.target.value)}
                        placeholder={isEn ? "e.g. 20" : "जैसे: 20"}
                        className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm tabular-nums outline-none"
                      />
                      <select
                        value={cropUnit}
                        onChange={(e) => setCropUnit(e.target.value)}
                        aria-label={isEn ? "Crop unit" : "फ़सल की इकाई"}
                        className="w-28 sm:w-32 px-2.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm font-semibold text-[#161C15] outline-none"
                      >
                        {CROP_UNITS.map((u) => (
                          <option key={u.hi} value={u.hi}>
                            {isEn ? u.en : u.hi}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Variety (Optional)" : "किस्म (वैकल्पिक)"}
                    </label>
                    <input
                      type="text"
                      value={cropVariety}
                      onChange={(e) => setCropVariety(e.target.value)}
                      placeholder={isEn ? "e.g. Sharbati" : "जैसे: शरबती / बासमती"}
                      className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "Crop Quality (Optional)" : "फ़सल की गुणवत्ता (वैकल्पिक)"}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CROP_QUALITIES.map((chip) =>
                      renderChip(
                        chip,
                        cropQuality === chip.hi,
                        () => setCropQuality((prev) => (prev === chip.hi ? "" : chip.hi)),
                        "crop-q"
                      )
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* LIVESTOCK SMART FIELDS */}
            {categoryId === "LIVESTOCK" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "Animal Name / Type *" : "पशु का नाम चुनें या लिखें *"}
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {ANIMAL_CHIPS.map((chip) =>
                      renderChip(
                        chip,
                        animalName === chip.hi,
                        () => setAnimalName(chip.hi),
                        "animal"
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={animalName}
                    onChange={(e) => setAnimalName(e.target.value)}
                    placeholder={isEn ? "Or type animal (e.g. Cow, Buffalo, Goat)" : "या पशु का नाम लिखें (जैसे: गाय, भैंस, बकरी)"}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Animal Weight (in KG) *" : "पशु कितने किलो (KG) का है? *"}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="any"
                        min={1}
                        value={animalWeightKg}
                        onChange={(e) => setAnimalWeightKg(e.target.value)}
                        placeholder={isEn ? "e.g. 420" : "जैसे: 420"}
                        className="w-full pl-3.5 pr-16 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm font-semibold tabular-nums outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#14532D]">
                        {isEn ? "KG" : "किलो"}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Breed (Optional)" : "नस्ल (वैकल्पिक)"}
                    </label>
                    <input
                      type="text"
                      value={animalBreed}
                      onChange={(e) => setAnimalBreed(e.target.value)}
                      placeholder={isEn ? "e.g. Murrah, Sahiwal" : "जैसे: मुर्रा / साहीवाल / देसी"}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Age / Milk per day" : "उम्र / रोज़ दूध क्षमता"}
                    </label>
                    <input
                      type="text"
                      value={animalAgeMilk}
                      onChange={(e) => setAnimalAgeMilk(e.target.value)}
                      placeholder={isEn ? "e.g. 4 yrs, 12L/day" : "जैसे: 4 साल / 12 लीटर"}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Number of animals" : "कितने पशु हैं?"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={animalCount}
                      onChange={(e) => setAnimalCount(e.target.value)}
                      placeholder="1"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm tabular-nums outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* MACHINERY SMART FIELDS */}
            {categoryId === "MACHINERY" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "Machine Type *" : "मशीन का नाम चुनें या लिखें *"}
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {MACHINE_CHIPS.map((chip) =>
                      renderChip(
                        chip,
                        machineName === chip.hi,
                        () => setMachineName(chip.hi),
                        "mach"
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={machineName}
                    onChange={(e) => setMachineName(e.target.value)}
                    placeholder={isEn ? "Or type machine name" : "या मशीन का नाम लिखें (जैसे: ट्रैक्टर, थ्रेशर)"}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Brand / Model" : "कंपनी / मॉडल"}
                    </label>
                    <input
                      type="text"
                      value={machineBrand}
                      onChange={(e) => setMachineBrand(e.target.value)}
                      placeholder={isEn ? "e.g. Mahindra 575" : "जैसे: महिंद्रा 575 DI"}
                      className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Model Year" : "मॉडल साल"}
                    </label>
                    <input
                      type="number"
                      min={1980}
                      max={2030}
                      value={machineYear}
                      onChange={(e) => setMachineYear(e.target.value)}
                      placeholder="2022"
                      className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "HP / Condition" : "ताकत (HP) / स्थिति"}
                    </label>
                    <input
                      type="text"
                      value={machinePower}
                      onChange={(e) => setMachinePower(e.target.value)}
                      placeholder={isEn ? "e.g. 45 HP" : "जैसे: 45 HP / चालू"}
                      className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* LAND SMART FIELDS */}
            {categoryId === "LAND" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "Land Type" : "ज़मीन का प्रकार चुनें"}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {LAND_TYPE_CHIPS.map((chip) =>
                      renderChip(
                        chip,
                        landType === chip.hi,
                        () => setLandType(chip.hi),
                        "land-t"
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "How much land (Size & Unit) *" : "ज़मीन कितनी है? (संख्या और कट्ठा / बीघा / एकड़ चुनें) *"}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="number"
                      step="any"
                      min={0.01}
                      value={landArea}
                      onChange={(e) => setLandArea(e.target.value)}
                      placeholder={isEn ? "Enter area (e.g. 10 or 2.5)" : "नाप लिखें (जैसे: 10 या 2.5)"}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm font-semibold tabular-nums outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {LAND_UNITS.map((u) => (
                        <button
                          key={u.hi}
                          type="button"
                          onClick={() => setLandUnit(u.hi)}
                          className={`px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                            landUnit === u.hi
                              ? "bg-[#E65100] text-white border-[#E65100]"
                              : "bg-white text-[#161C15] border-[#C6DEC8] hover:border-[#E65100]"
                          }`}
                        >
                          {isEn ? u.en : u.hi}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "Facilities / Papers (Optional)" : "ज़मीन की सुविधाएँ / कागज़ात (वैकल्पिक)"}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {LAND_FEATURE_CHIPS.map((chip) =>
                      renderChip(
                        chip,
                        landFeatures.includes(chip.hi),
                        () => toggleLandFeature(chip.hi),
                        "land-f"
                      )
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SEEDS & FERTILIZER SMART FIELDS */}
            {categoryId === "SEEDS" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#161C15] mb-1.5">
                    {isEn ? "Seed / Fertilizer Name *" : "बीज या खाद का नाम चुनें या लिखें *"}
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {SEED_CHIPS.map((chip) =>
                      renderChip(
                        chip,
                        seedName === chip.hi,
                        () => setSeedName(chip.hi),
                        "seed"
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={seedName}
                    onChange={(e) => setSeedName(e.target.value)}
                    placeholder={isEn ? "Or type product name" : "या नाम लिखें (जैसे: धान बीज, यूरिया, DAP)"}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Quantity / Pack Size" : "मात्रा / पैक साइज"}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        value={seedQty}
                        onChange={(e) => setSeedQty(e.target.value)}
                        placeholder={isEn ? "e.g. 5" : "जैसे: 5"}
                        className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm tabular-nums outline-none"
                      />
                      <select
                        value={seedUnit}
                        onChange={(e) => setSeedUnit(e.target.value)}
                        aria-label={isEn ? "Seed unit" : "बीज इकाई"}
                        className="w-28 sm:w-32 px-2.5 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm font-semibold text-[#161C15] outline-none"
                      >
                        {SEED_UNITS.map((u) => (
                          <option key={u.hi} value={u.hi}>
                            {isEn ? u.en : u.hi}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#161C15] mb-1">
                      {isEn ? "Brand (Optional)" : "कंपनी / ब्रांड"}
                    </label>
                    <input
                      type="text"
                      value={seedBrand}
                      onChange={(e) => setSeedBrand(e.target.value)}
                      placeholder={isEn ? "e.g. IFFCO" : "जैसे: IFFCO"}
                      className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#C6DEC8] focus:border-[#14532D] text-sm outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Live Auto-Generated Ad Heading Preview */}
            {smartSummary.finalTitleHi && (
              <div className="pt-2 border-t border-[#C6DEC8] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-[#14532D]">
                    {isEn ? "Ad Title Preview (editable)" : "आपका विज्ञापन शीर्षक (चाहें तो बदल सकते हैं)"}
                  </label>
                  {titleManuallyEdited && smartSummary.autoTitleHi && (
                    <button
                      type="button"
                      onClick={() => {
                        setTitleManuallyEdited(false);
                        setCustomTitleHi("");
                      }}
                      className="text-[11px] font-semibold text-[#E65100] hover:underline cursor-pointer"
                    >
                      {isEn ? "Reset auto" : "अपने-आप बनाएं"}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={titleManuallyEdited ? customTitleHi : smartSummary.autoTitleHi}
                  onChange={(e) => {
                    setTitleManuallyEdited(true);
                    setCustomTitleHi(e.target.value);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#14532D]/40 focus:border-[#14532D] text-sm font-bold text-[#0B331B] outline-none"
                />
              </div>
            )}
          </section>

          {/* 4. Price & Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#161C15] mb-1">
                3. {t.priceLabel} *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#14532D]">
                  ₹
                </span>
                <input
                  type="number"
                  min={1}
                  value={priceRupees}
                  onChange={(e) => setPriceRupees(e.target.value)}
                  placeholder={pricePlaceholder}
                  className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-[#D4D4CC] focus:border-[#14532D] text-sm font-bold tabular-nums outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#161C15] mb-1">
                {t.priceUnitLabel}
              </label>
              <select
                value={priceUnitOptions.includes(priceUnitHi) ? priceUnitHi : priceUnitOptions[0]}
                onChange={(e) => setPriceUnitHi(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4CC] focus:border-[#14532D] bg-white text-sm font-semibold text-[#161C15] outline-none"
              >
                {priceUnitOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5. Photos with Instant Live AI Verification */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-[#161C15]">
                4. {t.photosLabel} ({photos.length}/6)
              </label>
              {photos.length > 0 && (
                <span className="text-[11px] font-semibold flex items-center gap-1.5">
                  {checkingCount > 0 && (
                    <span className="text-[#14532D] inline-flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {isEn ? "Checking..." : "AI जांच जारी..."}
                    </span>
                  )}
                  {approvedCount > 0 && (
                    <span className="text-[#14532D] inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {approvedCount} {isEn ? "OK" : "सही"}
                    </span>
                  )}
                  {rejectedPhotos.length > 0 && (
                    <span className="text-[#C62828] inline-flex items-center gap-0.5">
                      <XCircle className="w-3.5 h-3.5" />
                      {rejectedPhotos.length} {isEn ? "Rejected" : "अस्वीकार"}
                    </span>
                  )}
                  {pendingCount > 0 && (
                    <span className="text-[#B45309] inline-flex items-center gap-0.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {pendingCount}
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {photos.map((photo) => {
                const borderClass =
                  photo.status === "APPROVED"
                    ? "border-[#2E7D32] ring-2 ring-[#2E7D32]/20"
                    : photo.status === "REJECTED"
                    ? "border-[#C62828] ring-2 ring-[#C62828]/25"
                    : photo.status === "PENDING"
                    ? "border-[#F59E0B] ring-1 ring-[#F59E0B]/30"
                    : "border-[#14532D]/40";
                return (
                  <div
                    key={photo.id}
                    className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 bg-slate-100 ${borderClass}`}
                  >
                    <img
                      src={photo.uri}
                      alt={photo.detectedItem || ""}
                      className={`w-full h-full object-cover transition-opacity ${
                        photo.status === "REJECTED" ? "opacity-55 grayscale-[30%]" : ""
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      className="absolute top-1 right-1 z-10 w-6 h-6 rounded-full bg-black/75 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                      aria-label={isEn ? "Remove photo" : "फ़ोटो हटाएं"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {photo.status === "checking" && (
                      <div className="absolute inset-0 bg-[#0B331B]/65 text-white flex flex-col items-center justify-center gap-1 p-1 text-center">
                        <Loader2 className="w-5 h-5 animate-spin text-[#FFD54F]" />
                        <span className="text-[10px] font-bold leading-tight">
                          {isEn ? "AI Checking..." : "AI जांच..."}
                        </span>
                      </div>
                    )}

                    {photo.status === "APPROVED" && (
                      <div className="absolute bottom-0 inset-x-0 bg-[#14532D]/92 text-white px-1.5 py-1 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#A5D6A7] shrink-0" />
                        <span className="text-[10px] font-bold truncate">
                          {photo.detectedItem || (isEn ? "Approved" : "सही फ़ोटो")}
                        </span>
                      </div>
                    )}

                    {photo.status === "REJECTED" && (
                      <div className="absolute bottom-0 inset-x-0 bg-[#C62828]/95 text-white px-1.5 py-1 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5 text-white shrink-0" />
                        <span className="text-[10px] font-bold truncate">
                          {isEn ? "Not allowed" : "अपलोड नहीं होगी"}
                        </span>
                      </div>
                    )}

                    {photo.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={() => void verifySinglePhoto(photo.id, photo.uri, categoryId)}
                        className="absolute bottom-0 inset-x-0 bg-[#B45309]/92 hover:bg-[#92400E] text-white px-1.5 py-1 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 shrink-0" />
                        <span className="text-[10px] font-bold truncate">
                          {isEn ? "Recheck" : "दोबारा जांचें"}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}

              {photos.length < 6 && (
                <>
                  <label className="aspect-[4/3] rounded-xl border-2 border-dashed border-[#E65100]/55 bg-[#FFF8F1] hover:bg-[#FFEDD5] flex flex-col items-center justify-center gap-1 text-[#C2410C] text-xs font-semibold cursor-pointer p-2 text-center transition-colors">
                    <Camera className="w-5 h-5" />
                    <span className="text-[11px] leading-tight">
                      {isEn ? "Camera" : "कैमरा"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                  </label>
                  <label className="aspect-[4/3] rounded-xl border-2 border-dashed border-[#2E7D32]/50 bg-[#F1F8E9] hover:bg-[#E8F5E9] flex flex-col items-center justify-center gap-1 text-[#14532D] text-xs font-semibold cursor-pointer p-2 text-center transition-colors">
                    <ImagePlus className="w-5 h-5" />
                    <span className="text-[11px] leading-tight">
                      {isEn ? "Gallery" : "गैलरी / फ़ाइल"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                  </label>
                </>
              )}
            </div>

            {photos.length > 0 && totalCompressedBytes > 0 && (
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#535D50] bg-[#FAF8F2] border border-[#E0E0D8] rounded-xl px-3 py-1.5">
                <span>
                  {isEn
                    ? "Auto-compressed for fast upload & low storage"
                    : "कम स्टोरेज और तेज़ अपलोड के लिए फ़ोटो अपने-आप छोटी हो गई"}
                </span>
                <span className="font-num font-bold text-[#14532D] whitespace-nowrap">
                  {savedPercent > 0
                    ? `${formatFileSize(totalOriginalBytes)} → ${formatFileSize(totalCompressedBytes)} (${savedPercent}%)`
                    : formatFileSize(totalCompressedBytes)}
                </span>
              </div>
            )}

            {photos.some((p) => p.status !== "checking") && (
              <div className="space-y-1.5">
                {photos
                  .filter((p) => p.status === "REJECTED")
                  .map((p) => (
                    <div
                      key={`rej-${p.id}`}
                      className="rounded-xl bg-[#FFEBEE] border border-[#EF9A9A] px-3 py-2 text-xs text-[#B71C1C] flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C62828]" />
                        <div className="min-w-0">
                          <span className="font-bold">
                            {isEn ? "Cannot upload this photo" : "यह फ़ोटो अपलोड नहीं होगी"}
                            {p.detectedItem ? ` (${p.detectedItem})` : ""}:{" "}
                          </span>
                          <span>{p.reason}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(p.id)}
                        className="px-2 py-1 rounded-lg bg-[#C62828] hover:bg-[#B71C1C] text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isEn ? "Remove" : "हटाएं"}
                      </button>
                    </div>
                  ))}

                {rejectedPhotos.length === 0 && approvedCount > 0 && checkingCount === 0 && (
                  <div className="rounded-xl bg-[#E8F5E9] border border-[#A5D6A7] px-3 py-2 text-xs text-[#14532D] flex items-center gap-2 font-medium">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn
                        ? `${approvedCount} photo(s) instantly approved by AI — ready to upload!`
                        : `AI ने ${approvedCount} फ़ोटो तुरंत पास कर दी है — अब विज्ञापन अपलोड कर सकते हैं!`}
                    </span>
                  </div>
                )}

                {photos
                  .filter((p) => p.status === "PENDING" && p.reason)
                  .slice(0, 1)
                  .map((p) => (
                    <div
                      key={`pen-${p.id}`}
                      className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] px-3 py-2 text-xs text-[#92400E] flex items-center gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{p.reason}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* 6. Extra Notes */}
          <div>
            <label className="block text-xs font-bold text-[#161C15] mb-1">
              {isEn ? "Extra Details / Notes (Optional)" : "अतिरिक्त जानकारी (वैकल्पिक)"}
            </label>
            <textarea
              rows={2}
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder={
                isEn
                  ? "Any extra details about pickup, negotiation, or condition..."
                  : "जैसे: दाम में थोड़ी बात हो सकती है, गाँव आकर देख सकते हैं..."
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4CC] focus:border-[#14532D] text-sm outline-none"
            />
          </div>

          {/* 7. Seller Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#161C15] mb-1">
                {t.farmerNameLabel}
              </label>
              <input
                type="text"
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4CC] text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#161C15] mb-1">
                {t.phoneLabel}
              </label>
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4CC] text-sm tabular-nums outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#14532D] bg-[#F1F8E9] rounded-xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? "Only farm-related items (crops, livestock, machinery, land, seeds) are approved by AI."
                  : "केवल खेती से जुड़े सामान (फसल, पशु, ट्रैक्टर/मशीनरी, ज़मीन, बीज-खाद) ही AI द्वारा प्रकाशित किए जाएंगे।"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#4A1900] bg-[#FFF3E0] rounded-xl px-3.5 py-2.5">
              <Clock className="w-4 h-4 text-[#E65100] shrink-0" />
              <span>
                {isEn
                  ? "Your ad stays live for 30 days and auto-expires after that. You can renew anytime from Profile."
                  : "आपका विज्ञापन 30 दिन तक बाज़ार में दिखेगा। प्रोफ़ाइल से कभी भी '30 दिन बढ़ाएं' दबाकर फिर से चालू कर सकते हैं।"}
              </span>
            </div>
          </div>

          {/* 8. OPTIONAL VIDEO LINK SECTION — VERY BOTTOM */}
          <section className="rounded-2xl border-2 border-dashed border-[#E65100]/45 bg-[#FFF9F2] p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E65100] text-white flex items-center justify-center shrink-0">
                <Video className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#161C15] leading-snug">
                  {isEn
                    ? "Do you want to share a video? (Optional)"
                    : "क्या आप वीडियो के माध्यम से कुछ बताना चाहते हैं? (वैकल्पिक)"}
                </h3>
                <p className="text-xs text-[#535D50] mt-0.5 leading-relaxed">
                  {isEn
                    ? "Paste any YouTube, Facebook, or Instagram video/reel link so buyers can see your item directly."
                    : "यूट्यूब (YouTube), फेसबुक (Facebook) या इंस्टाग्राम (Instagram) वीडियो/रील का कोई भी लिंक डालें — खरीदार सीधे वीडियो देख सकेंगे।"}
                </p>
              </div>
            </div>

            <div className="relative">
              <input
                type="text"
                inputMode="url"
                value={videoUrlInput}
                onChange={(e) => setVideoUrlInput(e.target.value)}
                placeholder="https://youtu.be/... या https://facebook.com/... या https://instagram.com/..."
                className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-sm outline-none ${
                  videoUrlInput.trim() && !parsedVideo.valid
                    ? "border-[#C62828] focus:border-[#C62828]"
                    : videoUrlInput.trim() && parsedVideo.valid
                    ? "border-[#14532D] focus:border-[#14532D]"
                    : "border-[#E5C9A8] focus:border-[#E65100]"
                }`}
              />
            </div>

            {videoUrlInput.trim() && parsedVideo.valid && parsedVideo.platform !== "none" && (
              <div className="flex items-center justify-between gap-2 text-xs bg-white border border-[#C6DEC8] rounded-xl px-3 py-2 text-[#14532D]">
                <span className="font-bold flex items-center gap-1.5 truncate">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {isEn ? `${parsedVideo.platformLabelEn} attached` : `${parsedVideo.platformLabelHi} जुड़ गया`}
                </span>
                <a
                  href={parsedVideo.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#E65100] hover:underline shrink-0"
                >
                  <span>{isEn ? "Test" : "खोलकर देखें"}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {videoUrlInput.trim() && !parsedVideo.valid && (
              <p className="text-xs font-semibold text-[#C62828] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? parsedVideo.errorEn : parsedVideo.errorHi}</span>
              </p>
            )}
          </section>

          <button
            type="submit"
            disabled={
              submitting ||
              checkingCount > 0 ||
              rejectedPhotos.length > 0 ||
              Boolean(videoUrlInput.trim() && !parsedVideo.valid)
            }
            className="w-full min-h-[50px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:bg-[#CFCBC0] disabled:text-[#566052] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {(submitting || checkingCount > 0) && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? statusMessage
                : checkingCount > 0
                ? isEn
                  ? "Checking photo with AI..."
                  : "AI आपकी फ़ोटो जांच रहा है..."
                : rejectedPhotos.length > 0
                ? isEn
                  ? "Remove rejected photo to continue"
                  : "आगे बढ़ने के लिए अस्वीकार फ़ोटो हटाएं"
                : t.submitListingBtn}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};

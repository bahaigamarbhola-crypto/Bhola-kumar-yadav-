import type { Listing } from "../types";

// Common Hindi/Hinglish/English typo & phonetic mappings for Indian agriculture
const TYPO_AND_SYNONYM_MAP: Array<{ canonical: string; labelHi: string; aliases: string[] }> = [
  {
    canonical: "tractor",
    labelHi: "ट्रैक्टर (Tractor)",
    aliases: ["tractor", "tracter", "trector", "traktor", "trektar", "ट्रैक्टर", "ट्रेक्टर", "mahindra", "swaraj", "sonalika", "eicher", "john deere", "kubota"],
  },
  {
    canonical: "rotavator",
    labelHi: "रोटावेटर (Rotavator)",
    aliases: ["rotavator", "rotwater", "rotavater", "rotawator", "रोटावेटर", "तवा", "cultivator", "kalivator"],
  },
  {
    canonical: "harvester",
    labelHi: "हार्वेस्टर (Harvester)",
    aliases: ["harvester", "harwestar", "harvesterr", "combine", "हार्वेस्टर", "कंबाइन", "thresher", "thresar", "थ्रेशर"],
  },
  {
    canonical: "wheat",
    labelHi: "गेहूँ (Wheat)",
    aliases: ["wheat", "wheet", "weat", "gehu", "gehun", "gehoo", "गेहूँ", "गेहूं", "कनक"],
  },
  {
    canonical: "paddy",
    labelHi: "धान / चावल (Paddy)",
    aliases: ["paddy", "padi", "rice", "dhan", "dhaan", "chawal", "धान", "चावल", "basmati"],
  },
  {
    canonical: "buffalo",
    labelHi: "भैंस (Buffalo)",
    aliases: ["buffalo", "buffelo", "bufalo", "bhains", "bhainsa", "murrah", "भैंस", "मुर्रा"],
  },
  {
    canonical: "cow",
    labelHi: "गाय (Cow)",
    aliases: ["cow", "kow", "gaay", "gai", "gay", "gir", "sahiwal", "hf", "गाय", "गौ"],
  },
  {
    canonical: "goat",
    labelHi: "बकरी (Goat)",
    aliases: ["goat", "gote", "bakri", "bakra", "बकरी", "बकरा"],
  },
  {
    canonical: "seeds",
    labelHi: "बीज-खाद (Seeds & Fertilizer)",
    aliases: ["seed", "seeds", "beej", "bij", "khad", "urea", "dap", "npk", "fertilizer", "fertiliser", "बीज", "खाद", "यूरिया"],
  },
  {
    canonical: "land",
    labelHi: "खेती ज़मीन (Farm Land)",
    aliases: ["land", "khet", "zameen", "jamin", "jameen", "bigha", "acre", "एकड़", "बीघा", "खेत", "ज़मीन"],
  },
  {
    canonical: "pump",
    labelHi: "पानी पंप / मोटर (Water Pump)",
    aliases: ["pump", "pamp", "motor", "submersible", "tubewell", "tullu", "पंप", "मोटर", "सबमर्सिबल"],
  },
];

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export interface SearchResolution {
  correctedTerm: string | null;
  expandedTerms: string[];
}

export function resolveSmartSearchQuery(rawQuery: string): SearchResolution {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return { correctedTerm: null, expandedTerms: [] };

  const tokens = q.split(/\s+/).filter(Boolean);
  const expanded = new Set<string>(tokens);
  expanded.add(q);
  let correctedTerm: string | null = null;

  for (const token of tokens) {
    if (token.length < 3) continue;
    for (const group of TYPO_AND_SYNONYM_MAP) {
      let matchedGroup = false;
      for (const alias of group.aliases) {
        if (alias.includes(token) || token.includes(alias)) {
          matchedGroup = true;
          break;
        }
        if (/^[a-z]+$/.test(token) && /^[a-z]+$/.test(alias) && Math.abs(token.length - alias.length) <= 2) {
          const dist = levenshtein(token, alias);
          if (dist <= (token.length >= 6 ? 2 : 1)) {
            matchedGroup = true;
            if (token !== group.canonical && !group.aliases.includes(token)) {
              correctedTerm = group.labelHi;
            }
            break;
          }
        }
      }
      if (matchedGroup) {
        group.aliases.forEach((a) => expanded.add(a));
        expanded.add(group.canonical);
      }
    }
  }

  return {
    correctedTerm,
    expandedTerms: Array.from(expanded),
  };
}

export function matchesListingFuzzy(listing: Listing, rawQuery: string, extraKeywords: string[] = []): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q && extraKeywords.length === 0) return true;

  const haystack = [
    listing.titleHi,
    listing.titleEn,
    listing.descriptionHi,
    listing.categoryId,
    listing.modeId,
    listing.village,
    listing.panchayat,
    listing.block,
    listing.district,
    listing.state,
    listing.sellerName,
  ]
    .join(" ")
    .toLowerCase();

  const { expandedTerms } = resolveSmartSearchQuery(q);
  const allTerms = [...expandedTerms, ...extraKeywords.map((k) => k.toLowerCase())];

  for (const term of allTerms) {
    if (term && haystack.includes(term)) return true;
  }

  // Fallback word-level fuzzy check on listing words
  const hayWords = haystack.split(/[\s,./-]+/).filter((w) => w.length >= 3);
  const qTokens = q.split(/\s+/).filter((w) => w.length >= 4);
  for (const qt of qTokens) {
    for (const hw of hayWords) {
      if (Math.abs(qt.length - hw.length) <= 2 && levenshtein(qt, hw) <= 2) {
        return true;
      }
    }
  }
  return false;
}

export function calculateDistanceKm(
  lat1: number | null,
  lon1: number | null,
  lat2: number | null,
  lon2: number | null
): number | null {
  if (
    lat1 === null ||
    lon1 === null ||
    lat2 === null ||
    lon2 === null ||
    (lat1 === 0 && lon1 === 0) ||
    (lat2 === 0 && lon2 === 0)
  ) {
    return null;
  }
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export interface CompressedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

export interface CompressImageOptions {
  maxWidth?: number;
  quality?: number;
  maxBytes?: number;
  minWidth?: number;
  minQuality?: number;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(",");
  const b64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.max(0, Math.round((b64Len * 3) / 4));
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function loadImageElement(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "";
    const img = new Image();
    if (objectUrl) {
      img.onload = () => resolve({ img, cleanup: () => URL.revokeObjectURL(objectUrl) });
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Invalid image file"));
      };
      img.src = objectUrl;
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      img.onload = () => resolve({ img, cleanup: () => {} });
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Strongly compresses large camera/gallery images (e.g. 2-10 MB) into lightweight
 * universally compatible JPEGs using adaptive quality + dimension stepping so
 * Firestore docs (1 MB limit) and slow rural networks stay fast and small.
 */
export async function compressImageWithStats(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const {
    maxWidth = 640,
    quality = 0.68,
    maxBytes = 70 * 1024,
    minWidth = 340,
    minQuality = 0.36,
  } = options;

  const { img, cleanup } = await loadImageElement(file);
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable");
    }

    let currentMaxDim = maxWidth;
    let currentQuality = quality;
    let dataUrl = "";
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    let compressedBytes = 0;

    for (let attempt = 0; attempt < 10; attempt++) {
      const scale = Math.min(1, currentMaxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
      width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
      height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
      canvas.width = width;
      canvas.height = height;

      // Paint white background so transparent PNGs never turn solid black
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);

      dataUrl = canvas.toDataURL("image/jpeg", currentQuality);
      compressedBytes = estimateDataUrlBytes(dataUrl);

      if (compressedBytes <= maxBytes) break;

      if (currentQuality > minQuality + 0.04) {
        currentQuality = Math.max(minQuality, Math.round((currentQuality - 0.1) * 100) / 100);
      } else if (currentMaxDim > minWidth) {
        currentMaxDim = Math.max(minWidth, Math.round(currentMaxDim * 0.82));
      } else {
        break;
      }
    }

    return {
      dataUrl,
      originalBytes: file.size || compressedBytes,
      compressedBytes,
      width,
      height,
    };
  } finally {
    cleanup();
  }
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 640,
  quality = 0.68,
  maxBytes = 70 * 1024
): Promise<string> {
  const result = await compressImageWithStats(file, { maxWidth, quality, maxBytes });
  return result.dataUrl;
}


export function formatRupees(amount: number): string {
  return new Intl.NumberFormat("en-IN").format(Math.max(0, Math.round(amount || 0)));
}

export const LISTING_EXPIRY_DAYS = 30;
export const LISTING_EXPIRY_MS = LISTING_EXPIRY_DAYS * 24 * 60 * 60 * 1000;

export interface ListingExpiryInfo {
  isExpired: boolean;
  daysRemaining: number;
  isExpiringSoon: boolean;
  expiresAtMs: number | null;
}

/**
 * Computes 30-day expiry deterministically from createdAt without needing extra Firestore fields.
 * Demo sample listings (!isUserCreated) and pending serverTimestamp writes (createdAt <= 0) stay active.
 */
export function getListingExpiryInfo(
  listing: Pick<Listing, "createdAt" | "isUserCreated">,
  nowMs: number = Date.now()
): ListingExpiryInfo {
  if (!listing.isUserCreated || !listing.createdAt || listing.createdAt <= 0) {
    return {
      isExpired: false,
      daysRemaining: LISTING_EXPIRY_DAYS,
      isExpiringSoon: false,
      expiresAtMs: null,
    };
  }
  const expiresAtMs = listing.createdAt + LISTING_EXPIRY_MS;
  const remainingMs = expiresAtMs - nowMs;
  if (remainingMs <= 0) {
    return {
      isExpired: true,
      daysRemaining: 0,
      isExpiringSoon: false,
      expiresAtMs,
    };
  }
  const daysRemaining = Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
  return {
    isExpired: false,
    daysRemaining,
    isExpiringSoon: daysRemaining <= 5,
    expiresAtMs,
  };
}

export function isListingExpired(
  listing: Pick<Listing, "createdAt" | "isUserCreated">,
  nowMs: number = Date.now()
): boolean {
  return getListingExpiryInfo(listing, nowMs).isExpired;
}


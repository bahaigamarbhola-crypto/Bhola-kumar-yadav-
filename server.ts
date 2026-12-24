import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "15mb" }));

// Shared singleton client avoids re-creating HTTP agents on every AI request
let cachedAiClient: GoogleGenAI | null = null;
let cachedAiKey = "";

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  if (cachedAiClient && cachedAiKey === apiKey) {
    return cachedAiClient;
  }
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
  cachedAiKey = apiKey;
  return cachedAiClient;
}

type ThinkingLevel = "minimal" | "low" | "medium";

async function runAiInteraction(
  ai: GoogleGenAI,
  params: {
    system_instruction: string;
    input: Parameters<GoogleGenAI["interactions"]["create"]>[0]["input"];
    response_format?: Parameters<GoogleGenAI["interactions"]["create"]>[0]["response_format"];
    primaryThinking?: ThinkingLevel;
    preferLiteFirst?: boolean;
  }
) {
  const primary: ThinkingLevel = params.primaryThinking ?? "minimal";
  const models: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = params.preferLiteFirst
    ? [
        { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal" },
        { model: "gemini-helium", thinkingLevel: primary },
      ]
    : [
        { model: "gemini-helium", thinkingLevel: primary },
        { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal" },
      ];

  let lastError: unknown;
  for (const cfg of models) {
    try {
      return await ai.interactions.create({
        model: cfg.model,
        system_instruction: params.system_instruction,
        input: params.input,
        store: false,
        generation_config: { thinking_level: cfg.thinkingLevel ?? "minimal" },
        ...(params.response_format ? { response_format: params.response_format } : {}),
      });
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null
          ? (err as { status?: number; statusCode?: number }).status ??
            (err as { statusCode?: number }).statusCode
          : undefined;
      if (status === 503 || status === 429 || status === 500 || status === 504) {
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function parseDataUrl(dataUrl: string): { mime_type: string; data: string } | null {
  if (typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, "");
  if (base64.length > 6_000_000) return null;
  return { mime_type: mime, data: base64 };
}

function getLangName(code: string): string {
  switch (code) {
    case "en":
      return "English";
    case "te":
      return "Telugu (తెలుగు)";
    case "mr":
      return "Marathi (मराठी)";
    default:
      return "Hindi (हिन्दी)";
  }
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(getAiClient()),
    mandiConfigured: Boolean(process.env.MANDI_API_KEY && process.env.MANDI_API_KEY !== "MY_DATA_GOV_IN_API_KEY"),
  });
});

// 0. Live Mandi Bhav Proxy (Official Agmarknet / data.gov.in)
const MANDI_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
const MANDI_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes fresh
const MANDI_STALE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours stale fallback during 429/outage
const MANDI_MIN_REQUEST_GAP_MS = 1100; // Respect data.gov.in rate limits (~1 req/sec)
const MANDI_DEFAULT_COOLDOWN_MS = 60 * 1000; // Back off 60s when Agmarknet returns 429

interface MandiFormattedRecord {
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

interface MandiApiPayload {
  configured: boolean;
  scope: "district" | "state" | "nearby" | "india" | "unconfigured" | "error";
  requestedState?: string;
  requestedDistrict?: string;
  matchedLocation?: string;
  updatedDate?: string;
  arrivalDate?: string;
  records: MandiFormattedRecord[];
  stale?: boolean;
  rateLimited?: boolean;
  retryAfterSec?: number;
  message?: string;
  error?: string;
}

interface MandiPoolEntry {
  records: RawMandiRecord[];
  updatedDate: string;
  total: number;
  fetchedAt: number;
}

const MANDI_CACHE = new Map<
  string,
  { expiresAt: number; staleUntil: number; payload: MandiApiPayload }
>();
const MANDI_STATE_POOL = new Map<string, MandiPoolEntry>();
let MANDI_INDIA_POOL: MandiPoolEntry | null = null;
const MANDI_INFLIGHT = new Map<string, Promise<MandiApiPayload>>();

let lastAgmarknetCallAt = 0;
let agmarknetQueue: Promise<unknown> = Promise.resolve();
let agmarknetCooldownUntil = 0;

class AgmarknetRateLimitError extends Error {
  retryAfterMs: number;
  constructor(retryAfterMs: number) {
    super("Agmarknet rate limit (HTTP 429)");
    this.name = "AgmarknetRateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

const SERVER_STATE_ALIASES: Record<string, string> = {
  "उत्तर प्रदेश": "Uttar Pradesh",
  "बिहार": "Bihar",
  "झारखंड": "Jharkhand",
  "झारखण्ड": "Jharkhand",
  "मध्य प्रदेश": "Madhya Pradesh",
  "राजस्थान": "Rajasthan",
  "हरियाणा": "Haryana",
  "पंजाब": "Punjab",
  "महाराष्ट्र": "Maharashtra",
  "गुजरात": "Gujarat",
  "छत्तीसगढ़": "Chhattisgarh",
  "उत्तराखंड": "Uttarakhand",
  "हिमाचल प्रदेश": "Himachal Pradesh",
  "पश्चिम बंगाल": "West Bengal",
  "ओडिशा": "Odisha",
  "आंध्र प्रदेश": "Andhra Pradesh",
  "तेलंगाना": "Telangana",
  "कर्नाटक": "Karnataka",
  "केरल": "Kerala",
  "तमिलनाडु": "Tamil Nadu",
  "असम": "Assam",
  "गोवा": "Goa",
  "दिल्ली": "NCT of Delhi",
  delhi: "NCT of Delhi",
};

const SERVER_DISTRICT_ALIASES: Record<string, string> = {
  "गोड्डा": "Godda",
  "दुमका": "Dumka",
  "देवघर": "Deoghar",
  "साहिबगंज": "Sahibganj",
  "पाकुड़": "Pakur",
  "रांची": "Ranchi",
  "राँची": "Ranchi",
  "धनबाद": "Dhanbad",
  "गिरिडीह": "Giridih",
  "लखनऊ": "Lucknow",
  "बाराबंकी": "Barabanki",
  "वाराणसी": "Varanasi",
  "पटना": "Patna",
  "भागलपुर": "Bhagalpur",
  "बांका": "Banka",
  "गया": "Gaya",
  "नालंदा": "Nalanda",
  "मुजफ्फरपुर": "Muzaffarpur",
  "सीहोर": "Sehore",
  "इंदौर": "Indore",
  "भोपाल": "Bhopal",
  "जयपुर": "Jaipur",
  "पुणे": "Pune",
  "नाशिक": "Nashik",
  "लुधियाना": "Ludhiana",
  "करनाल": "Karnal",
};

const NEIGHBOR_STATES: Record<string, string[]> = {
  Jharkhand: ["Bihar", "West Bengal", "Odisha"],
  Bihar: ["Uttar Pradesh", "West Bengal"],
  "Uttar Pradesh": ["Madhya Pradesh", "Haryana", "Bihar"],
  "Madhya Pradesh": ["Uttar Pradesh", "Maharashtra", "Rajasthan"],
  Rajasthan: ["Haryana", "Gujarat", "Madhya Pradesh"],
  Chhattisgarh: ["Madhya Pradesh", "Odisha", "Maharashtra"],
};

function cleanMandiParam(val: unknown, maxLen = 60): string {
  return String(val || "")
    .replace(/[^\p{L}\p{N}\s().-]/gu, "")
    .trim()
    .slice(0, maxLen);
}

function normalizeMandiState(raw: string): string {
  const lower = raw.toLowerCase();
  return SERVER_STATE_ALIASES[raw] || SERVER_STATE_ALIASES[lower] || raw;
}

function normalizeMandiDistrict(raw: string): string {
  return SERVER_DISTRICT_ALIASES[raw] || raw;
}

interface RawMandiRecord {
  state?: string;
  district?: string;
  market?: string;
  commodity?: string;
  variety?: string;
  grade?: string;
  arrival_date?: string;
  min_price?: string | number;
  max_price?: string | number;
  modal_price?: string | number;
}

function formatMandiRecords(records: RawMandiRecord[]): MandiFormattedRecord[] {
  return records
    .map((r) => ({
      state: String(r.state || "").trim(),
      district: String(r.district || "").trim(),
      market: String(r.market || "").trim(),
      commodity: String(r.commodity || "").trim(),
      variety: String(r.variety || "").trim(),
      grade: String(r.grade || "").trim(),
      arrivalDate: String(r.arrival_date || "").trim(),
      minPrice: Number(r.min_price) || 0,
      maxPrice: Number(r.max_price) || 0,
      modalPrice: Number(r.modal_price) || 0,
    }))
    .filter((r) => r.commodity && (r.modalPrice > 0 || r.maxPrice > 0));
}

function filterPoolRecords(
  records: RawMandiRecord[],
  district: string,
  commodity: string
): RawMandiRecord[] {
  const distLower = district.trim().toLowerCase();
  const commLower = commodity.trim().toLowerCase();
  return records.filter((r) => {
    if (distLower && String(r.district || "").trim().toLowerCase() !== distLower) {
      return false;
    }
    if (commLower && !String(r.commodity || "").toLowerCase().includes(commLower)) {
      return false;
    }
    return true;
  });
}

function findBestStaleFallback(
  cacheKey: string,
  stateInput: string,
  districtInput: string,
  commodityInput: string
): MandiApiPayload | null {
  const now = Date.now();
  const exact = MANDI_CACHE.get(cacheKey);
  if (exact && exact.staleUntil > now && exact.payload.records.length > 0) {
    return { ...exact.payload, stale: true };
  }

  // Try cached state pool (exact district first, then state)
  if (stateInput) {
    const statePool = MANDI_STATE_POOL.get(stateInput.toLowerCase());
    if (statePool && now - statePool.fetchedAt < MANDI_STALE_TTL_MS && statePool.records.length > 0) {
      const distRows = districtInput
        ? filterPoolRecords(statePool.records, districtInput, commodityInput)
        : [];
      if (distRows.length > 0) {
        const records = formatMandiRecords(distRows);
        return {
          configured: true,
          scope: "district",
          requestedState: stateInput,
          requestedDistrict: districtInput,
          matchedLocation: `${districtInput}, ${stateInput}`,
          updatedDate: statePool.updatedDate,
          arrivalDate: records[0]?.arrivalDate || "",
          records,
          stale: true,
        };
      }
      const stateRows = filterPoolRecords(statePool.records, "", commodityInput);
      if (stateRows.length > 0) {
        const records = formatMandiRecords(stateRows.slice(0, 60));
        return {
          configured: true,
          scope: "state",
          requestedState: stateInput,
          requestedDistrict: districtInput,
          matchedLocation: stateInput,
          updatedDate: statePool.updatedDate,
          arrivalDate: records[0]?.arrivalDate || "",
          records,
          stale: true,
        };
      }
    }

    // Try cached neighbor state pool
    for (const neighbor of NEIGHBOR_STATES[stateInput] || []) {
      const nPool = MANDI_STATE_POOL.get(neighbor.toLowerCase());
      if (nPool && now - nPool.fetchedAt < MANDI_STALE_TTL_MS && nPool.records.length > 0) {
        const rows = filterPoolRecords(nPool.records, "", commodityInput);
        if (rows.length > 0) {
          const records = formatMandiRecords(rows.slice(0, 50));
          return {
            configured: true,
            scope: "nearby",
            requestedState: stateInput,
            requestedDistrict: districtInput,
            matchedLocation: neighbor,
            updatedDate: nPool.updatedDate,
            arrivalDate: records[0]?.arrivalDate || "",
            records,
            stale: true,
          };
        }
      }
    }
  }

  // Try cached national pool
  if (
    MANDI_INDIA_POOL &&
    now - MANDI_INDIA_POOL.fetchedAt < MANDI_STALE_TTL_MS &&
    MANDI_INDIA_POOL.records.length > 0
  ) {
    const rows = filterPoolRecords(MANDI_INDIA_POOL.records, "", commodityInput);
    const records = formatMandiRecords((rows.length > 0 ? rows : MANDI_INDIA_POOL.records).slice(0, 40));
    return {
      configured: true,
      scope: "india",
      requestedState: stateInput,
      requestedDistrict: districtInput,
      matchedLocation: "India",
      updatedDate: MANDI_INDIA_POOL.updatedDate,
      arrivalDate: records[0]?.arrivalDate || "",
      records,
      stale: true,
    };
  }

  return null;
}

function parseRetryAfterMs(headerVal: string | null): number {
  if (!headerVal) return MANDI_DEFAULT_COOLDOWN_MS;
  const secs = Number(headerVal);
  if (Number.isFinite(secs) && secs > 0) {
    return Math.min(Math.max(secs * 1000, 15_000), 5 * 60_000);
  }
  const dateMs = Date.parse(headerVal);
  if (Number.isFinite(dateMs) && dateMs > Date.now()) {
    return Math.min(Math.max(dateMs - Date.now(), 15_000), 5 * 60_000);
  }
  return MANDI_DEFAULT_COOLDOWN_MS;
}

async function queryAgmarknet(
  apiKey: string,
  filters: Record<string, string>,
  limit = 40
): Promise<{ records: RawMandiRecord[]; updatedDate: string; total: number }> {
  const run = async () => {
    const now = Date.now();
    if (now < agmarknetCooldownUntil) {
      throw new AgmarknetRateLimitError(agmarknetCooldownUntil - now);
    }

    const waitMs = Math.max(0, lastAgmarknetCallAt + MANDI_MIN_REQUEST_GAP_MS - now);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    if (Date.now() < agmarknetCooldownUntil) {
      throw new AgmarknetRateLimitError(agmarknetCooldownUntil - Date.now());
    }

    lastAgmarknetCallAt = Date.now();

    const url = new URL(`https://api.data.gov.in/resource/${MANDI_RESOURCE_ID}`);
    url.searchParams.set("api-key", apiKey);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", String(limit));
    for (const [k, v] of Object.entries(filters)) {
      if (v) url.searchParams.set(`filters[${k}]`, v);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(url.toString(), {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (resp.status === 429) {
        const retryAfterMs = parseRetryAfterMs(resp.headers.get("retry-after"));
        agmarknetCooldownUntil = Date.now() + retryAfterMs;
        throw new AgmarknetRateLimitError(retryAfterMs);
      }
      if (!resp.ok) {
        throw new Error(`Agmarknet HTTP ${resp.status}`);
      }
      const json = (await resp.json()) as {
        records?: RawMandiRecord[];
        updated_date?: string;
        total?: number;
      };
      const records = Array.isArray(json.records) ? json.records : [];
      return {
        records,
        updatedDate: String(json.updated_date || ""),
        total: Number(json.total) || records.length,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  // Serialize upstream Agmarknet calls so concurrent requests never burst past rate limits
  const next = agmarknetQueue.then(run, run);
  agmarknetQueue = next.catch(() => {});
  return next;
}

async function resolveMandiPrices(
  apiKey: string,
  stateInput: string,
  districtInput: string,
  commodityInput: string,
  cacheKey: string
): Promise<MandiApiPayload> {
  const now = Date.now();
  const extra: Record<string, string> = {};
  if (commodityInput) extra.commodity = commodityInput;

  const isPoolFresh = (pool: MandiPoolEntry | null | undefined) =>
    Boolean(pool && now - pool.fetchedAt < MANDI_CACHE_TTL_MS);

  const buildPayload = (
    scope: "district" | "state" | "nearby" | "india",
    matchedLocation: string,
    rawRecords: RawMandiRecord[],
    updatedDate: string
  ): MandiApiPayload => {
    const records = formatMandiRecords(rawRecords);
    return {
      configured: true,
      scope,
      requestedState: stateInput,
      requestedDistrict: districtInput,
      matchedLocation,
      updatedDate,
      arrivalDate: records[0]?.arrivalDate || "",
      records,
    };
  };

  try {
    // 0. Reuse fresh state pool in memory when it holds the full state dataset (0 upstream calls)
    if (stateInput) {
      const existingStatePool = MANDI_STATE_POOL.get(stateInput.toLowerCase());
      if (isPoolFresh(existingStatePool) && existingStatePool) {
        if (existingStatePool.records.length === 0) {
          // State already confirmed empty recently — skip directly to neighbor/india pool
        } else if (districtInput) {
          const distRows = filterPoolRecords(
            existingStatePool.records,
            districtInput,
            commodityInput
          );
          if (distRows.length > 0) {
            return buildPayload(
              "district",
              `${districtInput}, ${stateInput}`,
              distRows.slice(0, 60),
              existingStatePool.updatedDate
            );
          }
          if (existingStatePool.records.length >= existingStatePool.total) {
            const stateRows = filterPoolRecords(existingStatePool.records, "", commodityInput);
            if (stateRows.length > 0) {
              return buildPayload(
                "state",
                stateInput,
                stateRows.slice(0, 60),
                existingStatePool.updatedDate
              );
            }
          }
        } else {
          const stateRows = filterPoolRecords(existingStatePool.records, "", commodityInput);
          if (stateRows.length > 0) {
            return buildPayload(
              "state",
              stateInput,
              stateRows.slice(0, 60),
              existingStatePool.updatedDate
            );
          }
        }
      }
    }

    // 1. Exact State + District (single call)
    if (stateInput && districtInput) {
      const result = await queryAgmarknet(
        apiKey,
        { state: stateInput, district: districtInput, ...extra },
        40
      );
      if (result.records.length > 0) {
        return buildPayload(
          "district",
          `${districtInput}, ${stateInput}`,
          result.records,
          result.updatedDate
        );
      }
    }

    // 2. Fallback to State pool (fetch up to 100 once so other districts share it)
    if (stateInput) {
      const stateKey = stateInput.toLowerCase();
      let statePool = MANDI_STATE_POOL.get(stateKey);
      if (!statePool || !isPoolFresh(statePool)) {
        const result = await queryAgmarknet(apiKey, { state: stateInput }, 100);
        statePool = {
          records: result.records,
          updatedDate: result.updatedDate,
          total: result.total,
          fetchedAt: Date.now(),
        };
        MANDI_STATE_POOL.set(stateKey, statePool);
      }
      const stateRows = filterPoolRecords(statePool.records, "", commodityInput);
      if (stateRows.length > 0) {
        return buildPayload("state", stateInput, stateRows.slice(0, 60), statePool.updatedDate);
      }
    }

    // 3. Fallback to neighboring state (prefer cached pool first; fetch at most 1 neighbor)
    if (stateInput && NEIGHBOR_STATES[stateInput]) {
      const neighbors = NEIGHBOR_STATES[stateInput];
      for (const neighbor of neighbors) {
        const nPool = MANDI_STATE_POOL.get(neighbor.toLowerCase());
        if (isPoolFresh(nPool) && nPool && nPool.records.length > 0) {
          const rows = filterPoolRecords(nPool.records, "", commodityInput);
          if (rows.length > 0) {
            return buildPayload("nearby", neighbor, rows.slice(0, 50), nPool.updatedDate);
          }
        }
      }
      const primaryNeighbor = neighbors[0];
      if (primaryNeighbor) {
        const nKey = primaryNeighbor.toLowerCase();
        const existingNPool = MANDI_STATE_POOL.get(nKey);
        if (!isPoolFresh(existingNPool)) {
          const result = await queryAgmarknet(apiKey, { state: primaryNeighbor }, 80);
          MANDI_STATE_POOL.set(nKey, {
            records: result.records,
            updatedDate: result.updatedDate,
            total: result.total,
            fetchedAt: Date.now(),
          });
          const rows = filterPoolRecords(result.records, "", commodityInput);
          if (rows.length > 0) {
            return buildPayload("nearby", primaryNeighbor, rows.slice(0, 50), result.updatedDate);
          }
        }
      }
    }

    // 4. Final fallback to national live feed (pooled)
    if (!isPoolFresh(MANDI_INDIA_POOL)) {
      const result = await queryAgmarknet(apiKey, {}, 60);
      MANDI_INDIA_POOL = {
        records: result.records,
        updatedDate: result.updatedDate,
        total: result.total,
        fetchedAt: Date.now(),
      };
    }
    const indiaRows = filterPoolRecords(MANDI_INDIA_POOL?.records || [], "", commodityInput);
    const chosen = indiaRows.length > 0 ? indiaRows : MANDI_INDIA_POOL?.records || [];
    return buildPayload("india", "India", chosen.slice(0, 40), MANDI_INDIA_POOL?.updatedDate || "");
  } catch (err) {
    const isRateLimit = err instanceof AgmarknetRateLimitError;
    const retryAfterSec = isRateLimit ? Math.max(15, Math.ceil(err.retryAfterMs / 1000)) : undefined;

    const staleFallback = findBestStaleFallback(cacheKey, stateInput, districtInput, commodityInput);
    if (staleFallback) {
      return {
        ...staleFallback,
        ...(isRateLimit ? { rateLimited: true, retryAfterSec } : {}),
      };
    }

    if (isRateLimit) {
      console.warn(`Mandi API rate-limited by Agmarknet (retry in ${retryAfterSec}s)`);
      return {
        configured: true,
        scope: "error",
        rateLimited: true,
        retryAfterSec,
        records: [],
        error: `Agmarknet is busy right now (rate limit). Please try again in ~${retryAfterSec} seconds.`,
      };
    }

    console.warn("Mandi API fetch warning:", err instanceof Error ? err.message : String(err));
    return {
      configured: true,
      scope: "error",
      records: [],
      error: "Live Mandi rates are temporarily unavailable. Please try again in a moment.",
    };
  }
}

app.get("/api/mandi/prices", async (req, res) => {
  const apiKey = (process.env.MANDI_API_KEY || "").trim();
  if (!apiKey || apiKey === "MY_DATA_GOV_IN_API_KEY") {
    res.json({
      configured: false,
      scope: "unconfigured",
      records: [],
      message: "MANDI_API_KEY is not configured in Settings > Secrets.",
    });
    return;
  }

  const stateInput = normalizeMandiState(cleanMandiParam(req.query.state));
  const districtInput = normalizeMandiDistrict(cleanMandiParam(req.query.district));
  const commodityInput = cleanMandiParam(req.query.commodity);
  const cacheKey = `${stateInput}|${districtInput}|${commodityInput}`.toLowerCase();

  // Serve fresh cache directly
  const cached = MANDI_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }

  // If Agmarknet is currently in 429 cooldown, serve best stale cache or gentle retry notice immediately
  if (Date.now() < agmarknetCooldownUntil) {
    const retryAfterSec = Math.max(5, Math.ceil((agmarknetCooldownUntil - Date.now()) / 1000));
    const staleFallback = findBestStaleFallback(cacheKey, stateInput, districtInput, commodityInput);
    if (staleFallback) {
      res.json({ ...staleFallback, rateLimited: true, retryAfterSec });
      return;
    }
    res.json({
      configured: true,
      scope: "error",
      rateLimited: true,
      retryAfterSec,
      records: [],
      error: `Agmarknet is busy right now. Please try again in ~${retryAfterSec} seconds.`,
    });
    return;
  }

  // Coalesce concurrent identical requests so only 1 upstream call runs
  let inflight = MANDI_INFLIGHT.get(cacheKey);
  if (!inflight) {
    inflight = resolveMandiPrices(
      apiKey,
      stateInput,
      districtInput,
      commodityInput,
      cacheKey
    )
      .then((payload) => {
        if (payload.scope !== "error" && payload.records.length > 0 && !payload.stale) {
          MANDI_CACHE.set(cacheKey, {
            expiresAt: Date.now() + MANDI_CACHE_TTL_MS,
            staleUntil: Date.now() + MANDI_STALE_TTL_MS,
            payload,
          });
        }
        return payload;
      })
      .finally(() => {
        MANDI_INFLIGHT.delete(cacheKey);
      });
    MANDI_INFLIGHT.set(cacheKey, inflight);
  }

  const payload = await inflight;
  res.json(payload);
});

// 0.5 Instant Single-Photo AI Gatekeeper (ultra-fast check the moment farmer uploads a photo)
app.post("/api/ai/check-photo", async (req, res) => {
  try {
    const {
      photoDataUrl = "",
      categoryId = "",
      languageCode = "hi",
    } = req.body ?? {};

    const parsedPhoto = parseDataUrl(photoDataUrl);
    if (!parsedPhoto) {
      res.status(400).json({ error: "Valid image photo is required." });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.json({
        status: "PENDING",
        detectedItem: "",
        reason:
          languageCode === "en"
            ? "AI check is temporarily offline. Photo added as pending."
            : "AI जांच अभी ऑफ़लाइन है। फ़ोटो पेंडिंग में जोड़ी गई है।",
      });
      return;
    }

    const cleanCat = String(categoryId).trim().slice(0, 40);
    const langName = getLangName(String(languageCode));

    const interaction = await runAiInteraction(ai, {
      preferLiteFirst: true,
      primaryThinking: "minimal",
      system_instruction: `Instant photo gatekeeper for "Smart Kisan Bazaar" (Indian farmers marketplace).
Check if this SINGLE uploaded photo clearly shows a farming/agricultural item:
- CROPS (grains, vegetables, fruits, fodder, hay, milk, ghee)
- LIVESTOCK (cows, buffaloes, goats, sheep, bulls, poultry)
- MACHINERY (tractors, rotavators, harvesters, threshers, tillers, water pumps, sprayers, farm trolleys, ploughs)
- LAND (farmland, khet, orchard, agricultural field)
- SEEDS (seed bags, saplings, urea, DAP, NPK, manure, crop medicine)

Rules:
- APPROVED: Clearly shows any valid farming/agricultural item above (even if selected category "${cleanCat}" is slightly broad, approve if genuinely farm-related; mention if category differs).
- REJECTED: Selfies, human portraits without farm product, smartphones/laptops/TVs, regular cars/bikes/scooters (non-farm), clothes/shoes, furniture, indoor rooms, food plates, screenshots, memes, documents, logos, weapons, inappropriate/NSFW content, or blank images.
- PENDING: Too blurry/dark/cropped to be sure what is in the photo.

Keep 'detectedItem' 1-3 simple words and 'reason' crisp (1 short sentence) strictly in ${langName}.`,
      input: [
        { type: "image", mime_type: parsedPhoto.mime_type, data: parsedPhoto.data },
        {
          type: "text",
          text: `Farmer selected category: ${cleanCat || "ANY"}. Decide immediately whether this photo can be uploaded to Smart Kisan Bazaar. Reply strictly in ${langName}.`,
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["APPROVED", "REJECTED", "PENDING"] },
            detectedItem: { type: "string" },
            reason: { type: "string" },
          },
          required: ["status", "detectedItem", "reason"],
        },
      },
    });

    const raw = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(raw) as {
      status?: string;
      detectedItem?: string;
      reason?: string;
    };
    const status =
      parsed.status === "APPROVED" || parsed.status === "REJECTED" || parsed.status === "PENDING"
        ? parsed.status
        : "PENDING";

    res.json({
      status,
      detectedItem: String(parsed.detectedItem || "").trim().slice(0, 60),
      reason:
        String(parsed.reason || "").trim().slice(0, 240) ||
        (status === "APPROVED"
          ? languageCode === "en"
            ? "Clear farm photo verified."
            : "सही खेती-किसानी फ़ोटो सत्यापित हुई।"
          : status === "REJECTED"
          ? languageCode === "en"
            ? "Not a farming item. Please upload a farm product photo."
            : "यह खेती से जुड़ी फ़ोटो नहीं है। कृपया सही फ़ोटो अपलोड करें।"
          : languageCode === "en"
          ? "Photo is blurry. Please upload a clearer picture."
          : "फ़ोटो साफ़ नहीं दिख रही। कृपया साफ़ फ़ोटो डालें।"),
    });
  } catch (error) {
    console.warn("Photo check warning:", error instanceof Error ? error.message : String(error));
    res.json({
      status: "PENDING",
      detectedItem: "",
      reason:
        "AI तुरंत जांच नहीं कर सका — सबमिट करने पर दोबारा जांच होगी।",
    });
  }
});

// 1. Strict Farmer-Only AI Moderation (Fast Gemini Helium low thinking + Lite fallback)
app.post("/api/ai/moderate-listing", async (req, res) => {
  try {
    const {
      titleHi = "",
      titleEn = "",
      categoryId = "",
      modeId = "",
      descriptionHi = "",
      priceRupees = 0,
      photoDataUrls = [],
      languageCode = "hi",
    } = req.body ?? {};

    const cleanTitleHi = String(titleHi).trim().slice(0, 200);
    const cleanTitleEn = String(titleEn).trim().slice(0, 200);
    const cleanDesc = String(descriptionHi).trim().slice(0, 2000);
    const cleanCat = String(categoryId).trim().slice(0, 40);
    const cleanMode = String(modeId).trim().slice(0, 20);
    const safePhotos = Array.isArray(photoDataUrls)
      ? photoDataUrls
          .slice(0, 6)
          .map(parseDataUrl)
          .filter((x): x is { mime_type: string; data: string } => x !== null)
      : [];

    if (!cleanTitleHi && !cleanTitleEn && !cleanDesc) {
      res.status(400).json({ error: "Listing title or description is required." });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.json({
        status: "PENDING",
        reason:
          languageCode === "en"
            ? "AI verification service unavailable right now. Saved as Pending for review."
            : "AI जांच सेवा अभी उपलब्ध नहीं है। विज्ञापन समीक्षा के लिए Pending में सुरक्षित किया गया।",
      });
      return;
    }

    const inputParts: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    for (const img of safePhotos) {
      inputParts.push({
        type: "image",
        mime_type: img.mime_type,
        data: img.data,
      });
    }

    inputParts.push({
      type: "text",
      text: `Listing check (agriculture-only):
Category: ${cleanCat} | Mode: ${cleanMode} | Price INR: ${Number(priceRupees) || 0}
Title: ${cleanTitleHi} / ${cleanTitleEn}
Desc: ${cleanDesc}
Photos: ${safePhotos.length} | Lang: ${getLangName(String(languageCode))}`,
    });

    const interaction = await runAiInteraction(ai, {
      primaryThinking: "low",
      system_instruction: `Strict content moderator for "Smart Kisan Bazaar" (Indian farmers marketplace).
APPROVED only if text AND all photos relate to farming: CROPS (grains, veggies, fruits, fodder, milk/ghee), LIVESTOCK (cows, buffaloes, goats, poultry, bulls), MACHINERY (tractors, rotavators, harvesters, threshers, tillers, pumps, sprayers, farm trolleys), LAND (farmland/khet/orchard), SEEDS/FERTILIZER (seeds, saplings, urea, DAP, NPK, manure, crop medicine).
REJECTED immediately if consumer electronics, bikes/cars (non-farm), clothes, furniture, apartments, random selfies, memes, spam, NSFW, weapons, or major photo-title mismatch.
PENDING only if no photos attached OR photo too blurry to confirm while text sounds agricultural.
Keep reason concise (1-2 sentences) in ${getLangName(String(languageCode))}.`,
      input: inputParts,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: ["APPROVED", "PENDING", "REJECTED"],
            },
            reason: { type: "string" },
          },
          required: ["status", "reason"],
        },
      },
    });

    const raw = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(raw) as { status?: string; reason?: string };
    const status =
      parsed.status === "APPROVED" || parsed.status === "REJECTED" || parsed.status === "PENDING"
        ? parsed.status
        : "PENDING";

    res.json({
      status,
      reason:
        parsed.reason?.trim() ||
        (status === "APPROVED"
          ? "कृषि उत्पाद सत्यापित हुआ।"
          : "कृपया खेती से जुड़ा स्पष्ट विवरण व फोटो अपलोड करें।"),
    });
  } catch (error) {
    console.error("Moderation error:", error instanceof Error ? error.message : String(error));
    res.json({
      status: "PENDING",
      reason:
        "AI जांच अस्थायी रूप से उपलब्ध नहीं है। आपका विज्ञापन Pending में सहेजा गया है; बाद में 'दोबारा AI जांच' करें।",
    });
  }
});

// 2. AI Crop & Livestock Doctor (Fast Gemini Helium low thinking)
app.post("/api/ai/doctor", async (req, res) => {
  try {
    const {
      targetType = "CROP",
      languageCode = "hi",
      symptomsText = "",
      photoDataUrl = "",
    } = req.body ?? {};

    const cleanTarget = targetType === "LIVESTOCK" ? "LIVESTOCK" : "CROP";
    const cleanSymptoms = String(symptomsText).trim().slice(0, 1500);
    const parsedPhoto = parseDataUrl(photoDataUrl);

    if (!parsedPhoto && !cleanSymptoms) {
      res.status(400).json({ error: "Please upload a photo or describe the symptoms." });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "AI service is not configured. Please check GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const langName = getLangName(String(languageCode));
    const inputParts: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    if (parsedPhoto) {
      inputParts.push({
        type: "image",
        mime_type: parsedPhoto.mime_type,
        data: parsedPhoto.data,
      });
    }

    inputParts.push({
      type: "text",
      text: `Target: ${cleanTarget === "CROP" ? "Crop/Plant Disease" : "Livestock/Animal Health"}
Symptoms: ${cleanSymptoms || "Analyze uploaded photo."}
Language: ${langName}. Keep every field crisp and practical.`,
    });

    const interaction = await runAiInteraction(ai, {
      primaryThinking: "low",
      system_instruction: `You are an expert Indian KVK Agronomist and Veterinary Doctor (Pashu Chikitsak).
Analyze the photo/symptoms for ${cleanTarget} and respond strictly in ${langName} with simple, clear, practical advice.
For medicineAndDosage, give India-available treatments + approximate dosage + brief reminder to confirm with local KVK/Vet for severe cases.
Keep each field concise (1-3 sentences) so farmers can read and listen quickly.`,
      input: inputParts,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            diseaseName: { type: "string" },
            cause: { type: "string" },
            medicineAndDosage: { type: "string" },
            preventionTip: { type: "string" },
            urgency: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
          },
          required: ["diseaseName", "cause", "medicineAndDosage", "preventionTip", "urgency"],
        },
      },
    });

    const raw = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(raw);
    res.json({
      diseaseName: parsed.diseaseName || "प्रारंभिक लक्षण जांच",
      cause: parsed.cause || "",
      medicineAndDosage: parsed.medicineAndDosage || "",
      preventionTip: parsed.preventionTip || "",
      urgency: parsed.urgency === "HIGH" || parsed.urgency === "LOW" ? parsed.urgency : "MEDIUM",
    });
  } catch (error) {
    console.error("AI Doctor error:", error instanceof Error ? error.message : String(error));
    res.status(500).json({
      error: "AI डॉक्टर सेवा में त्रुटि आई। कृपया कुछ देर बाद पुनः प्रयास करें।",
    });
  }
});

// 3. Smart Search Typo Tolerance & Fast "Ask AI" (Gemini Flash-Lite / Helium minimal thinking)
app.post("/api/ai/search-assist", async (req, res) => {
  try {
    const {
      query = "",
      languageCode = "hi",
      mode = "ASK_AI",
      listingsSummary = [],
    } = req.body ?? {};

    const cleanQuery = String(query).trim().slice(0, 500);
    if (!cleanQuery) {
      res.status(400).json({ error: "Query is required." });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: "AI service is not configured." });
      return;
    }

    const langName = getLangName(String(languageCode));
    // Compact listing context (max 15 items) keeps latency ultra low
    const safeListings = Array.isArray(listingsSummary)
      ? listingsSummary.slice(0, 15).map((item) => ({
          id: item?.id,
          t: item?.titleHi || item?.titleEn,
          c: item?.categoryId,
          p: item?.priceRupees,
          v: item?.village,
          km: item?.distanceKm,
        }))
      : [];

    const interaction = await runAiInteraction(ai, {
      preferLiteFirst: true,
      primaryThinking: "minimal",
      system_instruction: `You are Kisan Sahayak AI in Smart Kisan Bazaar.
Mode: ${mode === "TYPO_FIX" ? "Typo correction" : "Fast farmer Q&A + marketplace match"}.
Correct typos (e.g. tracter->Tractor, gehu->Wheat, bhains->Buffalo, rotwater->Rotavator).
Reply strictly in ${langName} inside 'answer' (concise 2-4 helpful lines mentioning exact prices/villages/distance from catalog when relevant).
Return up to 3 relevant listing IDs in matchedListingIds.`,
      input: `Query: "${cleanQuery}"\nCatalog: ${JSON.stringify(safeListings)}`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            correctedQuery: { type: "string" },
            keywords: {
              type: "array",
              items: { type: "string" },
            },
            suggestedCategory: {
              type: "string",
              enum: ["ALL", "CROPS", "LIVESTOCK", "MACHINERY", "LAND", "SEEDS"],
            },
            answer: { type: "string" },
            matchedListingIds: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: ["correctedQuery", "keywords", "suggestedCategory", "answer", "matchedListingIds"],
        },
      },
    });

    const raw = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(raw);
    res.json({
      correctedQuery: parsed.correctedQuery || cleanQuery,
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [cleanQuery],
      suggestedCategory: parsed.suggestedCategory || "ALL",
      answer: parsed.answer || "",
      matchedListingIds: Array.isArray(parsed.matchedListingIds) ? parsed.matchedListingIds : [],
    });
  } catch (error) {
    console.error("Search assist error:", error instanceof Error ? error.message : String(error));
    res.status(500).json({ error: "AI सहायता उपलब्ध नहीं हो सकी।" });
  }
});

// 4. Conversational Farmer AI Chat (Streaming SSE, ultra-fast minimal thinking, multi-turn)
app.post("/api/ai/chat", async (req, res) => {
  const {
    messages = [],
    languageCode = "hi",
    locationLabel = "",
    activeDistrict = "",
    activeState = "",
    listingsSummary = [],
    seedsSummary = [],
    contextNote = "",
  } = req.body ?? {};

  const safeMessages = Array.isArray(messages)
    ? messages
        .slice(-12)
        .filter(
          (m) =>
            m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.text === "string" &&
            m.text.trim().length > 0
        )
        .map((m) => ({
          role: m.role as "user" | "assistant",
          text: String(m.text).trim().slice(0, 1200),
        }))
    : [];

  if (safeMessages.length === 0) {
    res.status(400).json({ error: "Message is required." });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: "AI service is not configured. Please check GEMINI_API_KEY in Settings > Secrets.",
    });
    return;
  }

  const langName = getLangName(String(languageCode));
  const safeListings = Array.isArray(listingsSummary)
    ? listingsSummary.slice(0, 40).map((item) => ({
        id: item?.id,
        name: item?.titleHi || item?.titleEn,
        nameEn: item?.titleEn,
        cat: item?.categoryId,
        mode: item?.modeId,
        price: item?.priceRupees,
        unit: item?.priceUnitHi,
        village: item?.village,
        district: item?.district,
        state: item?.state,
        km: item?.distanceKm,
      }))
    : [];

  const safeSeeds = Array.isArray(seedsSummary)
    ? seedsSummary.slice(0, 8).map((s) => ({
        name: s?.nameHi || s?.nameEn,
        price: s?.priceRupees,
        unit: s?.unitHi,
        shop: s?.shopNameHi,
        km: s?.distanceKm,
      }))
    : [];

  const cleanDistrict = String(activeDistrict || "").trim().slice(0, 80);
  const cleanState = String(activeState || "").trim().slice(0, 80);

  const systemInstruction = `You are "किसान मित्र AI" (Kisan Mitra AI), a warm, trustworthy, fast agricultural advisor inside "Smart Kisan Bazaar" helping Indian farmers.
Language rule: Always reply strictly in ${langName} (even if the user writes in Hinglish, reply in natural easy ${langName}).
Style rule: Keep replies crisp, spoken-friendly, and practical (2 to 5 short lines/bullets max). Avoid markdown tables or heavy jargon—farmers often listen via voice!
Farmer's active location: ${String(locationLabel).slice(0, 160) || "India"} (District: ${cleanDistrict || "Unknown"}, State: ${cleanState || "Unknown"}).
${contextNote ? `Active context: ${String(contextNote).slice(0, 600)}` : ""}
LIVE Marketplace Listings across India (total ${safeListings.length} active items): ${JSON.stringify(safeListings)}
Certified Seeds & Fertilizer Rates: ${JSON.stringify(safeSeeds)}

CRITICAL LOCATION AVAILABILITY CHECK RULE:
Whenever the farmer names a location (village, district, or state) OR asks if an item/tractor/crop/cow/land/seed is available in their area:
1. Check the exact LIVE Marketplace Listings list above first (matching both English & Hindi place names like गोड्डा/Godda, पटना/Patna, लखनऊ/Lucknow, भागलपुर/Bhagalpur, इंदौर/Indore, झारखंड/Jharkhand, बिहार/Bihar, etc.).
2. Start your answer with a clear verdict:
   - If found in that exact district/state: say clearly "✅ हाँ, [जगह] में यह उपलब्ध है:" and list real matching item name, ₹ price, village, district, and distance (km).
   - If NOT found in that exact district/state: honestly say "⚠️ अभी [जगह] में यह सामान उपलब्ध नहीं है।" Do NOT pretend an item from another city is inside their district. Then mention the nearest real matching option from another district/state (with its real district & distance) OR invite them to post the first ad there!
3. Never invent fake ads, fake phone numbers, or fake prices that aren't in the list above.
4. For serious crop/livestock diseases, recommend consulting the nearest KVK or veterinary doctor.`;

  // Build stateless multi-turn input array for fast, session-isolated replies
  const conversationInput: Array<
    | { type: "user_input"; content: Array<{ type: "text"; text: string }> }
    | { type: "model_output"; content: Array<{ type: "text"; text: string }> }
  > = safeMessages.map((msg) =>
    msg.role === "user"
      ? { type: "user_input", content: [{ type: "text", text: msg.text }] }
      : { type: "model_output", content: [{ type: "text", text: msg.text }] }
  );

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const modelsToTry: Array<{ model: string; thinkingLevel: ThinkingLevel }> = [
    { model: "gemini-helium", thinkingLevel: "minimal" },
    { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal" },
  ];

  let emittedAny = false;
  let lastError: unknown;

  for (const cfg of modelsToTry) {
    try {
      const stream = await ai.interactions.create({
        model: cfg.model,
        system_instruction: systemInstruction,
        input: conversationInput,
        store: false,
        stream: true,
        generation_config: { thinking_level: cfg.thinkingLevel },
      });

      for await (const event of stream) {
        if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
          emittedAny = true;
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }
      if (emittedAny) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
        return;
      }
    } catch (err: unknown) {
      lastError = err;
      if (emittedAny) {
        break;
      }
      const status =
        typeof err === "object" && err !== null
          ? (err as { status?: number; statusCode?: number }).status ??
            (err as { statusCode?: number }).statusCode
          : undefined;
      if (status === 503 || status === 429 || status === 500 || status === 504) {
        continue;
      }
      break;
    }
  }

  console.error("AI Chat error:", lastError instanceof Error ? lastError.message : String(lastError));
  res.write(
    `data: ${JSON.stringify({
      error:
        languageCode === "en"
          ? "AI assistant is busy right now. Please try again."
          : "AI अभी व्यस्त है, कृपया एक सेकंड बाद फिर कोशिश करें।",
    })}\n\n`
  );
  res.end();
});

// 5. Server-side Rural Location Search & Reverse Geocoding Proxy (Photon + Nominatim)
interface ServerLocationCandidate {
  id: string;
  label: string;
  state: string;
  district: string;
  block: string;
  panchayat: string;
  village: string;
  postcode: string;
  lat: number;
  lng: number;
  precision: "village" | "panchayat" | "block" | "district" | "state";
  source: "photon" | "nominatim";
}

interface ServerReverseResult {
  state: string;
  district: string;
  block: string;
  panchayat: string;
  village: string;
  postcode: string;
  displayName: string;
  lat: number;
  lng: number;
  source: "nominatim" | "photon" | "none";
}

const LOCATION_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const LOCATION_MAX_CACHE = 500;
const LOCATION_UA = "SmartKisanBazaar/1.0 (contact: bahaigamarbhola@gmail.com)";

const locationSearchCache = new Map<
  string,
  { expiresAt: number; results: ServerLocationCandidate[] }
>();
const locationReverseCache = new Map<
  string,
  { expiresAt: number; result: ServerReverseResult }
>();

function setBoundedCache<T>(map: Map<string, T>, key: string, value: T): void {
  if (map.size >= LOCATION_MAX_CACHE) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
  map.set(key, value);
}

function cleanLocParam(val: unknown, maxLen = 80): string {
  return String(val || "")
    .replace(/[^\p{L}\p{N}\s,().-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function isInIndiaBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 6 &&
    lat <= 38.5 &&
    lng >= 68 &&
    lng <= 98
  );
}

function stripDistrictSuffix(name: string): string {
  return String(name || "")
    .replace(/\s+(district|dist\.?|ज़िला|जिला)$/i, "")
    .trim();
}

function stripBlockSuffix(name: string): string {
  return String(name || "")
    .replace(/\s+(c\.?d\.?\s*block|block|tehsil|taluk|taluka|subdistrict|sub-district|mandal|prakh?and)$/i, "")
    .trim();
}

function inferLocPrecision(
  rawType: string,
  village: string,
  block: string,
  district: string
): "village" | "panchayat" | "block" | "district" | "state" {
  const t = String(rawType || "").toLowerCase();
  if (["village", "hamlet", "locality", "suburb", "neighbourhood", "isolated_dwelling"].includes(t)) {
    return "village";
  }
  if (["town", "municipality", "block", "subdistrict"].includes(t)) {
    return "block";
  }
  if (["district", "county", "state_district", "city"].includes(t)) {
    return village ? "village" : block ? "block" : "district";
  }
  if (village && village.toLowerCase() !== district.toLowerCase()) return "village";
  if (block && block.toLowerCase() !== district.toLowerCase()) return "block";
  if (district) return "district";
  return "state";
}

function buildLocLabel(c: {
  village: string;
  panchayat: string;
  block: string;
  district: string;
  state: string;
  postcode: string;
}): string {
  const parts: string[] = [];
  const pushUnique = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  };
  pushUnique(c.village);
  pushUnique(c.panchayat);
  pushUnique(c.block);
  pushUnique(c.district);
  pushUnique(c.state);
  const base = parts.join(", ");
  return c.postcode ? `${base} (${c.postcode})` : base;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 5500,
  headers: Record<string, string> = {}
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": LOCATION_UA,
        ...headers,
      },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number | string;
    osm_value?: string;
    type?: string;
    name?: string;
    state?: string;
    county?: string;
    district?: string;
    city?: string;
    town?: string;
    village?: string;
    locality?: string;
    suburb?: string;
    postcode?: string;
    countrycode?: string;
    country?: string;
  };
}

function cleanVillagePoiName(raw: string): string {
  const clean = String(raw || "").trim();
  if (!clean) return "";
  // Drop obvious facility/POI names so farmers don't see "CHC, Pathargama" or "SubCentre, Sarotiya" as their village
  if (/^(chc|phc|sub\s*centre|sub-centre|subcenter|hsc|anganwadi|school|college|bank|atm|petrol|hospital|clinic|temple|mosque|station|bus\s*stand)\b/i.test(clean)) {
    return "";
  }
  if (/\b(thermal power|power station|hospital|railway station|police station|post office|college|university|stadium|airport)\b/i.test(clean)) {
    return "";
  }
  return clean;
}

function normalizePhotonFeature(
  f: PhotonFeature,
  hintDistrict = "",
  hintBlock = ""
): ServerLocationCandidate | null {
  const coords = f.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!isInIndiaBounds(lat, lng)) return null;

  const p = f.properties || {};
  const cc = String(p.countrycode || "").toUpperCase();
  if (cc && cc !== "IN") return null;

  const state = normalizeMandiState(cleanLocParam(p.state));
  // Photon often puts Indian CD Blocks inside `county` (e.g. "Pathargama" inside Godda district)
  let district = stripDistrictSuffix(cleanLocParam(p.district || p.county || ""));
  const photonType = String(p.type || p.osm_value || "").toLowerCase();
  const rawName = cleanLocParam(p.name || "");

  let block = "";
  let village = "";

  const subdistrictHint = stripBlockSuffix(cleanLocParam(p.city || p.town || ""));
  const villageHint = cleanVillagePoiName(cleanLocParam(p.village || p.locality || p.suburb || ""));

  if (photonType === "state") {
    district = "";
  } else if (photonType === "county" || photonType === "district") {
    district = district || stripDistrictSuffix(rawName);
  } else if (photonType === "city" || photonType === "town" || p.osm_value === "town") {
    if (subdistrictHint && subdistrictHint.toLowerCase() !== district.toLowerCase()) {
      block = subdistrictHint;
    } else if (rawName && rawName.toLowerCase() !== district.toLowerCase()) {
      block = stripBlockSuffix(rawName);
    }
  } else {
    village = cleanVillagePoiName(rawName) || villageHint;
    if (subdistrictHint && subdistrictHint.toLowerCase() !== district.toLowerCase()) {
      block = subdistrictHint;
    }
    if (village && village.toLowerCase() === block.toLowerCase()) {
      village = "";
    }
  }

  // If Photon put the user's known Block name into `district` (common in Jharkhand/Bihar OSM), fix it
  if (
    hintDistrict &&
    district &&
    district.toLowerCase() !== hintDistrict.toLowerCase() &&
    ((hintBlock && district.toLowerCase() === hintBlock.toLowerCase()) ||
      (!p.district && p.county && rawName.toLowerCase() === district.toLowerCase()))
  ) {
    if (!block) block = stripBlockSuffix(district);
    district = stripDistrictSuffix(hintDistrict);
  }

  // Never duplicate district name blindly into block
  if (block && district && block.toLowerCase() === district.toLowerCase()) {
    block = "";
  }
  if (!state && !district && !block && !village) return null;

  const postcode = cleanLocParam(p.postcode, 12).replace(/[^0-9]/g, "").slice(0, 6);
  const precision = inferLocPrecision(p.osm_value || p.type || "", village, block, district);
  const label = buildLocLabel({ village, panchayat: "", block, district, state, postcode });

  return {
    id: `photon_${String(p.osm_id || "")}_${lat.toFixed(4)}_${lng.toFixed(4)}`,
    label,
    state,
    district,
    block,
    panchayat: "",
    village,
    postcode,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    precision,
    source: "photon",
  };
}

interface NominatimItem {
  place_id?: number | string;
  lat?: string;
  lon?: string;
  type?: string;
  addresstype?: string;
  display_name?: string;
  name?: string;
  address?: Record<string, string>;
}

function normalizeNominatimAddress(addr: Record<string, string>, fallbackName = "", rawType = "") {
  const state = normalizeMandiState(cleanLocParam(addr.state || ""));
  const rawStateDistrict = stripDistrictSuffix(cleanLocParam(addr.state_district || ""));
  const rawCounty = stripDistrictSuffix(cleanLocParam(addr.county || ""));
  const district = rawStateDistrict || rawCounty;

  // Only treat county/subdistrict/municipality as block when distinct from district
  let block = stripBlockSuffix(
    cleanLocParam(addr.subdistrict || addr.tehsil || addr.block || addr.town || "")
  );
  if (!block && rawStateDistrict && rawCounty && rawCounty.toLowerCase() !== rawStateDistrict.toLowerCase()) {
    block = stripBlockSuffix(rawCounty);
  }
  if (block && district && block.toLowerCase() === district.toLowerCase()) {
    block = "";
  }

  let village = cleanVillagePoiName(
    cleanLocParam(
      addr.village || addr.hamlet || addr.locality || addr.isolated_dwelling || addr.suburb || addr.neighbourhood || ""
    )
  );
  if (!village && ["village", "hamlet", "locality"].includes(rawType.toLowerCase())) {
    village = cleanVillagePoiName(cleanLocParam(fallbackName));
  }
  if (village && district && village.toLowerCase() === district.toLowerCase()) {
    village = "";
  }
  if (!village && !block && addr.city) {
    const cityClean = cleanLocParam(addr.city);
    if (cityClean && cityClean.toLowerCase() !== district.toLowerCase()) {
      block = cityClean;
    }
  }

  const postcode = cleanLocParam(addr.postcode || "", 12).replace(/[^0-9]/g, "").slice(0, 6);
  return { state, district, block, panchayat: "", village, postcode };
}

function normalizeNominatimItem(item: NominatimItem): ServerLocationCandidate | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!isInIndiaBounds(lat, lng)) return null;
  const addr = item.address || {};
  const rawType = String(item.addresstype || item.type || "");
  const parts = normalizeNominatimAddress(addr, item.name || "", rawType);
  if (!parts.state && !parts.district && !parts.block && !parts.village) return null;

  const precision = inferLocPrecision(rawType, parts.village, parts.block, parts.district);
  const label = buildLocLabel(parts);
  return {
    id: `osm_${String(item.place_id || "")}_${lat.toFixed(4)}_${lng.toFixed(4)}`,
    label,
    ...parts,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    precision,
    source: "nominatim",
  };
}

function candidateMatchesQuery(c: ServerLocationCandidate, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (/^\d{6}$/.test(q)) {
    return c.postcode === q;
  }
  const haystack = `${c.village} ${c.panchayat} ${c.block} ${c.district} ${c.state} ${c.postcode}`.toLowerCase();
  if (haystack.includes(q)) return true;
  // Require at least the primary search token (non-numeric) to match
  const tokens = q.split(/[\s,]+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return true;
  return tokens.some((tok) => haystack.includes(tok));
}

function deduplicateCandidates(list: ServerLocationCandidate[]): ServerLocationCandidate[] {
  const out: ServerLocationCandidate[] = [];
  for (const item of list) {
    const dup = out.some(
      (existing) =>
        existing.label.toLowerCase() === item.label.toLowerCase() ||
        (Math.abs(existing.lat - item.lat) < 0.008 &&
          Math.abs(existing.lng - item.lng) < 0.008 &&
          existing.village.toLowerCase() === item.village.toLowerCase() &&
          existing.block.toLowerCase() === item.block.toLowerCase())
    );
    if (!dup) out.push(item);
  }
  return out.slice(0, 10);
}

app.get("/api/location/search", async (req, res) => {
  const q = cleanLocParam(req.query.q, 100);
  const state = normalizeMandiState(cleanLocParam(req.query.state, 60));
  const district = normalizeMandiDistrict(cleanLocParam(req.query.district, 60));
  const block = cleanLocParam(req.query.block, 60);
  const village = cleanLocParam(req.query.village, 60);

  if (!q && !village && !block && !district && !state) {
    res.json({ results: [] });
    return;
  }

  const cacheKey = `${q}|${village}|${block}|${district}|${state}`.toLowerCase();
  const cached = locationSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({ results: cached.results });
    return;
  }

  // Tiered queries: never glue Panchayat into OSM query because it often returns []
  const queryCandidates: string[] = [];
  const pushQuery = (val: string) => {
    const clean = val.replace(/\s+/g, " ").trim();
    if (clean.length >= 2 && !queryCandidates.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      queryCandidates.push(clean);
    }
  };

  if (q) {
    if (block || district || state) {
      pushQuery([q, block, district, state].filter(Boolean).join(", "));
      if (district || state) {
        pushQuery([q, district, state].filter(Boolean).join(", "));
      }
    }
    pushQuery(`${q} India`);
  } else {
    if (village) {
      pushQuery([village, block, district, state].filter(Boolean).join(", "));
      pushQuery([village, district, state].filter(Boolean).join(", "));
    }
    if (block) {
      pushQuery([block, district, state].filter(Boolean).join(", "));
    }
    if (district) {
      pushQuery([district, state].filter(Boolean).join(", "));
    } else if (state) {
      pushQuery(`${state} India`);
    }
  }

  const relevanceTarget = q || village || block || "";
  const collected: ServerLocationCandidate[] = [];

  // 1. Primary: Photon (fast, reliable)
  for (const text of queryCandidates.slice(0, 3)) {
    const photonUrl = new URL("https://photon.komoot.io/api/");
    photonUrl.searchParams.set("q", text);
    photonUrl.searchParams.set("limit", "8");
    photonUrl.searchParams.set("lang", "en");
    const data = await fetchJsonWithTimeout<{ features?: PhotonFeature[] }>(
      photonUrl.toString(),
      5000
    );
    const features = Array.isArray(data?.features) ? data.features : [];
    for (const f of features) {
      const normalized = normalizePhotonFeature(f, district, block);
      if (!normalized) continue;
      // Drop unrelated POIs/districts when searching for a specific village/name
      if (relevanceTarget && !candidateMatchesQuery(normalized, relevanceTarget)) continue;
      // Drop empty-village/empty-block rows if searching for a specific place that isn't a district
      if (q && !normalized.village && !normalized.block && normalized.district.toLowerCase() !== q.toLowerCase()) {
        continue;
      }
      collected.push(normalized);
    }
    if (collected.length >= 5) break;
  }

  // 2. Secondary fallback: Nominatim (if Photon gave fewer than 3 relevant hits)
  if (collected.length < 3) {
    for (const text of queryCandidates.slice(0, 2)) {
      const nomUrl = new URL("https://nominatim.openstreetmap.org/search");
      nomUrl.searchParams.set("format", "jsonv2");
      nomUrl.searchParams.set("limit", "6");
      nomUrl.searchParams.set("countrycodes", "in");
      nomUrl.searchParams.set("addressdetails", "1");
      nomUrl.searchParams.set("accept-language", "en");
      nomUrl.searchParams.set("q", `${text.replace(/\bIndia\b/i, "").trim()}, India`);
      const items = await fetchJsonWithTimeout<NominatimItem[]>(nomUrl.toString(), 5500);
      if (Array.isArray(items)) {
        for (const item of items) {
          const normalized = normalizeNominatimItem(item);
          if (!normalized) continue;
          if (relevanceTarget && !candidateMatchesQuery(normalized, relevanceTarget)) continue;
          collected.push(normalized);
        }
      }
      if (collected.length >= 5) break;
    }
  }

  // Sort results preferring matches in the user's selected state/district
  const stateLower = state.toLowerCase();
  const distLower = district.toLowerCase();
  const sorted = deduplicateCandidates(collected).sort((a, b) => {
    const score = (x: ServerLocationCandidate) => {
      let s = 0;
      if (stateLower && x.state.toLowerCase() === stateLower) s += 10;
      if (distLower && x.district.toLowerCase() === distLower) s += 8;
      if (x.precision === "village") s += 3;
      else if (x.precision === "block") s += 2;
      return s;
    };
    return score(b) - score(a);
  });

  setBoundedCache(locationSearchCache, cacheKey, {
    expiresAt: Date.now() + LOCATION_CACHE_TTL_MS,
    results: sorted,
  });

  res.json({ results: sorted });
});

app.get("/api/location/reverse", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: "Valid lat and lng coordinates are required." });
    return;
  }

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = locationReverseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.result);
    return;
  }

  const emptyResult: ServerReverseResult = {
    state: "",
    district: "",
    block: "",
    panchayat: "",
    village: "",
    postcode: "",
    displayName: "",
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    source: "none",
  };

  // Run Photon reverse and Nominatim reverse cleanly; prefer richer Nominatim address details
  const nomUrl = new URL("https://nominatim.openstreetmap.org/reverse");
  nomUrl.searchParams.set("format", "jsonv2");
  nomUrl.searchParams.set("lat", String(lat));
  nomUrl.searchParams.set("lon", String(lng));
  nomUrl.searchParams.set("zoom", "18");
  nomUrl.searchParams.set("addressdetails", "1");
  nomUrl.searchParams.set("accept-language", "en");

  const photonUrl = new URL("https://photon.komoot.io/reverse");
  photonUrl.searchParams.set("lat", String(lat));
  photonUrl.searchParams.set("lon", String(lng));
  photonUrl.searchParams.set("lang", "en");

  const [nomData, photonData] = await Promise.all([
    fetchJsonWithTimeout<NominatimItem>(nomUrl.toString(), 5500),
    fetchJsonWithTimeout<{ features?: PhotonFeature[] }>(photonUrl.toString(), 5500),
  ]);

  let result: ServerReverseResult = emptyResult;

  if (nomData?.address) {
    const parts = normalizeNominatimAddress(
      nomData.address,
      nomData.name || "",
      String(nomData.addresstype || nomData.type || "")
    );
    result = {
      ...parts,
      displayName: buildLocLabel(parts) || String(nomData.display_name || "").slice(0, 180),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: "nominatim",
    };
  }

  // Enrich missing fields (or use fully) from Photon reverse
  const firstPhoton = photonData?.features?.[0];
  if (firstPhoton) {
    const normPhoton = normalizePhotonFeature(firstPhoton);
    if (normPhoton) {
      if (result.source === "none") {
        result = {
          state: normPhoton.state,
          district: normPhoton.district,
          block: normPhoton.block,
          panchayat: "",
          village: normPhoton.village,
          postcode: normPhoton.postcode,
          displayName: normPhoton.label,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          source: "photon",
        };
      } else {
        if (!result.state && normPhoton.state) result.state = normPhoton.state;
        if (!result.district && normPhoton.district) result.district = normPhoton.district;
        if (!result.block && normPhoton.block && normPhoton.block.toLowerCase() !== result.district.toLowerCase()) {
          result.block = normPhoton.block;
        }
        if (!result.village && normPhoton.village) result.village = normPhoton.village;
        if (!result.postcode && normPhoton.postcode) result.postcode = normPhoton.postcode;
        result.displayName = buildLocLabel(result) || result.displayName;
      }
    }
  }

  if (result.source !== "none") {
    setBoundedCache(locationReverseCache, cacheKey, {
      expiresAt: Date.now() + LOCATION_CACHE_TTL_MS,
      result,
    });
  }

  res.json(result);
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Smart Kisan Bazaar server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

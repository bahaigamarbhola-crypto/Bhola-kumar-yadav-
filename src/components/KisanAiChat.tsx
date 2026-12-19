import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { INDIA_STATES, locationNamesMatch } from "../data/indiaLocations";
import { SEEDS_AND_FERTILIZERS } from "../data/sampleData";
import type { CategoryId, LanguageCode, Listing } from "../types";
import { calculateDistanceKm, formatRupees, isListingExpired } from "../utils/fuzzySearch";

interface InventoryCheckResult {
  targetLabel: string;
  scope: "district" | "state" | "none";
  matchedListings: Listing[];
  nearbyAlternatives: Listing[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  inventoryCheck?: InventoryCheckResult;
}

interface KisanAiChatProps {
  isOpen: boolean;
  onClose: () => void;
  languageCode: LanguageCode;
  locationLabel: string;
  activeDistrict?: string;
  activeState?: string;
  userLat: number | null;
  userLng: number | null;
  approvedListings: Listing[];
  initialUserMessage?: string;
  initialAssistantMessage?: string;
  contextNote?: string;
  onOpenListing?: (listing: Listing) => void;
  onChangeLocation?: () => void;
  onPostListing?: () => void;
}

const HINDI_PLACE_ALIASES: Array<{ aliases: string[]; canonical: string; kind: "district" | "state" }> = [
  { aliases: ["गोड्डा", "godda", "gooda"], canonical: "Godda", kind: "district" },
  { aliases: ["दुमका", "dumka"], canonical: "Dumka", kind: "district" },
  { aliases: ["देवघर", "deoghar"], canonical: "Deoghar", kind: "district" },
  { aliases: ["साहिबगंज", "sahibganj"], canonical: "Sahibganj", kind: "district" },
  { aliases: ["पाकुड़", "pakur"], canonical: "Pakur", kind: "district" },
  { aliases: ["रांची", "राँची", "ranchi"], canonical: "Ranchi", kind: "district" },
  { aliases: ["धनबाद", "dhanbad"], canonical: "Dhanbad", kind: "district" },
  { aliases: ["गिरिडीह", "giridih"], canonical: "Giridih", kind: "district" },
  { aliases: ["लखनऊ", "lucknow"], canonical: "Lucknow", kind: "district" },
  { aliases: ["बाराबंकी", "barabanki"], canonical: "Barabanki", kind: "district" },
  { aliases: ["वाराणसी", "banaras", "varanasi"], canonical: "Varanasi", kind: "district" },
  { aliases: ["पटना", "patna"], canonical: "Patna", kind: "district" },
  { aliases: ["भागलपुर", "bhagalpur"], canonical: "Bhagalpur", kind: "district" },
  { aliases: ["बांका", "banka"], canonical: "Banka", kind: "district" },
  { aliases: ["गया", "gaya"], canonical: "Gaya", kind: "district" },
  { aliases: ["नालंदा", "nalanda"], canonical: "Nalanda", kind: "district" },
  { aliases: ["मुजफ्फरपुर", "muzaffarpur"], canonical: "Muzaffarpur", kind: "district" },
  { aliases: ["सीहोर", "sehore"], canonical: "Sehore", kind: "district" },
  { aliases: ["इंदौर", "indore"], canonical: "Indore", kind: "district" },
  { aliases: ["भोपाल", "bhopal"], canonical: "Bhopal", kind: "district" },
  { aliases: ["जयपुर", "jaipur"], canonical: "Jaipur", kind: "district" },
  { aliases: ["पुणे", "pune"], canonical: "Pune", kind: "district" },
  { aliases: ["नाशिक", "nashik"], canonical: "Nashik", kind: "district" },
  { aliases: ["लुधियाना", "ludhiana"], canonical: "Ludhiana", kind: "district" },
  { aliases: ["करनाल", "karnal"], canonical: "Karnal", kind: "district" },
  { aliases: ["झारखंड", "झारखण्ड", "jharkhand"], canonical: "Jharkhand", kind: "state" },
  { aliases: ["बिहार", "bihar"], canonical: "Bihar", kind: "state" },
  { aliases: ["उत्तर प्रदेश", "uttar pradesh"], canonical: "Uttar Pradesh", kind: "state" },
  { aliases: ["मध्य प्रदेश", "madhya pradesh"], canonical: "Madhya Pradesh", kind: "state" },
  { aliases: ["राजस्थान", "rajasthan"], canonical: "Rajasthan", kind: "state" },
  { aliases: ["हरियाणा", "haryana"], canonical: "Haryana", kind: "state" },
  { aliases: ["पंजाब", "punjab"], canonical: "Punjab", kind: "state" },
  { aliases: ["महाराष्ट्र", "maharashtra"], canonical: "Maharashtra", kind: "state" },
  { aliases: ["गुजरात", "gujarat"], canonical: "Gujarat", kind: "state" },
  { aliases: ["पश्चिम बंगाल", "west bengal"], canonical: "West Bengal", kind: "state" },
];

const ITEM_KEYWORD_MAP: Array<{ tokens: string[]; category?: CategoryId; terms: string[] }> = [
  { tokens: ["tractor", "tracter", "ट्रैक्टर", "ट्रेक्टर", "mahindra", "महिंद्रा", "swaraj", "स्वराज"], category: "MACHINERY", terms: ["tractor", "ट्रैक्टर", "mahindra", "swaraj"] },
  { tokens: ["rotavator", "rotwater", "रोटावेटर"], category: "MACHINERY", terms: ["rotavator", "रोटावेटर"] },
  { tokens: ["harvester", "हार्वेस्टर", "combine", "कंबाइन"], category: "MACHINERY", terms: ["harvester", "हार्वेस्टर", "combine"] },
  { tokens: ["thresher", "थ्रेशर", "tresher"], category: "MACHINERY", terms: ["thresher", "थ्रेशर"] },
  { tokens: ["machine", "machinery", "मशीन", "मशीनरी", "औज़ार", "tiller", "pump"], category: "MACHINERY", terms: [] },
  { tokens: ["buffalo", "bhains", "भैंस", "भैस", "murrah", "मुर्रा"], category: "LIVESTOCK", terms: ["buffalo", "भैंस", "murrah"] },
  { tokens: ["cow", "gaay", "gai", "गाय", "sahiwal", "साहीवाल"], category: "LIVESTOCK", terms: ["cow", "गाय", "sahiwal"] },
  { tokens: ["goat", "bakri", "बकरी", "poultry", "murgi", "मुर्गी"], category: "LIVESTOCK", terms: ["goat", "बकरी", "poultry"] },
  { tokens: ["pashu", "पशु", "animal", "janwar", "cattle", "livestock"], category: "LIVESTOCK", terms: [] },
  { tokens: ["wheat", "gehu", "gehun", "गेहूँ", "गेहूं", "sharbati", "शरबती"], category: "CROPS", terms: ["wheat", "गेहूँ", "गेहूं", "sharbati"] },
  { tokens: ["paddy", "dhan", "धान", "rice", "chawal", "चावल"], category: "CROPS", terms: ["paddy", "धान", "rice", "चावल"] },
  { tokens: ["potato", "aalu", "alu", "आलू", "onion", "pyaj", "pyaz", "प्याज", "tomato", "टमाटर"], category: "CROPS", terms: ["potato", "आलू", "onion", "प्याज", "tomato", "टमाटर"] },
  { tokens: ["crop", "fasal", "फसल", "sabji", "सब्जी", "anaj", "अनाज"], category: "CROPS", terms: [] },
  { tokens: ["land", "khet", "zameen", "jamin", "ज़मीन", "जमीन", "खेत", "bigha", "acre"], category: "LAND", terms: [] },
  { tokens: ["seed", "seeds", "beej", "बीज", "khad", "खाद", "urea", "यूरिया", "dap", "fertilizer", "दवा"], category: "SEEDS", terms: [] },
];

function detectLocationAndIntent(
  text: string,
  fallbackDistrict: string,
  fallbackState: string
): {
  placeName: string;
  placeKind: "district" | "state";
  explicitPlace: boolean;
  isAvailabilityQuery: boolean;
  category?: CategoryId;
  terms: string[];
} {
  const lower = text.toLowerCase();

  let placeName = fallbackDistrict || fallbackState || "";
  let placeKind: "district" | "state" = fallbackDistrict ? "district" : "state";
  let explicitPlace = false;

  for (const entry of HINDI_PLACE_ALIASES) {
    if (entry.aliases.some((alias) => lower.includes(alias.toLowerCase()))) {
      placeName = entry.canonical;
      placeKind = entry.kind;
      explicitPlace = true;
      break;
    }
  }

  if (!explicitPlace) {
    for (const st of INDIA_STATES) {
      if (lower.includes(st.name.toLowerCase())) {
        placeName = st.name;
        placeKind = "state";
        explicitPlace = true;
        break;
      }
      for (const dist of st.districts) {
        if (dist.length >= 4 && lower.includes(dist.toLowerCase())) {
          placeName = dist;
          placeKind = "district";
          explicitPlace = true;
          break;
        }
      }
      if (explicitPlace) break;
    }
  }

  let matchedCat: CategoryId | undefined;
  let matchedTerms: string[] = [];
  for (const rule of ITEM_KEYWORD_MAP) {
    if (rule.tokens.some((tok) => lower.includes(tok.toLowerCase()))) {
      matchedCat = rule.category;
      matchedTerms = rule.terms;
      break;
    }
  }

  const intentWords = [
    "hai kya",
    "ha kya",
    "h kya",
    "mil",
    "milega",
    "available",
    "stock",
    "उपलब्ध",
    "मिलेगा",
    "है क्या",
    "चाहिए",
    "chahiye",
    "saman",
    "सामान",
    "bazaar",
    "बाज़ार",
    "बाजार",
    "kaha",
    "कहाँ",
    "कहा",
    "near",
    "pas",
    "pass",
    "पास",
    "नज़दीक",
    "नजदीक",
    "zila",
    "jila",
    "district",
    "ज़िले",
    "जिले",
    "क्षेत्र",
    "kshetra",
    "chatr",
    "list",
    "दिखाओ",
    "dikhao",
    "cheapest",
    "sasta",
    "सस्ता",
    "rent",
    "किराया",
    "kiraya",
    "buy",
    "खरीद",
    "bech",
    "बेच",
  ];

  // Treat as marketplace check if asking availability/location/items AND not purely a disease question
  const isDiseaseQuestion =
    lower.includes("bimari") ||
    lower.includes("बीमारी") ||
    lower.includes("पत्ती") ||
    lower.includes("पीली") ||
    lower.includes("yellow") ||
    lower.includes("disease") ||
    lower.includes("keeda") ||
    lower.includes("कीड़ा") ||
    lower.includes("इलाज") ||
    lower.includes("remedy") ||
    lower.includes("दूध बढ़ाने");

  const hasIntent = intentWords.some((w) => lower.includes(w));
  const isAvailabilityQuery =
    !isDiseaseQuestion && (explicitPlace || (Boolean(matchedCat) && hasIntent) || (hasIntent && lower.includes("सामान")) || (hasIntent && lower.includes("saman")));

  return {
    placeName,
    placeKind,
    explicitPlace,
    isAvailabilityQuery,
    category: matchedCat,
    terms: matchedTerms,
  };
}

function checkLocalInventory(
  query: string,
  allListings: Listing[],
  activeDistrict: string,
  activeState: string,
  userLat: number | null,
  userLng: number | null
): InventoryCheckResult | undefined {
  const intent = detectLocationAndIntent(query, activeDistrict, activeState);
  if (!intent.isAvailabilityQuery || !intent.placeName) return undefined;

  const activePool = allListings.filter(
    (item) => item.moderationStatus === "APPROVED" && !item.sold && !isListingExpired(item)
  );

  const matchesItem = (item: Listing): boolean => {
    if (intent.category && item.categoryId !== intent.category) return false;
    if (intent.terms.length > 0) {
      const hay = `${item.titleHi} ${item.titleEn} ${item.descriptionHi}`.toLowerCase();
      return intent.terms.some((t) => hay.includes(t.toLowerCase()));
    }
    return true;
  };

  const sortByDistance = (arr: Listing[]) =>
    [...arr].sort((a, b) => {
      const da = calculateDistanceKm(userLat, userLng, a.latitude, a.longitude) ?? 99999;
      const db = calculateDistanceKm(userLat, userLng, b.latitude, b.longitude) ?? 99999;
      return da - db;
    });

  // 1. Check exact location match (district or state)
  const exactPlaceMatches = sortByDistance(
    activePool.filter((item) => {
      const placeOk =
        intent.placeKind === "district"
          ? locationNamesMatch(item.district, intent.placeName, "district")
          : locationNamesMatch(item.state, intent.placeName, "state");
      return placeOk && matchesItem(item);
    })
  );

  if (exactPlaceMatches.length > 0) {
    return {
      targetLabel: intent.placeName,
      scope: intent.placeKind,
      matchedListings: exactPlaceMatches.slice(0, 6),
      nearbyAlternatives: [],
    };
  }

  // 2. If district had 0 exact matches, check same item across nearby/other districts honestly
  const alternatives = sortByDistance(activePool.filter(matchesItem)).slice(0, 4);
  return {
    targetLabel: intent.placeName,
    scope: "none",
    matchedListings: [],
    nearbyAlternatives: alternatives,
  };
}

function getSpeechLocale(lang: LanguageCode): string {
  switch (lang) {
    case "en":
      return "en-IN";
    case "te":
      return "te-IN";
    case "mr":
      return "mr-IN";
    default:
      return "hi-IN";
  }
}

function getStarterPrompts(lang: LanguageCode, district: string): string[] {
  const place = district || (lang === "en" ? "my area" : "मेरे क्षेत्र");
  if (lang === "en") {
    return [
      `Is any tractor available in ${place}?`,
      `What items are listed in ${place}?`,
      "Best remedy for yellow wheat leaves?",
      "IFFCO Urea & DAP rate today?",
    ];
  }
  return [
    `क्या ${place} में ट्रैक्टर उपलब्ध है?`,
    `${place} में अभी कौन-कौन सा सामान है?`,
    "गेहूँ की पत्ती पीली पड़ जाए तो क्या करें?",
    "यूरिया और DAP का रेट क्या है?",
  ];
}

function getWelcomeText(lang: LanguageCode, district: string): string {
  const place = district ? ` (${district})` : "";
  if (lang === "en") {
    return `Namaste! I am Kisan Mitra AI. Ask me by voice or text about any location${place} — I will instantly check the marketplace and tell you what's available, plus help with crops, cattle, and rates.`;
  }
  if (lang === "te") {
    return `నమస్తే! నేను కిసాన్ మిత్ర AI. ఏదైనా ప్రాంతం${place} గురించి అడగండి — మీ దగ్గర ఏ వస్తువులు అందుబాటులో ఉన్నాయో వెంటనే చెబుతాను.`;
  }
  if (lang === "mr") {
    return `नमस्कार! मी किसान मित्र AI आहे. कोणत्याही ठिकाणाबाबत${place} विचारा — तिथे कोणते सामान उपलब्ध आहे हे मी लगेच तपासून सांगेन.`;
  }
  return `नमस्ते किसान भाई! मैं किसान मित्र AI हूँ। आप किसी भी ज़िले या क्षेत्र${place} का नाम लेकर पूछें — मैं तुरंत पूरा बाज़ार जांच कर बताऊँगा कि वहाँ सामान उपलब्ध है या नहीं!`;
}

export const KisanAiChat: React.FC<KisanAiChatProps> = ({
  isOpen,
  onClose,
  languageCode,
  locationLabel,
  activeDistrict = "",
  activeState = "",
  userLat,
  userLng,
  approvedListings,
  initialUserMessage,
  initialAssistantMessage,
  contextNote = "",
  onOpenListing,
  onChangeLocation,
  onPostListing,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "welcome", role: "assistant", text: getWelcomeText(languageCode, activeDistrict) },
  ]);
  const [inputText, setInputText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recRef = useRef<{ stop: () => void } | null>(null);
  const lastSeedRef = useRef("");

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeakingId(null);
  };

  const speakMessage = (text: string, msgId: string) => {
    if (!("speechSynthesis" in window) || !text.trim()) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*#_`✅⚠️]/g, "").trim();
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.lang = getSpeechLocale(languageCode);
      utter.rate = 0.98;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(msgId);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingId(null);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      if (recRef.current) {
        try {
          recRef.current.stop();
        } catch {
          // ignore
        }
      }
      return;
    }

    const seedKey = `${initialUserMessage || ""}||${initialAssistantMessage || ""}||${contextNote}`;
    if ((initialUserMessage || initialAssistantMessage) && seedKey !== lastSeedRef.current) {
      lastSeedRef.current = seedKey;
      const seeded: ChatMessage[] = [];
      if (initialUserMessage) {
        seeded.push({ id: `u-init-${Date.now()}`, role: "user", text: initialUserMessage });
      }
      if (initialAssistantMessage) {
        seeded.push({
          id: `a-init-${Date.now()}`,
          role: "assistant",
          text: initialAssistantMessage,
        });
      }
      if (seeded.length > 0) {
        setMessages(seeded);
      }
    }
  }, [isOpen, initialUserMessage, initialAssistantMessage, contextNote]);

  useEffect(() => {
    if (!isOpen) return;
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const activeCatalogCount = useMemo(
    () =>
      approvedListings.filter(
        (l) => l.moderationStatus === "APPROVED" && !l.sold && !isListingExpired(l)
      ).length,
    [approvedListings]
  );

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? inputText).trim();
    if (!text || streaming) return;

    setErrorMsg("");
    setInputText("");
    stopSpeaking();

    // Instant client-side marketplace location check
    const inventoryCheck = checkLocalInventory(
      text,
      approvedListings,
      activeDistrict,
      activeState,
      userLat,
      userLng
    );

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text };
    const assistantId = `a-${Date.now()}`;
    const historyForApi = [...messages.filter((m) => m.id !== "welcome"), userMsg]
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", text: "", inventoryCheck },
    ]);
    setStreaming(true);

    // Send up to 40 active approved listings INCLUDING district & state, sorted nearest first
    const listingsSummary = approvedListings
      .filter((item) => item.moderationStatus === "APPROVED" && !item.sold && !isListingExpired(item))
      .map((item) => ({
        id: item.listingId,
        titleHi: item.titleHi,
        titleEn: item.titleEn,
        categoryId: item.categoryId,
        modeId: item.modeId,
        priceRupees: item.priceRupees,
        priceUnitHi: item.priceUnitHi,
        village: item.village,
        district: item.district,
        state: item.state,
        distanceKm: calculateDistanceKm(userLat, userLng, item.latitude, item.longitude),
      }))
      .sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999))
      .slice(0, 40);

    const seedsSummary = SEEDS_AND_FERTILIZERS.slice(0, 6).map((s) => ({
      nameHi: s.nameHi,
      nameEn: s.nameEn,
      priceRupees: s.priceRupees,
      unitHi: s.unitHi,
      shopNameHi: s.shopNameHi,
      distanceKm: calculateDistanceKm(userLat, userLng, s.latitude, s.longitude),
    }));

    const controller = new AbortController();
    abortRef.current = controller;

    let fullReply = "";
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyForApi,
          languageCode,
          locationLabel,
          activeDistrict,
          activeState,
          listingsSummary,
          seedsSummary,
          contextNote,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.error ||
            (languageCode === "en"
              ? "Could not reach AI right now."
              : "AI से संपर्क नहीं हो सका, कृपया फिर प्रयास करें।")
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.delta) {
              fullReply += payload.delta;
              const snapshot = fullReply;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: snapshot } : m))
              );
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message && !parseErr.message.includes("JSON")) {
              throw parseErr;
            }
          }
        }
      }

      if (autoSpeak && fullReply.trim()) {
        speakMessage(fullReply, assistantId);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // stopped by user
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : languageCode === "en"
            ? "Network error. Please retry."
            : "नेटवर्क त्रुटि हुई, कृपया फिर कोशिश करें।";
        setErrorMsg(msg);
        if (!fullReply && !inventoryCheck) {
          setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        }
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const toggleVoiceInput = () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg(
        languageCode === "en"
          ? "Voice input is not supported in this browser. Please type your question."
          : "इस ब्राउज़र में आवाज़ इनपुट उपलब्ध नहीं है। कृपया लिखकर पूछें।"
      );
      return;
    }

    stopSpeaking();
    setErrorMsg("");
    // @ts-expect-error Browser SpeechRecognition constructor
    const recognition = new SpeechRec();
    recognition.lang = getSpeechLocale(languageCode);
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recRef.current = recognition;
    setListening(true);

    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || "";
      setListening(false);
      if (spoken) {
        void sendMessage(spoken);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setErrorMsg(
        languageCode === "en"
          ? "Could not hear clearly. Please tap the mic and speak again."
          : "आवाज़ साफ़ नहीं सुनी जा सकी। कृपया माइक दबाकर फिर बोलें।"
      );
    };
    recognition.onend = () => {
      setListening(false);
    };
    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const handleResetChat = () => {
    stopSpeaking();
    if (abortRef.current) abortRef.current.abort();
    lastSeedRef.current = "";
    setErrorMsg("");
    setMessages([
      { id: "welcome", role: "assistant", text: getWelcomeText(languageCode, activeDistrict) },
    ]);
  };

  if (!isOpen) return null;

  const starters = getStarterPrompts(languageCode, activeDistrict);

  const renderListingMiniCard = (item: Listing, keyPrefix: string) => {
    const dist = calculateDistanceKm(userLat, userLng, item.latitude, item.longitude);
    const thumb = item.photoUris?.[0];
    return (
      <button
        key={`${keyPrefix}-${item.listingId}`}
        type="button"
        onClick={() => onOpenListing?.(item)}
        className="text-left w-[190px] shrink-0 rounded-xl bg-white border border-[#E5E2D7] hover:border-[#1B5E20] overflow-hidden shadow-xs hover:shadow-sm transition-all cursor-pointer flex flex-col"
      >
        <div className="h-24 w-full bg-[#EFECE3] relative overflow-hidden">
          {thumb ? (
            <img
              src={thumb}
              alt={item.titleHi || item.titleEn}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#566052] text-xs font-medium">
              {item.categoryId}
            </div>
          )}
          <span
            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold text-white ${
              item.modeId === "RENT" ? "bg-[#E65100]" : "bg-[#1B5E20]"
            }`}
          >
            {item.modeId === "RENT"
              ? languageCode === "en"
                ? "RENT"
                : "किराया"
              : languageCode === "en"
              ? "SELL"
              : "बिक्री"}
          </span>
        </div>
        <div className="p-2 space-y-0.5 flex-1 flex flex-col justify-between">
          <div>
            <div className="font-num text-sm font-bold text-[#1B5E20] leading-tight">
              ₹{formatRupees(item.priceRupees)}
            </div>
            <div className="text-xs font-semibold text-[#1B2118] line-clamp-1">
              {languageCode === "en" ? item.titleEn || item.titleHi : item.titleHi || item.titleEn}
            </div>
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] text-[#566052] pt-1">
            <span className="truncate flex items-center gap-0.5">
              <MapPin className="w-2.5 h-2.5 shrink-0 text-[#E65100]" />
              {item.district || item.village}
            </span>
            {dist !== null && <span className="font-num shrink-0">{Math.round(dist)} km</span>}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:justify-end p-0 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={languageCode === "en" ? "Kisan Mitra AI Chat" : "किसान मित्र AI बातचीत"}
    >
      <div
        className="bg-[#F6F4EC] w-full sm:w-[440px] h-[90vh] sm:h-[680px] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-[#DFDBD0] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Elegant Emerald & Gold Header */}
        <div className="bg-gradient-to-br from-[#0B3210] via-[#1B5E20] to-[#004D40] text-white px-4 py-3.5 shrink-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#FF8F00] p-[2px] shrink-0 shadow-md">
                <div className="w-full h-full rounded-[14px] bg-[#0F3D14] flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-[#FFD54F]" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#4ADE80] border-2 border-[#0F3D14]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold leading-tight truncate">
                  {languageCode === "en" ? "Kisan Mitra AI" : "किसान मित्र AI"}
                </h2>
                <p className="text-[11px] text-white/85 truncate">
                  {languageCode === "en"
                    ? `Checking ${activeCatalogCount} live ads across India`
                    : `${activeCatalogCount} लाइव विज्ञापन जांच कर जवाब देता है`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                title={autoSpeak ? "Auto voice reply ON" : "Auto voice reply OFF"}
                aria-label={autoSpeak ? "Mute auto voice" : "Enable auto voice"}
                className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  autoSpeak ? "bg-white/20 text-[#FFD54F]" : "bg-white/10 text-white/70"
                }`}
              >
                {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                title={languageCode === "en" ? "New chat" : "नई बातचीत"}
                aria-label="New chat"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Clickable Location Context Strip */}
          <button
            type="button"
            onClick={() => onChangeLocation?.()}
            className="w-full rounded-xl bg-white/12 hover:bg-white/20 px-3 py-1.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#FFD54F] shrink-0" />
              <span className="text-[11px] font-semibold truncate text-white/95">
                {locationLabel ||
                  [activeDistrict, activeState].filter(Boolean).join(", ") ||
                  (languageCode === "en" ? "Set your village/district" : "अपना गाँव/ज़िला चुनें")}
              </span>
            </div>
            {onChangeLocation && (
              <span className="text-[11px] font-bold text-[#FFD54F] inline-flex items-center shrink-0">
                {languageCode === "en" ? "Change" : "बदलें"}
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            )}
          </button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3.5">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            const isSpeaking = speakingId === msg.id;
            const check = msg.inventoryCheck;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                <div
                  className={`flex items-end gap-2 max-w-[94%] ${isUser ? "flex-row-reverse" : ""}`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#1B5E20] to-[#004D40] text-[#FFD54F] flex items-center justify-center shrink-0 shadow-xs mb-1">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line shadow-[0_1px_3px_rgba(27,33,24,0.06)] ${
                      isUser
                        ? "bg-gradient-to-br from-[#1B5E20] to-[#144618] text-white rounded-br-sm"
                        : "bg-white text-[#1B2118] border border-[#E5E2D7] rounded-bl-sm"
                    }`}
                  >
                    {msg.text ? (
                      isUser ? msg.text : msg.text.replace(/\*\*/g, "")
                    ) : (
                      <span className="inline-flex items-center gap-2 text-[#566052]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#1B5E20]" />
                        {languageCode === "en"
                          ? "Checking your area & preparing reply..."
                          : "आपके क्षेत्र में बाज़ार जांच रहे हैं..."}
                      </span>
                    )}
                  </div>
                </div>

                {/* Live Marketplace Availability Strip */}
                {!isUser && check && (
                  <div className="ml-9 mt-2 w-[calc(100%-2.25rem)] max-w-full rounded-2xl border overflow-hidden shadow-xs bg-white border-[#E5E2D7]">
                    {check.matchedListings.length > 0 ? (
                      <>
                        <div className="px-3 py-2 bg-[#E8F5E9] border-b border-[#C8E6C9] flex items-center gap-1.5 text-xs font-bold text-[#1B5E20]">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span className="truncate">
                            {languageCode === "en"
                              ? `${check.matchedListings.length} matching ad(s) available in ${check.targetLabel}`
                              : `${check.targetLabel} में ${check.matchedListings.length} विज्ञापन उपलब्ध हैं`}
                          </span>
                        </div>
                        <div className="p-2.5 flex items-stretch gap-2 overflow-x-auto no-scrollbar">
                          {check.matchedListings.map((item) =>
                            renderListingMiniCard(item, msg.id)
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="px-3 py-2 bg-[#FFF8E1] border-b border-[#FFE082] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#7C4A00] min-w-0">
                            <AlertCircle className="w-4 h-4 shrink-0 text-[#E65100]" />
                            <span className="truncate">
                              {languageCode === "en"
                                ? `Not available in ${check.targetLabel} yet`
                                : `${check.targetLabel} में अभी यह उपलब्ध नहीं है`}
                            </span>
                          </div>
                          {onPostListing && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onPostListing();
                              }}
                              className="px-2 py-1 rounded-lg bg-[#E65100] hover:bg-[#CC4700] text-white text-[10px] font-bold inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{languageCode === "en" ? "Sell" : "बेचें"}</span>
                            </button>
                          )}
                        </div>
                        {check.nearbyAlternatives.length > 0 && (
                          <div className="p-2.5 space-y-1.5">
                            <div className="text-[10px] font-semibold text-[#566052]">
                              {languageCode === "en"
                                ? "Closest options in other districts:"
                                : "दूसरे ज़िलों में सबसे नज़दीकी विकल्प:"}
                            </div>
                            <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar">
                              {check.nearbyAlternatives.map((item) =>
                                renderListingMiniCard(item, `${msg.id}-alt`)
                              )}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {!isUser && msg.text && (
                  <button
                    type="button"
                    onClick={() =>
                      isSpeaking ? stopSpeaking() : speakMessage(msg.text, msg.id)
                    }
                    className="ml-9 mt-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold text-[#1B5E20] hover:bg-[#D7F0D9]/60 inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        <span>{languageCode === "en" ? "Stop" : "रोकें"}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{languageCode === "en" ? "Listen" : "आवाज़ में सुनें"}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}

          {messages.length <= 1 && !streaming && (
            <div className="pt-1 space-y-2">
              <div className="text-[11px] font-semibold text-[#566052] px-1">
                {languageCode === "en" ? "Try asking:" : "इनमें से कुछ भी पूछें:"}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {starters.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="text-left px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#E8F5E9] border border-[#DFDBD0] hover:border-[#1B5E20]/40 text-xs font-medium text-[#1B2118] transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span>{q}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#1B5E20] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-[#FFEBEE] border border-[#EF9A9A] text-[#C62828] px-3 py-2 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <div ref={listEndRef} />
        </div>

        {/* Voice Listening Indicator */}
        {listening && (
          <div className="px-4 py-2.5 bg-gradient-to-r from-[#FFF3E0] to-[#FFE0B2] border-t border-[#FFB74D] text-[#BF360C] text-xs font-bold flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E65100] animate-ping" />
              <Mic className="w-4 h-4" />
              {languageCode === "en"
                ? "Listening... speak your location or question!"
                : "सुन रहे हैं... अपना ज़िला या सवाल बोलिए!"}
            </span>
            <button
              type="button"
              onClick={toggleVoiceInput}
              className="underline cursor-pointer"
            >
              {languageCode === "en" ? "Stop" : "रोकें"}
            </button>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 pb-safe bg-white border-t border-[#E5E2D7] flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={listening ? "Stop listening" : "Speak to AI"}
            className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-all shadow-sm cursor-pointer ${
              listening
                ? "bg-[#C62828] text-white scale-105"
                : "bg-gradient-to-br from-[#FF8F00] to-[#E65100] hover:from-[#F57C00] hover:to-[#CC4700] text-white"
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              languageCode === "en"
                ? "Ask e.g. 'Tractor in Godda?' or crop help..."
                : "जैसे: 'गोड्डा में ट्रैक्टर है क्या?' या फसल सलाह..."
            }
            className="flex-1 min-w-0 px-3.5 py-2.5 min-h-[46px] rounded-xl bg-[#FAF8F2] border border-[#D5D1C5] focus:border-[#1B5E20] text-sm text-[#1B2118] outline-none"
          />

          <button
            type="submit"
            disabled={streaming || !inputText.trim()}
            aria-label="Send message"
            className="w-11 h-11 rounded-xl bg-[#1B5E20] hover:bg-[#144618] disabled:bg-[#D5D1C5] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {streaming ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

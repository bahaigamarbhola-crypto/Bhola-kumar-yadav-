import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, signOut, type User as FirebaseUser } from "firebase/auth";
import {
  Beef,
  Camera,
  ChevronDown,
  LandPlot,
  LayoutGrid,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Plus,
  Search,
  Sparkles,
  Sprout,
  Store,
  Tractor,
  User as UserIcon,
  Volume2,
  Wheat,
  X,
} from "lucide-react";
import { AiDoctorView } from "./components/AiDoctorView";
import { CreateListingModal } from "./components/CreateListingModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { KisanAiChat } from "./components/KisanAiChat";
import { LanguageScreen } from "./components/LanguageScreen";
import { ListingCard } from "./components/ListingCard";
import { ListingDetailModal } from "./components/ListingDetailModal";
import { LocationSetupModal } from "./components/LocationSetupModal";
import { LoginScreen } from "./components/LoginScreen";
import { MandiBhavBar } from "./components/MandiBhavBar";
import { MapView, type LocationScope } from "./components/MapView";
import { ProfileView } from "./components/ProfileView";
import { SeedsFertilizersView } from "./components/SeedsFertilizersView";
import { locationNamesMatch } from "./data/indiaLocations";
import { DEFAULT_VILLAGE_LOCATION, SAMPLE_LISTINGS } from "./data/sampleData";
import { TRANSLATIONS } from "./i18n/translations";
import { auth } from "./lib/firebase";
import {
  fetchApprovedListings,
  fetchDoctorLogs,
  fetchMyListings,
  fetchSavedListingIds,
  getUserProfile,
  saveUserProfile,
  toggleSaveListing,
} from "./lib/firestoreService";
import type {
  CategoryId,
  DoctorLog,
  LanguageCode,
  Listing,
  ModeId,
  ModerationStatus,
  NavTab,
  UserProfile,
} from "./types";
import {
  calculateDistanceKm,
  isListingExpired,
  matchesListingFuzzy,
  resolveSmartSearchQuery,
} from "./utils/fuzzySearch";

const LANG_STORAGE_KEY = "kisan_bazaar_lang";
const GUEST_BROWSE_KEY = "kisan_bazaar_guest";
const GUEST_LOC_STORAGE_KEY = "kisan_bazaar_guest_loc";

type OnboardingStage = "loading" | "language" | "login" | "app";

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

function speakTts(text: string, lang: LanguageCode) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = getSpeechLocale(lang);
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech error
  }
}

function KisanBazaarApp() {
  const [stage, setStage] = useState<OnboardingStage>("loading");
  const [languageCode, setLanguageCode] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === "en" || saved === "te" || saved === "mr" || saved === "hi" ? saved : "hi";
  });

  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [guestLocation, setGuestLocation] = useState<{
    state: string;
    district: string;
    block: string;
    panchayat: string;
    village: string;
    latitude: number | null;
    longitude: number | null;
  }>(() => {
    try {
      const raw = localStorage.getItem(GUEST_LOC_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { ...DEFAULT_VILLAGE_LOCATION };
  });

  const [showLocationModal, setShowLocationModal] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [homeViewMode, setHomeViewMode] = useState<"grid" | "map">("grid");

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [aiKeywords, setAiKeywords] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | "ALL">("ALL");
  const [modeFilter, setModeFilter] = useState<ModeId | "ALL">("ALL");
  const [locationScope, setLocationScope] = useState<LocationScope>("district");
  const [sortBy, setSortBy] = useState<"nearest" | "newest" | "price_asc" | "price_desc">("nearest");
  const [machineryModeFilter, setMachineryModeFilter] = useState<ModeId | "ALL">("ALL");
  const [listeningVoice, setListeningVoice] = useState(false);

  // Inline AI search answer state (matching Android HomeScreen.kt)
  const [aiAnswerLoading, setAiAnswerLoading] = useState(false);
  const [aiAnswerText, setAiAnswerText] = useState("");
  const [aiAnswerError, setAiAnswerError] = useState("");
  const [aiPriorityIds, setAiPriorityIds] = useState<string[]>([]);

  // Data (SampleData + Firestore user data)
  const [approvedListings, setApprovedListings] = useState<Listing[]>(SAMPLE_LISTINGS);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [doctorLogs, setDoctorLogs] = useState<DoctorLog[]>([]);
  const [loadingMarketplace, setLoadingMarketplace] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Modals
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createDefaults, setCreateDefaults] = useState<{ cat: CategoryId; mode: ModeId }>({
    cat: "CROPS",
    mode: "SELL",
  });
  const [showAiChat, setShowAiChat] = useState(false);
  const [aiChatSeed, setAiChatSeed] = useState<{
    userMsg?: string;
    assistantMsg?: string;
    contextNote?: string;
  }>({});

  const openAiChatWith = (seed: {
    userMsg?: string;
    assistantMsg?: string;
    contextNote?: string;
  } = {}) => {
    setAiChatSeed(seed);
    setShowAiChat(true);
  };

  const t = TRANSLATIONS[languageCode];

  const loadMarketplace = useCallback(async (uid?: string) => {
    const activeUid = uid ?? auth.currentUser?.uid;
    setLoadingMarketplace(true);
    try {
      const list = await fetchApprovedListings(activeUid);
      setApprovedListings(list);
    } catch (err) {
      console.error("Failed loading marketplace:", err);
      setApprovedListings(SAMPLE_LISTINGS);
    } finally {
      setLoadingMarketplace(false);
    }
  }, []);

  const loadUserScopedData = useCallback(async (uid: string) => {
    try {
      const [prof, mine, saved, logs] = await Promise.all([
        getUserProfile(uid).catch(() => null),
        fetchMyListings(uid).catch(() => []),
        fetchSavedListingIds(uid).catch(() => []),
        fetchDoctorLogs(uid).catch(() => []),
      ]);
      setProfile(prof);
      if (prof?.languageCode) {
        setLanguageCode(prof.languageCode);
        localStorage.setItem(LANG_STORAGE_KEY, prof.languageCode);
      }
      setMyListings(mine);
      setSavedIds(new Set(saved));
      setDoctorLogs(logs);
      if (!prof || !prof.village || !prof.state) {
        setShowLocationModal(true);
      }
    } catch (err) {
      console.error("Failed loading user data:", err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        await Promise.all([loadUserScopedData(user.uid), loadMarketplace(user.uid)]);
        setStage("app");
      } else {
        setProfile(null);
        setMyListings([]);
        setSavedIds(new Set());
        setDoctorLogs([]);
        void loadMarketplace();
        const chosenLang = localStorage.getItem(LANG_STORAGE_KEY);
        const isGuest = localStorage.getItem(GUEST_BROWSE_KEY) === "1";
        if (!chosenLang) {
          setStage("language");
        } else if (isGuest) {
          setStage("app");
        } else {
          setStage("login");
        }
      }
    });
    return () => unsub();
  }, [loadUserScopedData, loadMarketplace]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(""), 5000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showCreateModal) setShowCreateModal(false);
      else if (showLocationModal && (profile?.village || !authUser)) setShowLocationModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCreateModal, showLocationModal, profile?.village, authUser]);

  const activeLocation = profile
    ? {
        village: profile.village,
        block: profile.block,
        district: profile.district,
        state: profile.state,
        latitude: profile.latitude,
        longitude: profile.longitude,
      }
    : guestLocation;

  const smartSearch = useMemo(() => resolveSmartSearchQuery(searchQuery), [searchQuery]);

  const homeBaseListings = useMemo(() => {
    const base = approvedListings
      .filter((item) => {
        if (item.sold) return false;
        if (item.moderationStatus !== "APPROVED") return false;
        if (isListingExpired(item)) return false;
        if (categoryFilter !== "ALL" && item.categoryId !== categoryFilter) return false;
        if (modeFilter !== "ALL" && item.modeId !== modeFilter) return false;
        if (!matchesListingFuzzy(item, searchQuery, aiKeywords)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "price_asc") return a.priceRupees - b.priceRupees;
        if (sortBy === "price_desc") return b.priceRupees - a.priceRupees;
        if (sortBy === "newest") return b.createdAt - a.createdAt;
        if (Boolean(a.isUserCreated) !== Boolean(b.isUserCreated)) {
          return a.isUserCreated ? -1 : 1;
        }
        const dA = calculateDistanceKm(
          activeLocation.latitude,
          activeLocation.longitude,
          a.latitude,
          a.longitude
        );
        const dB = calculateDistanceKm(
          activeLocation.latitude,
          activeLocation.longitude,
          b.latitude,
          b.longitude
        );
        if (dA !== null && dB !== null) return dA - dB;
        return b.createdAt - a.createdAt;
      });

    if (aiPriorityIds.length > 0) {
      const prioritySet = new Set(aiPriorityIds);
      const priority = aiPriorityIds
        .map((id) => approvedListings.find((l) => l.listingId === id))
        .filter((x): x is Listing => x !== undefined && !x.sold && !isListingExpired(x));
      const rest = base.filter((item) => !prioritySet.has(item.listingId));
      return [...priority, ...rest];
    }
    return base;
  }, [
    approvedListings,
    categoryFilter,
    modeFilter,
    sortBy,
    searchQuery,
    aiKeywords,
    activeLocation,
    aiPriorityIds,
  ]);

  const filteredHomeListings = useMemo(() => {
    if (locationScope === "all") return homeBaseListings;
    return homeBaseListings.filter((item) => {
      if (locationScope === "district" && activeLocation.district) {
        const distMatch = locationNamesMatch(item.district, activeLocation.district, "district");
        const stateOk =
          !activeLocation.state ||
          !item.state ||
          locationNamesMatch(item.state, activeLocation.state, "state");
        return distMatch && stateOk;
      }
      if (locationScope === "state" && activeLocation.state) {
        return locationNamesMatch(item.state, activeLocation.state, "state");
      }
      return true;
    });
  }, [homeBaseListings, locationScope, activeLocation.district, activeLocation.state]);

  const seedsListings = useMemo(
    () =>
      approvedListings.filter(
        (item) =>
          item.categoryId === "SEEDS" &&
          item.moderationStatus === "APPROVED" &&
          !item.sold &&
          !isListingExpired(item)
      ),
    [approvedListings]
  );

  const machineryListings = useMemo(
    () =>
      approvedListings
        .filter((item) => {
          if (item.sold || item.moderationStatus !== "APPROVED" || isListingExpired(item)) return false;
          if (item.categoryId !== "MACHINERY") return false;
          if (machineryModeFilter !== "ALL" && item.modeId !== machineryModeFilter) return false;
          return true;
        })
        .sort((a, b) => {
          const dA =
            calculateDistanceKm(
              activeLocation.latitude,
              activeLocation.longitude,
              a.latitude,
              a.longitude
            ) ?? 9999;
          const dB =
            calculateDistanceKm(
              activeLocation.latitude,
              activeLocation.longitude,
              b.latitude,
              b.longitude
            ) ?? 9999;
          return dA - dB;
        }),
    [approvedListings, machineryModeFilter, activeLocation]
  );

  const savedListingsResolved = useMemo(() => {
    const map = new Map<string, Listing>();
    approvedListings.forEach((l) => map.set(l.listingId, l));
    myListings.forEach((l) => map.set(l.listingId, l));
    return Array.from(savedIds)
      .map((id) => map.get(id))
      .filter((x): x is Listing => Boolean(x));
  }, [approvedListings, myListings, savedIds]);

  const runInlineAiSearch = async (customQuery?: string) => {
    const q = (customQuery ?? searchQuery).trim();
    if (!q) return;
    setSearchQuery(q);
    setAiAnswerLoading(true);
    setAiAnswerError("");
    setAiAnswerText("");
    try {
      const summary = approvedListings
        .map((item) => ({
          id: item.listingId,
          titleHi: item.titleHi,
          titleEn: item.titleEn,
          categoryId: item.categoryId,
          priceRupees: item.priceRupees,
          village: item.village,
          district: item.district,
          distanceKm: calculateDistanceKm(
            activeLocation.latitude,
            activeLocation.longitude,
            item.latitude,
            item.longitude
          ),
        }))
        .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))
        .slice(0, 15);
      const res = await fetch("/api/ai/search-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          languageCode,
          mode: "ASK_AI",
          listingsSummary: summary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI सहायक से संपर्क नहीं हो सका।");
      setAiAnswerText(data.answer || "");
      setAiKeywords(Array.isArray(data.keywords) ? data.keywords : []);
      setAiPriorityIds(
        Array.isArray(data.matchedListingIds) ? data.matchedListingIds.map(String) : []
      );
    } catch (err) {
      setAiAnswerError(
        err instanceof Error ? err.message : "AI से संपर्क नहीं हो सका। कृपया पुनः प्रयास करें।"
      );
    } finally {
      setAiAnswerLoading(false);
    }
  };

  const clearAiAnswer = () => {
    setAiAnswerText("");
    setAiAnswerError("");
    setAiAnswerLoading(false);
    setAiKeywords([]);
    setAiPriorityIds([]);
  };

  const handleLanguageChange = async (lang: LanguageCode) => {
    setLanguageCode(lang);
    localStorage.setItem(LANG_STORAGE_KEY, lang);
    if (authUser && profile) {
      await saveUserProfile({ ...profile, languageCode: lang }, false);
      setProfile({ ...profile, languageCode: lang });
    }
  };

  const handleVoiceSearch = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      const fallback = "AI देखो पुराना ट्रैक्टर मेरे लोकेशन से सबसे नज़दीक कौन सा है?";
      void runInlineAiSearch(fallback);
      return;
    }

    // @ts-expect-error Browser speech recognition constructor
    const recognition = new SpeechRec();
    recognition.lang = getSpeechLocale(languageCode);
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListeningVoice(true);
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const spoken = event.results?.[0]?.[0]?.transcript || "";
      if (spoken) {
        void runInlineAiSearch(spoken);
      }
      setListeningVoice(false);
    };
    recognition.onerror = () => setListeningVoice(false);
    recognition.onend = () => setListeningVoice(false);
    recognition.start();
  };

  const handleToggleSave = async (listingId: string) => {
    if (!authUser) {
      setToastMsg(t.loginRequiredMsg);
      setStage("login");
      return;
    }
    const currentlySaved = savedIds.has(listingId);
    const next = new Set(savedIds);
    if (currentlySaved) next.delete(listingId);
    else next.add(listingId);
    setSavedIds(next);
    await toggleSaveListing(authUser.uid, listingId, currentlySaved);
  };

  const handleOpenSell = (cat: CategoryId = "CROPS", mode: ModeId = "SELL") => {
    if (!authUser) {
      setToastMsg(t.loginRequiredMsg);
      setStage("login");
      return;
    }
    if (!profile || !profile.village) {
      setShowLocationModal(true);
      return;
    }
    setCreateDefaults({ cat, mode });
    setShowCreateModal(true);
  };

  const handleSaveLocation = async (locData: {
    farmerName: string;
    phone: string;
    state: string;
    district: string;
    block: string;
    panchayat: string;
    village: string;
    latitude: number | null;
    longitude: number | null;
  }) => {
    if (authUser) {
      await saveUserProfile(
        {
          userId: authUser.uid,
          languageCode,
          ...locData,
        },
        !profile
      );
      await loadUserScopedData(authUser.uid);
    } else {
      const nextGuest = {
        state: locData.state,
        district: locData.district,
        block: locData.block,
        panchayat: locData.panchayat,
        village: locData.village,
        latitude: locData.latitude,
        longitude: locData.longitude,
      };
      setGuestLocation(nextGuest);
      localStorage.setItem(GUEST_LOC_STORAGE_KEY, JSON.stringify(nextGuest));
    }
    setLocationScope(locData.district ? "district" : "state");
    setShowLocationModal(false);
  };

  if (stage === "loading") {
    return (
      <div className="min-h-screen bg-[#FAF8F2] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#1B5E20]" />
        <p className="text-sm font-medium text-[#566052]">{t.loadingListings}</p>
      </div>
    );
  }

  if (stage === "language") {
    return (
      <LanguageScreen
        selectedLanguage={languageCode}
        onSelectLanguage={(lang) => void handleLanguageChange(lang)}
        onContinue={() => {
          localStorage.setItem(LANG_STORAGE_KEY, languageCode);
          setStage(authUser ? "app" : "login");
        }}
      />
    );
  }

  if (stage === "login") {
    return (
      <LoginScreen
        languageCode={languageCode}
        onChangeLanguage={() => setStage("language")}
        onBrowseAsGuest={() => {
          localStorage.setItem(GUEST_BROWSE_KEY, "1");
          setStage("app");
        }}
        onAuthSuccess={() => {
          localStorage.removeItem(GUEST_BROWSE_KEY);
          setStage("app");
        }}
      />
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Store; isCenter?: boolean }> = [
    { id: "home", label: languageCode === "en" ? "Home" : "होम", icon: Store },
    { id: "seeds", label: languageCode === "en" ? "Seeds" : "खाद-बीज", icon: Sprout },
    {
      id: "doctor",
      label: languageCode === "en" ? "AI Doctor" : "AI डॉक्टर",
      icon: Camera,
      isCenter: true,
    },
    { id: "machinery", label: languageCode === "en" ? "Machines" : "मशीनरी", icon: Tractor },
    { id: "profile", label: languageCode === "en" ? "Profile" : "प्रोफ़ाइल", icon: UserIcon },
  ];

  const categories: Array<{
    id: CategoryId | "ALL";
    label: string;
    icon: typeof LayoutGrid;
    tint: string;
  }> = [
    { id: "ALL", label: t.allCategories, icon: LayoutGrid, tint: "bg-[#E8F5E9] text-[#1B5E20]" },
    { id: "CROPS", label: t.categories.CROPS, icon: Wheat, tint: "bg-[#FFF8E1] text-[#8D6E00]" },
    { id: "LIVESTOCK", label: t.categories.LIVESTOCK, icon: Beef, tint: "bg-[#EFEBE9] text-[#5D4037]" },
    { id: "MACHINERY", label: t.categories.MACHINERY, icon: Tractor, tint: "bg-[#FFF3E0] text-[#E65100]" },
    { id: "LAND", label: t.categories.LAND, icon: LandPlot, tint: "bg-[#E0F2F1] text-[#00695C]" },
    { id: "SEEDS", label: t.categories.SEEDS, icon: Sprout, tint: "bg-[#F1F8E9] text-[#33691E]" },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F2] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#E5E2D7] z-30">
        <div className="px-5 py-4 border-b border-[#F0EDE4] flex items-center gap-3">
          <img
            src="/src/assets/images/kisan_brand_logo_1797660063704.jpg"
            alt="Smart Kisan Bazaar"
            className="w-10 h-10 rounded-xl object-cover bg-white border border-[#E5E2D7] shrink-0"
          />
          <div className="min-w-0">
            <div className="text-base font-bold text-[#1B5E20] truncate">{t.appName}</div>
            <div className="text-[11px] text-[#566052] truncate">गाँव का अपना बाज़ार</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? item.isCenter
                      ? "bg-[#FFE4CC] text-[#E65100]"
                      : "bg-[#D7F0D9] text-[#1B5E20]"
                    : "text-[#566052] hover:bg-[#F0EDE4] hover:text-[#1B2118]"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#F0EDE4] space-y-2">
          <button
            type="button"
            onClick={() => openAiChatWith()}
            className="w-full min-h-[44px] rounded-[14px] bg-[#004D40] hover:bg-[#00382E] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{languageCode === "en" ? "Talk to AI" : "AI से बात करें"}</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenSell()}
            className="w-full min-h-[48px] rounded-[14px] bg-[#E65100] hover:bg-[#CC4700] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-5 h-5" />
            <span>{t.sellBtn.replace(/^\+\s*/, "")}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 pb-24 md:pb-10 flex flex-col min-w-0">
        {/* Compact Header: 1 clean row on desktop, tight 2-row stack on mobile */}
        <header className="sticky top-0 z-20 bg-[#1B5E20] text-white px-3 sm:px-5 py-2 shadow-sm">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center gap-2 md:gap-3">
            {/* Location selector */}
            <div className="flex items-center justify-between gap-2 md:shrink-0 md:max-w-[230px]">
              <button
                type="button"
                onClick={() => setShowLocationModal(true)}
                className="flex items-center gap-1.5 text-left min-w-0 flex-1 rounded-xl hover:bg-white/10 px-1.5 py-1 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-[#FFD54F] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold leading-tight truncate flex items-center gap-0.5">
                    <span className="truncate">
                      {activeLocation.village ||
                        (languageCode === "en" ? "Select village" : "गाँव चुनें")}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-white/90" />
                  </div>
                  <div className="text-[11px] text-white/80 truncate leading-tight">
                    {[activeLocation.block, activeLocation.district].filter(Boolean).join(", ") ||
                      activeLocation.state}
                  </div>
                </div>
              </button>

              {/* Mobile Map toggle */}
              {activeTab === "home" && (
                <button
                  type="button"
                  onClick={() =>
                    setHomeViewMode((prev) => (prev === "grid" ? "map" : "grid"))
                  }
                  className="md:hidden min-h-[38px] px-2.5 rounded-xl bg-[#FF8F00] hover:bg-[#F57C00] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {homeViewMode === "map" ? (
                    <>
                      <List className="w-4 h-4 shrink-0" />
                      <span>{languageCode === "en" ? "List" : "लिस्ट"}</span>
                    </>
                  ) : (
                    <>
                      <MapIcon className="w-4 h-4 shrink-0" />
                      <span className="hidden min-[400px]:inline">{t.viewOnMapBtn}</span>
                      <span className="min-[400px]:hidden">
                        {languageCode === "en" ? "Map" : "मैप"}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Search Bar + Mic + AI button */}
            {activeTab === "home" ? (
              <div className="flex-1 flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div className="flex-1 flex items-center gap-1.5 sm:gap-2 rounded-xl bg-white px-2.5 sm:px-3 min-h-[42px] md:min-h-[44px] shadow-xs min-w-0">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#566052] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (!e.target.value) clearAiAnswer();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void runInlineAiSearch();
                      }
                    }}
                    placeholder={t.searchPlaceholder}
                    className="flex-1 bg-transparent text-xs sm:text-sm text-[#1B2118] placeholder:text-[#566052]/80 outline-none min-w-0"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        clearAiAnswer();
                      }}
                      className="p-1 text-[#566052] hover:text-[#1B2118] cursor-pointer shrink-0"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleVoiceSearch}
                    aria-label="Voice search"
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      listeningVoice
                        ? "bg-red-100 text-red-600"
                        : "text-[#E65100] hover:bg-[#FFE4CC]"
                    }`}
                  >
                    {listeningVoice ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void runInlineAiSearch(
                      searchQuery.trim() ||
                        (languageCode === "en"
                          ? "Which used tractor is closest to my village?"
                          : "AI देखो पुराना ट्रैक्टर मेरे लोकेशन से सबसे नज़दीक कौन सा है?")
                    )
                  }
                  className="min-h-[42px] md:min-h-[44px] px-2.5 sm:px-3.5 rounded-xl bg-[#004D40] hover:bg-[#00382E] text-white text-xs sm:text-sm font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{t.askAiBtn}</span>
                </button>
              </div>
            ) : (
              <div className="hidden md:flex flex-1 items-center text-sm font-semibold text-white/90 pl-2">
                {activeTab === "seeds"
                  ? languageCode === "en"
                    ? "Certified Seeds & Fertilizers"
                    : "प्रमाणित बीज-खाद और दवाइयाँ"
                  : activeTab === "machinery"
                  ? languageCode === "en"
                    ? "Farm Machinery (Buy & Rent)"
                    : "खेती की मशीनरी (खरीदें / किराया)"
                  : activeTab === "doctor"
                  ? t.doctorTitle
                  : t.profileTitle}
              </div>
            )}

            {/* Desktop Right Actions */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              {activeTab === "home" && (
                <button
                  type="button"
                  onClick={() =>
                    setHomeViewMode((prev) => (prev === "grid" ? "map" : "grid"))
                  }
                  className="min-h-[42px] px-3 rounded-xl bg-[#FF8F00] hover:bg-[#F57C00] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  {homeViewMode === "map" ? (
                    <>
                      <List className="w-4 h-4 shrink-0" />
                      <span>{t.viewListBtn}</span>
                    </>
                  ) : (
                    <>
                      <MapIcon className="w-4 h-4 shrink-0" />
                      <span>{t.viewOnMapBtn}</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => (authUser ? setActiveTab("profile") : setStage("login"))}
                className="min-h-[42px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center whitespace-nowrap cursor-pointer max-w-[160px]"
              >
                <span className="truncate">
                  {authUser ? profile?.farmerName || t.navProfile : t.loginTitle}
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl w-full mx-auto px-3 sm:px-6 pt-3 sm:pt-5 space-y-3.5">
          {/* TAB 1: HOME BAZAAR */}
          {activeTab === "home" && (
            <>
              {/* Live Mandi Bhav (Government Agmarknet API filtered by selected State & District) */}
              <MandiBhavBar
                languageCode={languageCode}
                selectedState={activeLocation.state}
                selectedDistrict={activeLocation.district}
                onChangeLocation={() => setShowLocationModal(true)}
              />

              {/* Typo correction hint banner */}
              {smartSearch.correctedTerm && (
                <div className="rounded-xl bg-[#FFE4CC] text-[#4A1900] px-3.5 py-2 text-xs sm:text-sm font-semibold">
                  {languageCode === "en"
                    ? `Showing results for "${smartSearch.correctedTerm}"`
                    : `सही सुझाव: "${smartSearch.correctedTerm}" के परिणाम दिखा रहे हैं`}
                </div>
              )}

              {/* Inline AI Answer Card with TTS */}
              {(aiAnswerLoading || aiAnswerText || aiAnswerError) && (
                <div className="rounded-2xl bg-[#E8F5E9] border border-[#A5D6A7] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#1B5E20] font-bold text-sm sm:text-base">
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {languageCode === "en" ? "Smart AI Answer" : "स्मार्ट AI सहायक जवाब"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={clearAiAnswer}
                      className="w-8 h-8 flex items-center justify-center text-[#1B5E20] hover:bg-black/5 rounded-full cursor-pointer"
                      aria-label="Close AI answer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {aiAnswerLoading && (
                    <div className="flex items-center gap-2.5 text-sm text-[#1B2118] py-1">
                      <Loader2 className="w-5 h-5 animate-spin text-[#1B5E20]" />
                      <span>
                        {languageCode === "en"
                          ? "Finding the best listings near your village..."
                          : "आपके गाँव के पास सबसे सही सामान खोज रहे हैं..."}
                      </span>
                    </div>
                  )}

                  {aiAnswerText && (
                    <>
                      <p className="text-sm sm:text-[15px] text-[#1B2118] leading-relaxed whitespace-pre-line">
                        {aiAnswerText}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakTts(aiAnswerText, languageCode)}
                          className="min-h-[42px] px-4 rounded-xl border border-[#1B5E20] bg-white hover:bg-[#D7F0D9] text-[#1B5E20] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>{languageCode === "en" ? "Listen" : "आवाज़ में सुनें"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openAiChatWith({
                              userMsg: searchQuery.trim() || undefined,
                              assistantMsg: aiAnswerText,
                            })
                          }
                          className="min-h-[42px] px-4 rounded-xl bg-[#004D40] hover:bg-[#00382E] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>
                            {languageCode === "en" ? "Keep Talking" : "AI से आगे बात करें"}
                          </span>
                        </button>
                      </div>
                    </>
                  )}

                  {aiAnswerError && (
                    <p className="text-sm text-[#C62828] font-medium">{aiAnswerError}</p>
                  )}
                </div>
              )}

              {/* OLX-style Icon Category Strip + Mode / Location Scope / Sort Bar */}
              <div className="space-y-3">
                <div className="grid grid-flow-col auto-cols-[minmax(76px,1fr)] sm:grid-cols-6 sm:auto-cols-auto gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {categories.map((cat) => {
                    const Icon = cat.icon;
                    const active = categoryFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryFilter(cat.id)}
                        className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? "bg-white border-[#1B5E20] ring-1 ring-[#1B5E20]/25 shadow-xs"
                            : "bg-white border-[#E5E2D7] hover:border-[#1B5E20]/40"
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            active ? "bg-[#1B5E20] text-white" : cat.tint
                          }`}
                        >
                          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                        </span>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap truncate max-w-full ${
                            active ? "text-[#1B5E20]" : "text-[#1B2118]"
                          }`}
                        >
                          {cat.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1 p-1 bg-[#F0EDE4] rounded-xl">
                      {(["ALL", "SELL", "RENT"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setModeFilter(m)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                            modeFilter === m
                              ? "bg-white text-[#1B5E20] shadow-xs"
                              : "text-[#566052] hover:text-[#1B2118]"
                          }`}
                        >
                          {m === "ALL" ? t.allModes : m === "SELL" ? t.buyMode : t.rentMode}
                        </button>
                      ))}
                    </div>

                    {homeViewMode === "grid" && (
                      <div className="inline-flex items-center gap-1 p-1 bg-[#F0EDE4] rounded-xl max-w-full overflow-x-auto no-scrollbar">
                        {activeLocation.district && (
                          <button
                            type="button"
                            onClick={() => setLocationScope("district")}
                            className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              locationScope === "district"
                                ? "bg-[#1B5E20] text-white shadow-xs"
                                : "text-[#566052] hover:text-[#1B2118]"
                            }`}
                          >
                            {languageCode === "en"
                              ? `Only ${activeLocation.district}`
                              : `सिर्फ़ ${activeLocation.district}`}
                          </button>
                        )}
                        {activeLocation.state && (
                          <button
                            type="button"
                            onClick={() => setLocationScope("state")}
                            className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              locationScope === "state"
                                ? "bg-[#1B5E20] text-white shadow-xs"
                                : "text-[#566052] hover:text-[#1B2118]"
                            }`}
                          >
                            {activeLocation.state}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setLocationScope("all")}
                          className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                            locationScope === "all"
                              ? "bg-[#1B5E20] text-white shadow-xs"
                              : "text-[#566052] hover:text-[#1B2118]"
                          }`}
                        >
                          {languageCode === "en" ? "All India" : "पूरा भारत"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <span className="text-xs font-medium text-[#566052] tabular-nums whitespace-nowrap">
                      {filteredHomeListings.length}{" "}
                      {languageCode === "en" ? "ads" : "विज्ञापन"}
                    </span>
                    {homeViewMode === "grid" && (
                      <select
                        value={sortBy}
                        onChange={(e) =>
                          setSortBy(
                            e.target.value as "nearest" | "newest" | "price_asc" | "price_desc"
                          )
                        }
                        aria-label={languageCode === "en" ? "Sort listings" : "क्रम चुनें"}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[#D5D1C5] bg-white text-xs font-semibold text-[#1B2118] outline-none focus:border-[#1B5E20] cursor-pointer"
                      >
                        <option value="nearest">
                          {languageCode === "en" ? "Nearest first" : "नज़दीकी पहले"}
                        </option>
                        <option value="newest">
                          {languageCode === "en" ? "Newest first" : "नए विज्ञापन"}
                        </option>
                        <option value="price_asc">
                          {languageCode === "en" ? "Price: Low to High" : "कम कीमत पहले"}
                        </option>
                        <option value="price_desc">
                          {languageCode === "en" ? "Price: High to Low" : "ज़्यादा कीमत पहले"}
                        </option>
                      </select>
                    )}
                  </div>
                </div>
              </div>

              {/* Listings Grid or Map */}
              {loadingMarketplace ? (
                <div className="bg-white rounded-2xl border border-[#E5E2D7] p-10 text-center space-y-2">
                  <Loader2 className="w-7 h-7 animate-spin text-[#1B5E20] mx-auto" />
                  <p className="text-sm text-[#566052]">{t.loadingListings}</p>
                </div>
              ) : homeViewMode === "map" ? (
                <MapView
                  listings={homeBaseListings}
                  languageCode={languageCode}
                  userLat={activeLocation.latitude}
                  userLng={activeLocation.longitude}
                  selectedState={activeLocation.state}
                  selectedDistrict={activeLocation.district}
                  selectedVillage={activeLocation.village}
                  locationScope={locationScope}
                  onChangeLocationScope={setLocationScope}
                  onChangeLocation={() => setShowLocationModal(true)}
                  onPostListing={() => handleOpenSell()}
                  onSelectListing={setSelectedListing}
                />
              ) : filteredHomeListings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E5E2D7] p-10 text-center space-y-3">
                  <LayoutGrid className="w-8 h-8 text-[#566052] mx-auto" />
                  <p className="text-sm font-semibold text-[#1B2118]">
                    {locationScope === "district" && activeLocation.district
                      ? languageCode === "en"
                        ? `No listings in ${activeLocation.district}, ${activeLocation.state} yet`
                        : `${activeLocation.district}, ${activeLocation.state} में अभी कोई विज्ञापन नहीं है`
                      : locationScope === "state" && activeLocation.state
                      ? languageCode === "en"
                        ? `No listings in ${activeLocation.state} yet`
                        : `${activeLocation.state} में अभी कोई विज्ञापन नहीं है`
                      : languageCode === "en"
                      ? "No listings found for this filter"
                      : "इस खोज के लिए अभी कोई विज्ञापन नहीं मिला"}
                  </p>
                  <p className="text-xs text-[#566052]">
                    {locationScope !== "all"
                      ? languageCode === "en"
                        ? "Only items from your selected location are shown. Post the first ad or broaden the location."
                        : "यहाँ सिर्फ़ आपकी चुनी हुई लोकेशन के सामान दिख रहे हैं। पहला विज्ञापन डालें या पूरा राज्य/भारत देखें।"
                      : languageCode === "en"
                      ? "Try asking AI above or reset filters to see all items."
                      : "ऊपर 'AI से पूछें' दबाएं या सभी विज्ञापन देखने के लिए फ़िल्टर हटाएं।"}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenSell()}
                      className="min-h-[40px] px-4 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {languageCode === "en"
                          ? `Sell in ${activeLocation.district || "your area"}`
                          : `${activeLocation.district || "यहाँ"} में बेचें`}
                      </span>
                    </button>
                    {locationScope !== "all" && (
                      <button
                        type="button"
                        onClick={() => setLocationScope("all")}
                        className="min-h-[40px] px-4 rounded-xl border border-[#1B5E20] text-[#1B5E20] hover:bg-[#D7F0D9]/40 text-xs font-semibold cursor-pointer"
                      >
                        {languageCode === "en" ? "Show All India" : "पूरा भारत देखें"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setCategoryFilter("ALL");
                        setModeFilter("ALL");
                        clearAiAnswer();
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[#F0EDE4] hover:bg-[#E5E2D7] text-[#1B2118] text-xs font-semibold cursor-pointer"
                    >
                      {languageCode === "en" ? "Reset Filters" : "फ़िल्टर हटाएं"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                  {filteredHomeListings.map((item) => (
                    <ListingCard
                      key={item.listingId}
                      listing={item}
                      languageCode={languageCode}
                      distanceKm={calculateDistanceKm(
                        activeLocation.latitude,
                        activeLocation.longitude,
                        item.latitude,
                        item.longitude
                      )}
                      isSaved={savedIds.has(item.listingId)}
                      onToggleSave={handleToggleSave}
                      onOpenDetail={setSelectedListing}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {/* TAB 2: SEEDS & FERTILIZERS (Android Exact Certified Catalog) */}
          {activeTab === "seeds" && (
            <SeedsFertilizersView
              languageCode={languageCode}
              userLat={activeLocation.latitude}
              userLng={activeLocation.longitude}
              userSeedListings={seedsListings}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onOpenDetail={setSelectedListing}
              onPostSeedAd={() => handleOpenSell("SEEDS", "SELL")}
            />
          )}

          {/* TAB 3: AI CROP & LIVESTOCK DOCTOR */}
          {activeTab === "doctor" && (
            <AiDoctorView
              languageCode={languageCode}
              userId={authUser?.uid ?? null}
              doctorLogs={doctorLogs}
              onLogSaved={async () => {
                if (authUser) {
                  const logs = await fetchDoctorLogs(authUser.uid);
                  setDoctorLogs(logs);
                }
              }}
              onRequireLogin={() => setStage("login")}
              onAskFollowUp={(question, answer, contextNote) =>
                openAiChatWith({ userMsg: question, assistantMsg: answer, contextNote })
              }
            />
          )}

          {/* TAB 4: MACHINERY BUY / RENT (Android Exact Saffron Banner) */}
          {activeTab === "machinery" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#E65100] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
                    {languageCode === "en"
                      ? "Farm Machinery (Buy & Rent)"
                      : "खेती की मशीनरी (खरीदें या किराए पर लें)"}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/90 mt-0.5">
                    {languageCode === "en"
                      ? "Tractors, harvesters, threshers, rotavators — hourly & per-acre rental"
                      : "ट्रैक्टर, हार्वेस्टर, थ्रेशर, रोटावेटर — घंटे और एकड़ के हिसाब से किराए पर"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenSell("MACHINERY", "RENT")}
                  className="min-h-[42px] px-4 rounded-xl bg-white text-[#E65100] hover:bg-[#FFF3E0] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {languageCode === "en" ? "+ Add Tractor / Machine" : "+ ट्रैक्टर / मशीन जोड़ें"}
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {(["ALL", "SELL", "RENT"] as const).map((m) => {
                  const active = machineryModeFilter === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMachineryModeFilter(m)}
                      className={`min-h-[38px] px-4 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? "bg-[#FFE4CC] text-[#4A1900] border-[#E65100]"
                          : "bg-white text-[#1B2118] border-[#D5D1C5]"
                      }`}
                    >
                      {m === "ALL"
                        ? languageCode === "en"
                          ? "All"
                          : "सभी"
                        : m === "SELL"
                        ? languageCode === "en"
                          ? "Buy"
                          : "खरीदें"
                        : languageCode === "en"
                        ? "Rent (Hr/Acre)"
                        : "किराए पर (घंटा/एकड़)"}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                {machineryListings.map((item) => (
                  <ListingCard
                    key={item.listingId}
                    listing={item}
                    languageCode={languageCode}
                    distanceKm={calculateDistanceKm(
                      activeLocation.latitude,
                      activeLocation.longitude,
                      item.latitude,
                      item.longitude
                    )}
                    isSaved={savedIds.has(item.listingId)}
                    onToggleSave={handleToggleSave}
                    onOpenDetail={setSelectedListing}
                  />
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: PROFILE */}
          {activeTab === "profile" && (
            <ProfileView
              languageCode={languageCode}
              userId={authUser?.uid ?? null}
              profile={profile}
              myListings={myListings}
              savedListings={savedListingsResolved}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onOpenDetail={setSelectedListing}
              onEditLocation={() => setShowLocationModal(true)}
              onChangeLanguage={() => setStage("language")}
              onPostListing={() => handleOpenSell()}
              onRefreshData={async () => {
                await loadMarketplace();
                if (authUser) await loadUserScopedData(authUser.uid);
              }}
              onLogout={async () => {
                await signOut(auth);
                localStorage.removeItem(GUEST_BROWSE_KEY);
                setStage("login");
              }}
              onRequireLogin={() => setStage("login")}
            />
          )}
        </main>
      </div>

      {/* Android-Exact Bottom Navigation Bar with Center Big Camera AI Doctor Button */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E5E2D7] shadow-[0_-2px_12px_rgba(27,33,24,0.08)] pb-safe">
        <div className="grid grid-cols-5 items-center h-[66px] px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            if (item.isCenter) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="flex flex-col items-center justify-center cursor-pointer -mt-4"
                >
                  <span
                    className={`w-12 h-12 rounded-full flex items-center justify-center text-white shadow-md transition-colors ${
                      active ? "bg-[#E65100]" : "bg-[#1B5E20]"
                    }`}
                  >
                    <Icon className="w-6 h-6" />
                  </span>
                  <span
                    className={`text-[10px] font-bold mt-0.5 truncate ${
                      active ? "text-[#E65100]" : "text-[#1B5E20]"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] text-[10px] transition-colors cursor-pointer ${
                  active ? "text-[#1B5E20] font-bold" : "text-[#566052] font-medium"
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? "stroke-[2.5]" : ""}`} />
                <span className="mt-0.5 truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Floating Voice AI Chat Widget (bottom-left, opposite + बेचें) */}
      <button
        type="button"
        onClick={() => openAiChatWith()}
        aria-label={languageCode === "en" ? "Talk to Kisan AI" : "AI से बात करें"}
        className="md:hidden fixed left-4 bottom-20 z-30 min-h-[48px] px-3.5 rounded-full bg-[#004D40] hover:bg-[#00382E] text-white font-bold text-xs shadow-lg flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
      >
        <Mic className="w-4 h-4 text-[#FFD54F]" />
        <span>{languageCode === "en" ? "Talk AI" : "AI बात"}</span>
      </button>

      {/* Desktop Floating AI Chat Widget */}
      <button
        type="button"
        onClick={() => openAiChatWith()}
        aria-label={languageCode === "en" ? "Talk to Kisan AI" : "AI से बात करें"}
        className="hidden md:flex fixed right-6 bottom-6 z-30 min-h-[50px] px-4 rounded-full bg-[#004D40] hover:bg-[#00382E] text-white font-bold text-sm shadow-lg items-center gap-2 cursor-pointer transition-transform active:scale-95"
      >
        <MessageCircle className="w-5 h-5 text-[#FFD54F]" />
        <span>{languageCode === "en" ? "Talk to AI" : "किसान मित्र AI"}</span>
      </button>

      {/* Mobile Floating "+ बेचें" CTA (hidden on AI Doctor tab, matching MainActivity.kt) */}
      {activeTab !== "doctor" && (
        <button
          type="button"
          onClick={() => handleOpenSell()}
          className="md:hidden fixed right-4 bottom-20 z-30 min-h-[48px] px-4 rounded-[18px] bg-[#E65100] hover:bg-[#CC4700] text-white font-bold text-sm shadow-lg flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>{t.sellBtn.replace(/^\+\s*/, "")}</span>
        </button>
      )}

      {/* Floating Toast Snackbar (never pushes layout down) */}
      {toastMsg && (
        <div
          role="status"
          className="fixed left-3 right-3 md:left-auto md:right-6 md:max-w-md bottom-[132px] md:bottom-6 z-40 rounded-2xl bg-[#1B5E20] text-white shadow-xl px-4 py-3 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3"
        >
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg("")}
            aria-label="Dismiss notification"
            className="p-1 rounded-full hover:bg-white/15 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modals */}
      {showLocationModal && (
        <LocationSetupModal
          languageCode={languageCode}
          initialProfile={profile || guestLocation}
          canDismiss={Boolean(profile?.village || !authUser)}
          onClose={() => setShowLocationModal(false)}
          onSave={handleSaveLocation}
        />
      )}

      {selectedListing && (
        <ListingDetailModal
          listing={selectedListing}
          languageCode={languageCode}
          distanceKm={calculateDistanceKm(
            activeLocation.latitude,
            activeLocation.longitude,
            selectedListing.latitude,
            selectedListing.longitude
          )}
          isSaved={savedIds.has(selectedListing.listingId)}
          onToggleSave={handleToggleSave}
          onShareToast={(msg) => setToastMsg(msg)}
          onClose={() => setSelectedListing(null)}
        />
      )}

      {showCreateModal && authUser && profile && (
        <CreateListingModal
          languageCode={languageCode}
          userId={authUser.uid}
          profile={profile}
          defaultCategory={createDefaults.cat}
          defaultMode={createDefaults.mode}
          onClose={() => setShowCreateModal(false)}
          onPublished={async (status: ModerationStatus) => {
            setShowCreateModal(false);
            setToastMsg(status === "APPROVED" ? t.aiApprovedMsg : t.aiPendingMsg);
            await Promise.all([loadMarketplace(), loadUserScopedData(authUser.uid)]);
          }}
        />
      )}
      <KisanAiChat
        isOpen={showAiChat}
        onClose={() => setShowAiChat(false)}
        languageCode={languageCode}
        locationLabel={[activeLocation.village, activeLocation.block, activeLocation.district, activeLocation.state]
          .filter(Boolean)
          .join(", ")}
        activeDistrict={activeLocation.district}
        activeState={activeLocation.state}
        userLat={activeLocation.latitude}
        userLng={activeLocation.longitude}
        approvedListings={approvedListings}
        initialUserMessage={aiChatSeed.userMsg}
        initialAssistantMessage={aiChatSeed.assistantMsg}
        contextNote={aiChatSeed.contextNote}
        onOpenListing={(listing) => {
          setShowAiChat(false);
          setSelectedListing(listing);
        }}
        onChangeLocation={() => {
          setShowAiChat(false);
          setShowLocationModal(true);
        }}
        onPostListing={() => handleOpenSell()}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KisanBazaarApp />
    </ErrorBoundary>
  );
}

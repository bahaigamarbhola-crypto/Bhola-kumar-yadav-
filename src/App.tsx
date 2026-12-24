import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signOut, type User as FirebaseUser } from "firebase/auth";
import {
  Beef,
  Bell,
  Camera,
  ChevronDown,
  History,
  LandPlot,
  LayoutGrid,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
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
import { ChatsView } from "./components/ChatsView";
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
import { NotificationsModal } from "./components/NotificationsModal";
import { ProfileView } from "./components/ProfileView";
import { SeedsFertilizersView } from "./components/SeedsFertilizersView";
import { locationNamesMatch } from "./data/indiaLocations";
import { DEFAULT_VILLAGE_LOCATION } from "./data/sampleData";
import { TRANSLATIONS } from "./i18n/translations";
import { auth } from "./lib/firebase";
import { ensureChatAndSendMessage, ensureListingChat, subscribeToMyChats } from "./lib/chatService";
import {
  getReadNotificationIds,
  isAdminUser,
  saveReadNotificationIds,
  subscribeToNotifications,
} from "./lib/notificationsService";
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
  AdminNotification,
  CategoryId,
  ChatThread,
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
const RECENT_IDS_KEY = "kisan_bazaar_recent_ids";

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
  const [priceRange, setPriceRange] = useState<"ALL" | "UNDER_5K" | "5K_50K" | "OVER_50K">("ALL");
  const [machineryModeFilter, setMachineryModeFilter] = useState<ModeId | "ALL">("ALL");

  // Inline AI search answer state (cleared on direct search)
  const [aiAnswerLoading, setAiAnswerLoading] = useState(false);
  const [aiAnswerText, setAiAnswerText] = useState("");
  const [aiAnswerError, setAiAnswerError] = useState("");
  const [aiPriorityIds, setAiPriorityIds] = useState<string[]>([]);

  // Data (Live Firestore user listings only — zero demo ads)
  const [approvedListings, setApprovedListings] = useState<Listing[]>([]);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map(String).slice(0, 6);
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [doctorLogs, setDoctorLogs] = useState<DoctorLog[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() => getReadNotificationIds(null));
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [loadingMarketplace, setLoadingMarketplace] = useState(true);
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

  // Live buyer <-> seller chats subscription (only while authenticated)
  useEffect(() => {
    if (!authUser?.uid) {
      setChats([]);
      setActiveChatId(null);
      return;
    }
    const unsub = subscribeToMyChats(authUser.uid, (nextChats) => {
      setChats(nextChats);
    });
    return () => {
      unsub();
    };
  }, [authUser?.uid]);

  // Live admin broadcast notifications subscription
  useEffect(() => {
    const unsub = subscribeToNotifications((items) => {
      setNotifications(items);
    });
    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    setReadNotifIds(getReadNotificationIds(authUser?.uid ?? null));
  }, [authUser?.uid]);

  const isAdmin = useMemo(
    () => isAdminUser(authUser?.email, authUser?.emailVerified),
    [authUser?.email, authUser?.emailVerified]
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !readNotifIds.has(n.notificationId)).length,
    [notifications, readNotifIds]
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    const next = new Set(readNotifIds);
    notifications.forEach((n) => next.add(n.notificationId));
    setReadNotifIds(next);
    saveReadNotificationIds(next, authUser?.uid ?? null);
  }, [notifications, readNotifIds, authUser?.uid]);

  const totalUnreadChats = useMemo(() => {
    if (!authUser?.uid) return 0;
    return chats.reduce(
      (sum, c) =>
        sum + (authUser.uid === c.buyerId ? c.buyerUnreadCount : c.sellerUnreadCount),
      0
    );
  }, [chats, authUser?.uid]);

  const openListingDetail = useCallback((listing: Listing) => {
    setSelectedListing(listing);
    setRecentIds((prev) => {
      const next = [listing.listingId, ...prev.filter((id) => id !== listing.listingId)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_IDS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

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
      setApprovedListings([]);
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
        await user.getIdToken().catch(() => null);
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

  // Step-by-step Back Button History System (Android hardware back, iOS swipe, browser back)
  const isPoppingRef = useRef(false);
  const historyInitializedRef = useRef(false);
  const lastNavKeyRef = useRef("");
  const lastModalKeyRef = useRef("");
  const modalStateRef = useRef({
    showAiChat: false,
    showNotificationsModal: false,
    showCreateModal: false,
    showLocationModal: false,
    hasSelectedListing: false,
    canDismissLocation: true,
  });

  useEffect(() => {
    modalStateRef.current = {
      showAiChat,
      showNotificationsModal,
      showCreateModal,
      showLocationModal,
      hasSelectedListing: Boolean(selectedListing),
      canDismissLocation: Boolean(profile?.village || !authUser),
    };
  }, [
    showAiChat,
    showNotificationsModal,
    showCreateModal,
    showLocationModal,
    selectedListing,
    profile?.village,
    authUser,
  ]);

  // Anchor initial history entry when entering the app
  useEffect(() => {
    if (stage !== "app") return;
    const navKey = `${activeTab}|${activeChatId ?? ""}|${homeViewMode}`;
    if (!historyInitializedRef.current) {
      historyInitializedRef.current = true;
      lastNavKeyRef.current = navKey;
      try {
        window.history.replaceState(
          { kisanNav: true, tab: activeTab, activeChatId, homeViewMode },
          ""
        );
      } catch {
        // ignore history errors in restricted frames
      }
      return;
    }

    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      lastNavKeyRef.current = navKey;
      return;
    }

    if (navKey !== lastNavKeyRef.current) {
      lastNavKeyRef.current = navKey;
      try {
        window.history.pushState(
          { kisanNav: true, tab: activeTab, activeChatId, homeViewMode },
          ""
        );
      } catch {
        // ignore history errors
      }
    }
  }, [stage, activeTab, activeChatId, homeViewMode]);

  // Push history entry when opening any modal so Back closes the modal first
  useEffect(() => {
    if (stage !== "app" || !historyInitializedRef.current) return;
    const modalKey = showAiChat
      ? "aiChat"
      : showNotificationsModal
      ? "notifications"
      : showCreateModal
      ? "create"
      : showLocationModal
      ? "location"
      : selectedListing
      ? `listing:${selectedListing.listingId}`
      : "";

    if (modalKey && modalKey !== lastModalKeyRef.current) {
      lastModalKeyRef.current = modalKey;
      try {
        window.history.pushState(
          { kisanNav: true, tab: activeTab, activeChatId, homeViewMode, modal: modalKey },
          ""
        );
      } catch {
        // ignore history errors
      }
    } else if (!modalKey) {
      lastModalKeyRef.current = "";
    }
  }, [
    stage,
    showAiChat,
    showNotificationsModal,
    showCreateModal,
    showLocationModal,
    selectedListing,
    activeTab,
    activeChatId,
    homeViewMode,
  ]);

  // Listen to browser / phone Back button and step back exactly 1 screen/modal
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const modals = modalStateRef.current;
      // 1. If a modal is open, Back closes just the topmost modal
      if (modals.showAiChat) {
        lastModalKeyRef.current = "";
        setShowAiChat(false);
        return;
      }
      if (modals.showNotificationsModal) {
        lastModalKeyRef.current = "";
        setShowNotificationsModal(false);
        return;
      }
      if (modals.showCreateModal) {
        lastModalKeyRef.current = "";
        setShowCreateModal(false);
        return;
      }
      if (modals.showLocationModal && modals.canDismissLocation) {
        lastModalKeyRef.current = "";
        setShowLocationModal(false);
        return;
      }
      if (modals.hasSelectedListing) {
        lastModalKeyRef.current = "";
        setSelectedListing(null);
        return;
      }

      // 2. Otherwise step back to previous tab / chat / map view
      const state = e.state as {
        kisanNav?: boolean;
        tab?: NavTab;
        activeChatId?: string | null;
        homeViewMode?: "grid" | "map";
      } | null;

      if (state && state.kisanNav && state.tab) {
        isPoppingRef.current = true;
        setActiveTab(state.tab);
        setActiveChatId(state.activeChatId ?? null);
        if (state.homeViewMode === "grid" || state.homeViewMode === "map") {
          setHomeViewMode(state.homeViewMode);
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showNotificationsModal) setShowNotificationsModal(false);
      else if (showCreateModal) setShowCreateModal(false);
      else if (showLocationModal && (profile?.village || !authUser)) setShowLocationModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showNotificationsModal, showCreateModal, showLocationModal, profile?.village, authUser]);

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
        if (priceRange === "UNDER_5K" && item.priceRupees > 5000) return false;
        if (priceRange === "5K_50K" && (item.priceRupees < 5000 || item.priceRupees > 50000)) return false;
        if (priceRange === "OVER_50K" && item.priceRupees <= 50000) return false;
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
    priceRange,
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

  const recentlyViewedResolved = useMemo(() => {
    const map = new Map<string, Listing>();
    approvedListings.forEach((l) => map.set(l.listingId, l));
    return recentIds
      .map((id) => map.get(id))
      .filter((x): x is Listing => Boolean(x))
      .slice(0, 4);
  }, [approvedListings, recentIds]);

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

  const handleDirectSearch = () => {
    clearAiAnswer();
    const target = document.getElementById("marketplace-results");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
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

  const handleStartChatFromListing = async (
    listing: Listing,
    initialMessage?: string,
    offerPrice = 0
  ) => {
    if (!authUser) {
      setSelectedListing(null);
      setToastMsg(
        languageCode === "en"
          ? "Please sign in to chat with the seller."
          : "विक्रेता से चैट करने के लिए कृपया लॉगिन करें।"
      );
      setStage("login");
      return;
    }

    // If viewing own ad, jump straight to full-page farmer chats view
    if (listing.userId === authUser.uid) {
      setSelectedListing(null);
      setActiveChatId(null);
      setActiveTab("chats");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setStartingChat(true);
    try {
      const buyerLabel = profile?.farmerName || authUser.displayName || "किसान भाई";
      const chatId =
        initialMessage && initialMessage.trim()
          ? await ensureChatAndSendMessage(
              listing,
              authUser.uid,
              buyerLabel,
              initialMessage.trim(),
              offerPrice
            )
          : await ensureListingChat(listing, authUser.uid, buyerLabel);
      setSelectedListing(null);
      setActiveChatId(chatId);
      setActiveTab("chats");
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (initialMessage && initialMessage.trim()) {
        setToastMsg(
          languageCode === "en"
            ? "Your offer was sent to Chat!"
            : "आपका मोल-भाव संदेश सीधे चैट में भेज दिया गया!"
        );
      }
    } catch (err) {
      setToastMsg(
        err instanceof Error
          ? err.message
          : languageCode === "en"
          ? "Could not start chat right now."
          : "अभी चैट शुरू नहीं हो सकी, कृपया दोबारा प्रयास करें।"
      );
    } finally {
      setStartingChat(false);
    }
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

  const isEn = languageCode === "en";

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#161C15] flex flex-col">
      {/* Desktop Top Navigation — Clean 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E0E0D8]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 hidden md:flex items-center justify-between gap-8">
          {/* Zone 1: Clean single-line wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="text-lg font-bold tracking-tight text-[#14532D] whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5"
          >
            <img
              src="/src/assets/images/kisan_brand_logo_1797660063704.jpg"
              alt=""
              className="w-8 h-8 rounded-lg object-cover border border-[#E0E0D8] shrink-0"
            />
            <span>Smart Kisan Bazaar</span>
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav className="flex items-center gap-7 text-sm font-semibold">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5 ${
                    active ? "text-[#14532D]" : "text-[#535D50] hover:text-[#161C15]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === "profile" && totalUnreadChats > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#E65100] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {totalUnreadChats}
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#14532D]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Notification Bell + primary Sell action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowNotificationsModal(true)}
              aria-label={languageCode === "en" ? "Notifications" : "नोटिफिकेशन"}
              className="relative w-10 h-10 rounded-xl border border-[#E0E0D8] bg-[#F7F7F5] hover:bg-[#ECFDF3] hover:border-[#14532D]/40 text-[#14532D] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E65100] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleOpenSell()}
              className="min-h-[42px] px-5 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t.sellBtn.replace(/^\+\s*/, "")}</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Top Bar (<= 15% sticky viewport cap) */}
        <div className="md:hidden bg-[#14532D] text-white px-3 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowLocationModal(true)}
            className="flex items-center gap-1.5 text-left min-w-0 flex-1 rounded-lg hover:bg-white/10 px-1 py-0.5 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-[#FCD34D] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold leading-tight truncate flex items-center gap-0.5">
                <span className="truncate">
                  {activeLocation.village || (isEn ? "Select village" : "गाँव चुनें")}
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-white/90" />
              </div>
              <div className="text-[11px] text-white/80 truncate leading-tight">
                {[activeLocation.district, activeLocation.state].filter(Boolean).join(", ")}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowNotificationsModal(true)}
              aria-label={isEn ? "Notifications" : "नोटिफिकेशन"}
              className="relative w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <Bell className="w-4 h-4 text-[#FCD34D]" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E65100] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                </span>
              )}
            </button>

            {activeTab === "home" && (
              <button
                type="button"
                onClick={() => setHomeViewMode((prev) => (prev === "grid" ? "map" : "grid"))}
                className="min-h-[36px] px-3 rounded-lg bg-[#E65100] hover:bg-[#CC4700] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {homeViewMode === "map" ? (
                  <>
                    <List className="w-4 h-4 shrink-0" />
                    <span>{isEn ? "List" : "लिस्ट"}</span>
                  </>
                ) : (
                  <>
                    <MapIcon className="w-4 h-4 shrink-0" />
                    <span>{isEn ? "Map" : "मैप"}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 md:pb-12 space-y-6">
        {/* TAB 1: HOME STOREFRONT */}
        {activeTab === "home" && (
          <>
            {/* Dominant Storefront Hero with Unified Search + Voice + Location + AI */}
            <section className="relative rounded-2xl overflow-hidden bg-[#0B331B] min-h-[220px] sm:min-h-[250px] flex items-center">
              <img
                src="/src/assets/images/kisan_hero_harvest_1797606302058.jpg"
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B331B]/95 via-[#0B331B]/82 to-[#0B331B]/40" />

              <div className="relative z-10 w-full p-4 sm:p-8 lg:p-10 space-y-4">
                <div className="max-w-2xl space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setShowLocationModal(true)}
                    className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#FCD34D] hover:text-white transition-colors cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {[activeLocation.village, activeLocation.district, activeLocation.state]
                        .filter(Boolean)
                        .join(", ") || (isEn ? "Choose your district" : "अपना ज़िला चुनें")}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight text-balance">
                    {isEn
                      ? "Buy, sell & rent directly from farmers near you"
                      : "खेत से सीधा बाज़ार — बिना बिचौलिया, सही दाम"}
                  </h1>
                  <p className="text-xs sm:text-sm text-white/85 max-w-xl">
                    {isEn
                      ? "Verified crops, livestock, tractors, live Agmarknet rates, and AI crop doctor."
                      : "फ़सल, पशुधन, ट्रैक्टर किराया, लाइव मंडी भाव और AI फसल व पशु डॉक्टर।"}
                  </p>
                </div>

                {/* Direct Marketplace Search Bar (no AI detour, no mic) */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-3xl">
                  <div className="flex-1 flex items-center gap-2 rounded-xl bg-white px-3.5 min-h-[48px] shadow-sm min-w-0">
                    <Search className="w-5 h-5 text-[#535D50] shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        if (aiAnswerText || aiAnswerError || aiKeywords.length > 0 || aiPriorityIds.length > 0) {
                          clearAiAnswer();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleDirectSearch();
                        }
                      }}
                      placeholder={t.searchPlaceholder}
                      className="flex-1 bg-transparent text-sm text-[#161C15] placeholder:text-[#535D50]/80 outline-none min-w-0"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          clearAiAnswer();
                        }}
                        className="p-1 text-[#535D50] hover:text-[#161C15] cursor-pointer shrink-0"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleDirectSearch}
                      className="flex-1 sm:flex-none min-h-[48px] px-5 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Search className="w-4 h-4 shrink-0" />
                      <span>{isEn ? "Search" : "खोजें"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setHomeViewMode((prev) => (prev === "grid" ? "map" : "grid"))}
                      className="hidden md:flex min-h-[48px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-semibold items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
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

                    <button
                      type="button"
                      onClick={() => setShowNotificationsModal(true)}
                      aria-label={isEn ? "Notifications" : "नोटिफिकेशन"}
                      className="hidden md:flex relative min-h-[48px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-semibold items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Bell className="w-4 h-4 text-[#FCD34D] shrink-0" />
                      <span>{isEn ? "Alerts" : "सूचनाएँ"}</span>
                      {unreadNotifCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#E65100] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Inline AI Answer Card */}
            {(aiAnswerLoading || aiAnswerText || aiAnswerError) && (
              <div className="rounded-2xl bg-[#E6F4EA] border border-[#A7D7B5] p-4 sm:p-5 space-y-2.5 animate-panel-fade">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#14532D] font-bold text-sm sm:text-base">
                    <Sparkles className="w-4 h-4" />
                    <span>{isEn ? "Smart AI Answer" : "स्मार्ट AI सहायक जवाब"}</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearAiAnswer}
                    className="w-8 h-8 flex items-center justify-center text-[#14532D] hover:bg-black/5 rounded-full cursor-pointer"
                    aria-label="Close AI answer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {aiAnswerLoading && (
                  <div className="flex items-center gap-2.5 text-sm text-[#161C15] py-1">
                    <Loader2 className="w-5 h-5 animate-spin text-[#14532D]" />
                    <span>
                      {isEn
                        ? "Finding the best listings near your village..."
                        : "आपके गाँव के पास सबसे सही सामान खोज रहे हैं..."}
                    </span>
                  </div>
                )}

                {aiAnswerText && (
                  <>
                    <p className="text-sm sm:text-[15px] text-[#161C15] leading-relaxed whitespace-pre-line">
                      {aiAnswerText}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakTts(aiAnswerText, languageCode)}
                        className="min-h-[40px] px-4 rounded-xl border border-[#14532D] bg-white hover:bg-[#E6F4EA] text-[#14532D] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>{isEn ? "Listen" : "आवाज़ में सुनें"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openAiChatWith({
                            userMsg: searchQuery.trim() || undefined,
                            assistantMsg: aiAnswerText,
                          })
                        }
                        className="min-h-[40px] px-4 rounded-xl bg-[#0B331B] hover:bg-[#14532D] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{isEn ? "Keep Talking" : "AI से आगे बात करें"}</span>
                      </button>
                    </div>
                  </>
                )}

                {aiAnswerError && (
                  <p className="text-sm text-[#B91C1C] font-medium">{aiAnswerError}</p>
                )}
              </div>
            )}

            {/* Live Mandi Bhav (Government Agmarknet API) */}
            <MandiBhavBar
              languageCode={languageCode}
              selectedState={activeLocation.state}
              selectedDistrict={activeLocation.district}
              onChangeLocation={() => setShowLocationModal(true)}
            />

            {/* Typo correction hint banner */}
            {smartSearch.correctedTerm && (
              <div className="rounded-xl bg-[#FFF0E5] border border-[#FBC9A5] text-[#4A1900] px-4 py-2.5 text-xs sm:text-sm font-semibold">
                {isEn
                  ? `Showing results for "${smartSearch.correctedTerm}"`
                  : `सही सुझाव: "${smartSearch.correctedTerm}" के परिणाम दिखा रहे हैं`}
              </div>
            )}

            {/* Marketplace Section: Categories + Advanced Filter Bar + Grid/Map */}
            <section id="marketplace-results" className="space-y-4 scroll-mt-20">
              <div className="grid grid-flow-col auto-cols-[minmax(82px,1fr)] sm:grid-cols-6 sm:auto-cols-auto gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border transition-all cursor-pointer ${
                        active
                          ? "bg-[#14532D] border-[#14532D] text-white shadow-sm"
                          : "bg-white border-[#E0E0D8] text-[#161C15] hover:border-[#14532D]/40"
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          active ? "bg-white/18 text-white" : cat.tint
                        }`}
                      >
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                      </span>
                      <span className="text-xs font-semibold whitespace-nowrap truncate max-w-full">
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Smart Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white rounded-2xl border border-[#E0E0D8] p-2.5 sm:p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-0.5 p-1 bg-[#EFEFEA] rounded-xl">
                    {(["ALL", "SELL", "RENT"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModeFilter(m)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          modeFilter === m
                            ? "bg-white text-[#14532D] shadow-xs"
                            : "text-[#535D50] hover:text-[#161C15]"
                        }`}
                      >
                        {m === "ALL" ? t.allModes : m === "SELL" ? t.buyMode : t.rentMode}
                      </button>
                    ))}
                  </div>

                  {homeViewMode === "grid" && (
                    <div className="inline-flex items-center gap-0.5 p-1 bg-[#EFEFEA] rounded-xl max-w-full overflow-x-auto no-scrollbar">
                      {activeLocation.district && (
                        <button
                          type="button"
                          onClick={() => setLocationScope("district")}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                            locationScope === "district"
                              ? "bg-[#14532D] text-white"
                              : "text-[#535D50] hover:text-[#161C15]"
                          }`}
                        >
                          {isEn ? activeLocation.district : `सिर्फ़ ${activeLocation.district}`}
                        </button>
                      )}
                      {activeLocation.state && (
                        <button
                          type="button"
                          onClick={() => setLocationScope("state")}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                            locationScope === "state"
                              ? "bg-[#14532D] text-white"
                              : "text-[#535D50] hover:text-[#161C15]"
                          }`}
                        >
                          {activeLocation.state}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setLocationScope("all")}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          locationScope === "all"
                            ? "bg-[#14532D] text-white"
                            : "text-[#535D50] hover:text-[#161C15]"
                        }`}
                      >
                        {isEn ? "All India" : "पूरा भारत"}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <div className="flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#535D50] shrink-0 hidden sm:block" />
                    <select
                      value={priceRange}
                      onChange={(e) =>
                        setPriceRange(
                          e.target.value as "ALL" | "UNDER_5K" | "5K_50K" | "OVER_50K"
                        )
                      }
                      aria-label={isEn ? "Price range" : "कीमत सीमा"}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D4CC] bg-[#FAFAF8] text-xs font-semibold text-[#161C15] outline-none focus:border-[#14532D] cursor-pointer"
                    >
                      <option value="ALL">{isEn ? "Any price" : "सभी कीमत"}</option>
                      <option value="UNDER_5K">{isEn ? "Under ₹5,000" : "₹5,000 तक"}</option>
                      <option value="5K_50K">{isEn ? "₹5k – ₹50k" : "₹5 हज़ार – ₹50 हज़ार"}</option>
                      <option value="OVER_50K">{isEn ? "Above ₹50,000" : "₹50,000 से ऊपर"}</option>
                    </select>
                  </div>

                  {homeViewMode === "grid" && (
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(
                          e.target.value as "nearest" | "newest" | "price_asc" | "price_desc"
                        )
                      }
                      aria-label={isEn ? "Sort listings" : "क्रम चुनें"}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D4CC] bg-[#FAFAF8] text-xs font-semibold text-[#161C15] outline-none focus:border-[#14532D] cursor-pointer"
                    >
                      <option value="nearest">{isEn ? "Nearest first" : "नज़दीकी पहले"}</option>
                      <option value="newest">{isEn ? "Newest first" : "नए विज्ञापन"}</option>
                      <option value="price_asc">{isEn ? "Price: Low–High" : "कम कीमत पहले"}</option>
                      <option value="price_desc">{isEn ? "Price: High–Low" : "ज़्यादा कीमत पहले"}</option>
                    </select>
                  )}

                  <span className="text-xs font-semibold text-[#535D50] tabular-nums whitespace-nowrap pl-1">
                    {filteredHomeListings.length} {isEn ? "ads" : "विज्ञापन"}
                  </span>
                </div>
              </div>

              {/* Listings Grid or Map */}
              {loadingMarketplace ? (
                <div className="bg-white rounded-2xl border border-[#E0E0D8] p-12 text-center space-y-2">
                  <Loader2 className="w-7 h-7 animate-spin text-[#14532D] mx-auto" />
                  <p className="text-sm text-[#535D50]">{t.loadingListings}</p>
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
                  onSelectListing={openListingDetail}
                />
              ) : filteredHomeListings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E0E0D8] p-10 sm:p-14 text-center space-y-3.5">
                  <LayoutGrid className="w-9 h-9 text-[#535D50]/70 mx-auto" />
                  <h3 className="text-base font-bold text-[#161C15]">
                    {locationScope === "district" && activeLocation.district
                      ? isEn
                        ? `No listings in ${activeLocation.district}, ${activeLocation.state} yet`
                        : `${activeLocation.district}, ${activeLocation.state} में अभी कोई विज्ञापन नहीं है`
                      : locationScope === "state" && activeLocation.state
                      ? isEn
                        ? `No listings in ${activeLocation.state} yet`
                        : `${activeLocation.state} में अभी कोई विज्ञापन नहीं है`
                      : isEn
                      ? "No listings found for this filter"
                      : "इस खोज के लिए अभी कोई विज्ञापन नहीं मिला"}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#535D50] max-w-md mx-auto">
                    {locationScope !== "all"
                      ? isEn
                        ? "Only verified ads from your chosen area appear here. Post the first listing or view All India."
                        : "यहाँ सिर्फ़ आपकी चुनी हुई लोकेशन के असली विज्ञापन दिख रहे हैं। पहला विज्ञापन डालें या पूरा भारत देखें।"
                      : isEn
                      ? "Reset filters or ask Kisan AI above to find items across India."
                      : "फ़िल्टर हटाएं या ऊपर 'AI से पूछें' दबाकर सामान खोजें।"}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenSell()}
                      className="min-h-[42px] px-5 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {isEn
                          ? `Sell in ${activeLocation.district || "your area"}`
                          : `${activeLocation.district || "यहाँ"} में बेचें`}
                      </span>
                    </button>
                    {locationScope !== "all" && (
                      <button
                        type="button"
                        onClick={() => setLocationScope("all")}
                        className="min-h-[42px] px-5 rounded-xl border border-[#14532D] text-[#14532D] hover:bg-[#E6F4EA] text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        {isEn ? "Show All India" : "पूरा भारत देखें"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setCategoryFilter("ALL");
                        setModeFilter("ALL");
                        setPriceRange("ALL");
                        clearAiAnswer();
                      }}
                      className="min-h-[42px] px-5 rounded-xl bg-[#EFEFEA] hover:bg-[#E0E0D8] text-[#161C15] text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      {isEn ? "Reset Filters" : "फ़िल्टर हटाएं"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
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
                      onOpenDetail={openListingDetail}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Recently Viewed Listings (OLX-style persistence) */}
            {recentlyViewedResolved.length > 0 && (
              <section className="space-y-3 pt-2 border-t border-[#E0E0D8]">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#14532D]" />
                  <h2 className="text-base font-bold text-[#161C15]">
                    {isEn ? "Recently Viewed" : "हाल ही में देखे गए विज्ञापन"}
                  </h2>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                  {recentlyViewedResolved.map((item) => (
                    <ListingCard
                      key={`recent-${item.listingId}`}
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
                      onOpenDetail={openListingDetail}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* TAB 2: SEEDS & FERTILIZERS */}
        {activeTab === "seeds" && (
          <SeedsFertilizersView
            languageCode={languageCode}
            userLat={activeLocation.latitude}
            userLng={activeLocation.longitude}
            userSeedListings={seedsListings}
            savedIds={savedIds}
            onToggleSave={handleToggleSave}
            onOpenDetail={openListingDetail}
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

        {/* TAB 4: MACHINERY BUY / RENT */}
        {activeTab === "machinery" && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#E65100] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
                  {isEn
                    ? "Farm Machinery (Buy & Rent)"
                    : "खेती की मशीनरी (खरीदें या किराए पर लें)"}
                </h2>
                <p className="text-xs sm:text-sm text-white/90 mt-1">
                  {isEn
                    ? "Tractors, harvesters, threshers, rotavators — hourly & per-acre rental"
                    : "ट्रैक्टर, हार्वेस्टर, थ्रेशर, रोटावेटर — घंटे और एकड़ के हिसाब से किराए पर"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenSell("MACHINERY", "RENT")}
                  className="min-h-[42px] px-4 rounded-xl bg-white text-[#E65100] hover:bg-[#FFF0E5] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  {isEn ? "+ Add Tractor / Machine" : "+ ट्रैक्टर / मशीन जोड़ें"}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {(["ALL", "SELL", "RENT"] as const).map((m) => {
                const active = machineryModeFilter === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMachineryModeFilter(m)}
                    className={`min-h-[38px] px-4 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? "bg-[#FFF0E5] text-[#4A1900] border-[#E65100]"
                        : "bg-white text-[#161C15] border-[#D4D4CC]"
                    }`}
                  >
                    {m === "ALL"
                      ? isEn
                        ? "All"
                        : "सभी"
                      : m === "SELL"
                      ? isEn
                        ? "Buy"
                        : "खरीदें"
                      : isEn
                      ? "Rent (Hr/Acre)"
                      : "किराए पर (घंटा/एकड़)"}
                  </button>
                );
              })}
            </div>

            {machineryListings.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E0E0D8] p-10 text-center space-y-2.5">
                <Tractor className="w-8 h-8 text-[#535D50]/70 mx-auto" />
                <p className="text-sm font-bold text-[#161C15]">
                  {isEn ? "No machinery ads posted yet" : "अभी कोई मशीनरी विज्ञापन नहीं है"}
                </p>
                <p className="text-xs text-[#535D50]">
                  {isEn
                    ? "List your tractor, rotavator, or harvester for sale or hourly rent."
                    : "अपना ट्रैक्टर, रोटावेटर या हार्वेस्टर बेचने या किराए पर लगाने के लिए विज्ञापन डालें।"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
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
                    onOpenDetail={openListingDetail}
                  />
                ))}
              </div>
            )}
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
            onOpenDetail={openListingDetail}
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
            chats={chats}
            onOpenChatsPage={() => {
              setActiveChatId(null);
              setActiveTab("chats");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onBrowseListings={() => setActiveTab("home")}
          />
        )}

        {/* TAB 6: FULL-PAGE FARMER PROFILES & CHAT */}
        {activeTab === "chats" && (
          <ChatsView
            languageCode={languageCode}
            userId={authUser?.uid ?? null}
            userName={profile?.farmerName || authUser?.displayName || "किसान भाई"}
            chats={chats}
            approvedListings={approvedListings}
            activeChatId={activeChatId}
            startingChat={startingChat}
            onSelectChat={setActiveChatId}
            onStartChatWithListing={(listing) => void handleStartChatFromListing(listing)}
            onRequireLogin={() => setStage("login")}
            onBack={() => {
              setActiveChatId(null);
              setActiveTab("profile");
            }}
            onBrowseListings={() => setActiveTab("home")}
          />
        )}
      </main>

      {/* Clean Desktop Footer */}
      <footer className="hidden md:block bg-white border-t border-[#E0E0D8] mt-8">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-8 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#535D50]">
          <div className="space-y-1.5">
            <div className="text-base font-bold text-[#14532D]">Smart Kisan Bazaar</div>
            <p className="leading-relaxed max-w-xs">
              {isEn
                ? "Direct farmer-to-farmer marketplace with live Mandi prices, verified listings, and AI crop doctor."
                : "सीधा किसान से किसान बाज़ार — लाइव मंडी भाव, सत्यापित विज्ञापन और AI फसल व पशु डॉक्टर।"}
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-bold text-[#161C15] text-xs">
              {isEn ? "Quick Links" : "मुख्य सेवाएं"}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5">
              {navItems.map((item) => (
                <button
                  key={`footer-${item.id}`}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="hover:text-[#14532D] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 md:text-right">
            <div className="font-bold text-[#161C15] text-xs">
              {isEn ? "Farmer Helpline" : "किसान सहायता"}
            </div>
            <a
              href="tel:+919572356537"
              className="inline-flex items-center gap-1.5 font-num font-bold text-[#14532D] hover:underline"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>9572356537</span>
            </a>
            <div>bahaigamarbhola@gmail.com</div>
          </div>
        </div>
      </footer>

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
                className={`relative flex flex-col items-center justify-center min-h-[48px] text-[10px] transition-colors cursor-pointer ${
                  active ? "text-[#1B5E20] font-bold" : "text-[#566052] font-medium"
                }`}
              >
                <span className="relative">
                  <Icon className={`w-5 h-5 ${active ? "stroke-[2.5]" : ""}`} />
                  {item.id === "profile" && totalUnreadChats > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#E65100] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {totalUnreadChats}
                    </span>
                  )}
                </span>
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
          currentUserId={authUser?.uid ?? null}
          startingChat={startingChat}
          onStartChat={(listing, initialMessage, offerPrice) =>
            void handleStartChatFromListing(listing, initialMessage, offerPrice)
          }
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
      {showNotificationsModal && (
        <NotificationsModal
          languageCode={languageCode}
          notifications={notifications}
          readIds={readNotifIds}
          isAdmin={isAdmin}
          adminSenderName={profile?.farmerName || authUser?.displayName || "Smart Kisan Bazaar Admin"}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onClose={() => setShowNotificationsModal(false)}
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
          openListingDetail(listing);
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

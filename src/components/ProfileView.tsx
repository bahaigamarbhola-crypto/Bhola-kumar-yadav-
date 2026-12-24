import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  HelpCircle,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  deleteListing,
  renewListingFor30Days,
  toggleListingSold,
  updateListingModeration,
} from "../lib/firestoreService";
import { HELPLINE_EMAIL, HELPLINE_PHONE, TRANSLATIONS } from "../i18n/translations";
import type { ChatThread, LanguageCode, Listing, ModerationStatus, UserProfile } from "../types";
import { calculateDistanceKm, formatRupees, getListingExpiryInfo } from "../utils/fuzzySearch";
import { getCategoryFallbackImage, ListingCard } from "./ListingCard";

interface ProfileViewProps {
  languageCode: LanguageCode;
  userId: string | null;
  profile: UserProfile | null;
  myListings: Listing[];
  savedListings: Listing[];
  savedIds: Set<string>;
  onToggleSave: (listingId: string) => void;
  onOpenDetail: (listing: Listing) => void;
  onEditLocation: () => void;
  onChangeLanguage: () => void;
  onPostListing?: () => void;
  onRefreshData: () => Promise<void>;
  onLogout: () => Promise<void>;
  onRequireLogin: () => void;
  chats: ChatThread[];
  onOpenChatsPage: () => void;
  onBrowseListings: () => void;
}

type ListingFilterKey = "all" | "active" | "pending" | "sold" | "expired";
type PolicyTabKey = "terms" | "privacy" | "safety" | "help";

export const ProfileView: React.FC<ProfileViewProps> = ({
  languageCode,
  userId,
  profile,
  myListings,
  savedListings,
  savedIds,
  onToggleSave,
  onOpenDetail,
  onEditLocation,
  onChangeLanguage,
  onPostListing,
  onRefreshData,
  onLogout,
  onRequireLogin,
  chats,
  onOpenChatsPage,
  onBrowseListings: _onBrowseListings,
}) => {
  const t = TRANSLATIONS[languageCode];
  const isEn = languageCode === "en";

  const [activeSubTab, setActiveSubTab] = useState<"mine" | "saved">("mine");
  const [mineFilter, setMineFilter] = useState<ListingFilterKey>("all");
  const [policyTab, setPolicyTab] = useState<PolicyTabKey>("terms");
  const [expandPolicyModal, setExpandPolicyModal] = useState(false);
  const [busyListingId, setBusyListingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return window.location.origin;
  }, []);

  const handleCopyLink = async () => {
    const url = shareUrl || "https://smartkisanbazaar.app";
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("textarea");
        input.value = url;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopiedLink(true);
      setFeedbackMsg(isEn ? "Link copied! You can paste and share it anywhere." : "लिंक कॉपी हो गया! अब इसे कहीं भी शेयर करें।");
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setFeedbackMsg(isEn ? "Could not copy link." : "लिंक कॉपी नहीं हो सका।");
    }
  };

  const handleShareProfile = async () => {
    const url = shareUrl || "https://smartkisanbazaar.app";
    const farmerLabel = profile?.farmerName?.trim();
    const shareTitle = "Smart Kisan Bazaar";
    const shareText = farmerLabel
      ? isEn
        ? `Check out ${farmerLabel}'s farm listings on Smart Kisan Bazaar:`
        : `${farmerLabel} के खेती के विज्ञापन स्मार्ट किसान बाज़ार पर देखें:`
      : isEn
      ? "Buy, sell & rent crops, livestock, tractors, and farmland directly from farmers:"
      : "फ़सल, पशु, ट्रैक्टर और ज़मीन की सीधी खरीद-बिक्री स्मार्ट किसान बाज़ार पर करें:";

    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText, url });
        return;
      }
      await handleCopyLink();
    } catch {
      // user dismissed share sheet
    }
  };

  const unreadChatCount = useMemo(() => {
    if (!userId) return 0;
    return chats.reduce((sum, c) => {
      return sum + (userId === c.buyerId ? c.buyerUnreadCount : c.sellerUnreadCount);
    }, 0);
  }, [chats, userId]);

  // Compute live listing metrics for OLX-style dashboard
  const stats = useMemo(() => {
    let active = 0;
    let pending = 0;
    let sold = 0;
    let expired = 0;
    myListings.forEach((item) => {
      const exp = getListingExpiryInfo({ ...item, isUserCreated: true });
      if (item.sold) sold += 1;
      else if (exp.isExpired) expired += 1;
      else if (item.moderationStatus === "APPROVED") active += 1;
      else pending += 1;
    });
    return { active, pending, sold, expired, saved: savedListings.length };
  }, [myListings, savedListings.length]);

  const filteredMyListings = useMemo(() => {
    if (mineFilter === "all") return myListings;
    return myListings.filter((item) => {
      const exp = getListingExpiryInfo({ ...item, isUserCreated: true });
      if (mineFilter === "sold") return item.sold;
      if (mineFilter === "expired") return !item.sold && exp.isExpired;
      if (mineFilter === "active")
        return !item.sold && !exp.isExpired && item.moderationStatus === "APPROVED";
      if (mineFilter === "pending")
        return !item.sold && !exp.isExpired && item.moderationStatus !== "APPROVED";
      return true;
    });
  }, [myListings, mineFilter]);

  const profileCompletion = useMemo(() => {
    if (!profile) return 0;
    const checks = [
      Boolean(profile.farmerName && profile.farmerName.trim()),
      Boolean(profile.phone && profile.phone.replace(/\D/g, "").length >= 10),
      Boolean(profile.state && profile.state.trim()),
      Boolean(profile.district && profile.district.trim()),
      Boolean(profile.village && profile.village.trim()),
      Boolean(profile.latitude && profile.longitude),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [profile]);

  const handleRecheckAi = async (item: Listing) => {
    if (!userId) return;
    setBusyListingId(item.listingId);
    setFeedbackMsg("");
    try {
      const res = await fetch("/api/ai/moderate-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleHi: item.titleHi,
          titleEn: item.titleEn,
          categoryId: item.categoryId,
          modeId: item.modeId,
          descriptionHi: item.descriptionHi,
          priceRupees: item.priceRupees,
          photoDataUrls: item.photoUris,
          languageCode,
        }),
      });
      const data = (await res.json()) as { status?: ModerationStatus; reason?: string };
      const newStatus: ModerationStatus =
        data.status === "APPROVED" || data.status === "REJECTED" || data.status === "PENDING"
          ? data.status
          : "PENDING";
      await updateListingModeration(
        userId,
        item.listingId,
        newStatus,
        data.reason || item.moderationReason
      );
      await onRefreshData();
      setFeedbackMsg(
        newStatus === "APPROVED"
          ? isEn
            ? "AI check passed: your listing is now Approved!"
            : "AI जांच सफल: आपका विज्ञापन अब Approved और लाइव है!"
          : isEn
          ? `AI status: ${newStatus} — ${data.reason || ""}`
          : `AI जांच स्थिति: ${newStatus} — ${data.reason || ""}`
      );
    } catch {
      setFeedbackMsg(
        isEn
          ? "Could not recheck right now. Please try again later."
          : "AI दोबारा जांच में समस्या आई, कृपया कुछ देर बाद प्रयास करें।"
      );
    } finally {
      setBusyListingId(null);
    }
  };

  const handleToggleSold = async (item: Listing) => {
    if (!userId) return;
    setBusyListingId(item.listingId);
    try {
      await toggleListingSold(userId, item.listingId, !item.sold);
      await onRefreshData();
    } finally {
      setBusyListingId(null);
    }
  };

  const handleDelete = async (item: Listing) => {
    if (!userId) return;
    setBusyListingId(item.listingId);
    try {
      await deleteListing(userId, item.listingId);
      await onRefreshData();
      setFeedbackMsg(isEn ? "Listing deleted." : "विज्ञापन सफलतापूर्वक हटाया गया।");
    } finally {
      setBusyListingId(null);
    }
  };

  const handleRenew = async (item: Listing) => {
    if (!userId) return;
    setBusyListingId(item.listingId);
    setFeedbackMsg("");
    try {
      await renewListingFor30Days(userId, item);
      await onRefreshData();
      setFeedbackMsg(
        isEn
          ? "Listing renewed! It is now live for 30 more days."
          : "बढ़िया! आपका विज्ञापन 30 दिनों के लिए फिर से बाज़ार में लाइव हो गया है।"
      );
    } catch {
      setFeedbackMsg(
        isEn
          ? "Could not renew listing. Please try again."
          : "विज्ञापन बढ़ाने में समस्या आई। कृपया पुनः प्रयास करें।"
      );
    } finally {
      setBusyListingId(null);
    }
  };

  const renderStatusIndicator = (status: ModerationStatus) => {
    if (status === "APPROVED") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1B5E20]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {isEn ? "Live / Approved" : "लाइव (Approved)"}
        </span>
      );
    }
    if (status === "REJECTED") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
          <ShieldAlert className="w-3.5 h-3.5" />
          {isEn ? "Rejected" : "अस्वीकृत"}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#E65100]">
        <Clock className="w-3.5 h-3.5" />
        {isEn ? "Pending Review" : "जांच में (Pending)"}
      </span>
    );
  };

  const renderPolicyContent = (large = false) => {
    const titleCls = large
      ? "text-lg sm:text-xl font-bold text-[#1B5E20] mb-1"
      : "text-sm sm:text-base font-bold text-[#1B5E20] mb-0.5";
    const textCls = large
      ? "text-base sm:text-lg text-[#1B2118] leading-relaxed"
      : "text-sm sm:text-[15px] text-[#1B2118] leading-relaxed";

    if (policyTab === "terms") {
      const clauses = isEn
        ? [
            {
              h: "1. Agriculture-Only Marketplace",
              b: "Smart Kisan Bazaar is exclusively for Indian farmers to buy, sell, or rent crops, livestock, tractors & farm machinery, agricultural land, and certified seeds & fertilizers.",
            },
            {
              h: "2. Strict AI Content & Photo Moderation",
              b: "Every uploaded listing title, description, and photo is verified by AI. Non-farm electronics, personal selfies, spam, misleading prices, or inappropriate items are automatically Rejected or held Pending.",
            },
            {
              h: "3. 30-Day Auto-Expiry & Free Renewal",
              b: "Every farmer-posted ad stays live for 30 days and then expires automatically so buyers only see fresh stock. You can renew any ad for another 30 days anytime with 1 click from My Listings.",
            },
            {
              h: "4. Zero-Commission Direct Deals",
              b: "Smart Kisan Bazaar charges no commission on farmer sales. Buyers and sellers contact each other directly via Phone or WhatsApp and are solely responsible for verifying items, weights, quality, and ownership papers before paying.",
            },
            {
              h: "5. Prohibited Listings",
              b: "Selling illegal substances, stolen equipment, weapons, unlicensed medicines, fake currency, or non-agricultural goods is strictly prohibited and may lead to permanent account suspension.",
            },
            {
              h: "6. Account, Phone OTP & Android–Web Sync",
              b: "Keep your Google login and SMS OTP private. Your listings, saved items, and doctor history sync across the Android app and Web app under your verified account.",
            },
            {
              h: "7. Live Mandi Bhav & AI Doctor Disclaimer",
              b: "Daily Mandi Bhav rates are sourced from Government of India Agmarknet (data.gov.in) for reference. Actual local market rates may vary. AI Crop & Livestock Doctor provides preliminary guidance only—consult your nearest KVK or veterinarian for serious cases.",
            },
            {
              h: "8. Policy Updates & Fair Use",
              b: "Smart Kisan Bazaar reserves the right to remove abusive listings and update these Terms & Conditions to protect farmers across India.",
            },
          ]
        : [
            {
              h: "1. केवल खेती-किसानी के लिए बाज़ार",
              b: "स्मार्ट किसान बाज़ार केवल भारतीय किसानों के लिए फसल, पशुधन (गाय, भैंस, बकरी), ट्रैक्टर व कृषि मशीनरी, खेती की ज़मीन और प्रमाणित बीज-खाद की सीधी खरीद-बिक्री व किराए के लिए बनाया गया है।",
            },
            {
              h: "2. सख्त AI फोटो और विवरण जांच",
              b: "अपलोड किए जाने वाले हर विज्ञापन की फोटो और टेक्स्ट की AI द्वारा जांच होती है। मोबाइल, कपड़े, सेल्फी, गलत कीमत, भ्रामक या गैर-कृषि सामान तुरंत अस्वीकृत (Rejected) या Pending में रोक दिया जाता है।",
            },
            {
              h: "3. 30 दिन की वैधता और मुफ्त नवीनीकरण (Renew)",
              b: "किसान का हर विज्ञापन बाज़ार में 30 दिन तक लाइव रहता है और उसके बाद अपने-आप बंद हो जाता है ताकि खरीदारों को सिर्फ़ ताज़ा सामान दिखे। आप प्रोफ़ाइल से एक क्लिक में '30 दिन बढ़ाएं' दबाकर इसे फिर से चालू कर सकते हैं।",
            },
            {
              h: "4. बिना कमीशन सीधा किसान लेन-देन",
              b: "स्मार्ट किसान बाज़ार कोई दलाली या कमीशन नहीं लेता। खरीदार व विक्रेता सीधे कॉल/WhatsApp पर बात करें। भुगतान करने से पहले सामान, तौल, पशु स्वास्थ्य और कागज़ात की जांच करना दोनों पक्षों की स्वयं की जिम्मेदारी है।",
            },
            {
              h: "5. निषिद्ध (मना) सामान और नियम उल्लंघन",
              b: "चोरी का सामान, हथियार, अवैध दवाइयाँ, नशा, फर्जी विज्ञापन या किसी भी गैर-कानूनी चीज़ की बिक्री पूरी तरह वर्जित है। ऐसा करने पर खाता स्थायी रूप से बंद किया जा सकता है।",
            },
            {
              h: "6. खाता सुरक्षा और Android–Web सिंक",
              b: "अपना Google अकाउंट और मोबाइल SMS OTP किसी के साथ साझा न करें। आपके विज्ञापन, सेव किए गए सामान और AI डॉक्टर रिकॉर्ड Android ऐप और Web ऐप दोनों पर सुरक्षित रूप से सिंक रहते हैं।",
            },
            {
              h: "7. लाइव मंडी भाव और AI डॉक्टर सूचना",
              b: "लाइव मंडी भाव भारत सरकार के Agmarknet (data.gov.in) पोर्टल से दिखाए जाते हैं; स्थानीय मंडी में असली भाव थोड़ा अलग हो सकता है। AI फसल व पशु डॉक्टर केवल प्रारंभिक सलाह देता है—गंभीर बीमारी में नजदीकी KVK या पशु चिकित्सक से तुरंत संपर्क करें।",
            },
            {
              h: "8. नियम व शर्तों में बदलाव का अधिकार",
              b: "किसानों की सुरक्षा और बेहतर सेवा के लिए स्मार्ट किसान बाज़ार समय-समय पर इन नियमों में सुधार कर सकता है। ऐप का उपयोग जारी रखने का अर्थ है कि आप इन सभी शर्तों से सहमत हैं।",
            },
          ];

      return (
        <div className="space-y-4">
          {clauses.map((c) => (
            <div key={c.h} className="border-b border-[#F0EDE4] pb-3.5 last:border-b-0 last:pb-0">
              <h4 className={titleCls}>{c.h}</h4>
              <p className={textCls}>{c.b}</p>
            </div>
          ))}
        </div>
      );
    }

    if (policyTab === "privacy") {
      const points = isEn
        ? [
            {
              h: "What Information We Collect",
              b: "Only what is needed to run your farmer marketplace account: your name, mobile number, selected village/block/district/state, optional GPS coordinates, listing photos, and AI Doctor logs saved under your account.",
            },
            {
              h: "How Your Data Is Used",
              b: "To display your farm ads to nearby buyers in your district, show local Mandi rates, allow direct Call/WhatsApp contact, and sync your profile smoothly between Android and Web.",
            },
            {
              h: "Strict Security & Zero Data Selling",
              b: "We never sell farmer phone numbers or personal data to third-party advertisers. All account data is protected via Google Firebase Authentication and strict owner-only database rules.",
            },
            {
              h: "Your Control & Deletion Rights",
              b: "You can edit your village location, mark items Sold, or permanently delete any listing anytime from My Listings. For full account data removal, contact our official helpline email below.",
            },
          ]
        : [
            {
              h: "हम कौन सी जानकारी लेते हैं",
              b: "सिर्फ़ ऐप चलाने के लिए ज़रूरी जानकारी: आपका नाम, मोबाइल नंबर, राज्य/ज़िला/ब्लॉक/गाँव, वैकल्पिक GPS लोकेशन, आपके विज्ञापन की फोटो और आपके AI डॉक्टर के पुराने रिकॉर्ड।",
            },
            {
              h: "आपकी जानकारी का उपयोग",
              b: "आपके सामान को आपके ज़िले के नज़दीकी खरीदारों को दिखाने, सही लाइव मंडी भाव लाने, सीधी कॉल/WhatsApp बात कराने और Android व Web ऐप को सिंक रखने के लिए।",
            },
            {
              h: "डेटा की पूरी सुरक्षा (नंबर किसी को नहीं बेचा जाता)",
              b: "हम किसानों का मोबाइल नंबर या निजी जानकारी किसी भी बाहरी कंपनी को कभी नहीं बेचते। आपका डेटा Google Firebase सुरक्षा नियमों के तहत सुरक्षित रहता है।",
            },
            {
              h: "आपका पूरा अधिकार (डिलीट व बदलाव)",
              b: "आप कभी भी अपनी लोकेशन/नाम बदल सकते हैं, सामान को 'बिक गया' कर सकते हैं, या कोई भी विज्ञापन हमेशा के लिए हटा सकते हैं। पूरा खाता हटाने के लिए नीचे दिए हेल्पलाइन ईमेल पर संपर्क करें।",
            },
          ];

      return (
        <div className="space-y-4">
          {points.map((p) => (
            <div key={p.h} className="border-b border-[#F0EDE4] pb-3.5 last:border-b-0 last:pb-0">
              <h4 className={titleCls}>{p.h}</h4>
              <p className={textCls}>{p.b}</p>
            </div>
          ))}
        </div>
      );
    }

    if (policyTab === "safety") {
      const tips = isEn
        ? [
            {
              h: "Never Send Advance Money Online",
              b: "Never transfer token money, UPI QR scan payments, or transport fees before physically inspecting the tractor, cattle, crop, or land documents.",
            },
            {
              h: "Never Share OTP or Bank PIN",
              b: "Smart Kisan Bazaar staff never ask for your SMS OTP, UPI PIN, or ATM password on phone or WhatsApp.",
            },
            {
              h: "Verify RC, Ownership & Health Papers",
              b: "For tractors/machinery check RC book and chassis number; for farmland verify Khatauni/Khasra papers; for cows/buffaloes inspect milking in person morning and evening.",
            },
            {
              h: "Meet Safely in Daylight",
              b: "Whenever buying or selling high-value items, meet in a well-known village market or farm courtyard during daytime with a family member present.",
            },
          ]
        : [
            {
              h: "पैसे पहले कभी न भेजें (UPI / QR से सावधान)",
              b: "ट्रैक्टर, गाय-भैंस, फसल या ज़मीन को खुद देखे बिना किसी भी अनजान व्यक्ति को एडवांस, टोकन मनी या QR कोड स्कैन करके पैसे न भेजें।",
            },
            {
              h: "OTP या बैंक पिन किसी को न बताएं",
              b: "स्मार्ट किसान बाज़ार कभी भी कॉल या WhatsApp पर आपसे SMS OTP, UPI पिन या बैंक पासवर्ड नहीं मांगता।",
            },
            {
              h: "कागज़ात और सामान की खुद जांच करें",
              b: "ट्रैक्टर के लिए RC और इंजन/चेसिस नंबर, ज़मीन के लिए खतौनी/कागज़ात, और गाय-भैंस के लिए सुबह-शाम दोनों समय दूध दुहकर जरूर जांचें।",
            },
            {
              h: "दिन में सुरक्षित जगह पर मिलें",
              b: "बड़ा लेन-देन हमेशा दिन के समय गांव की मंडी, घर या परिवार के सदस्य की मौजूदगी में ही करें।",
            },
          ];

      return (
        <div className="space-y-4">
          {tips.map((tip) => (
            <div key={tip.h} className="border-b border-[#F0EDE4] pb-3.5 last:border-b-0 last:pb-0">
              <h4 className={large ? "text-lg sm:text-xl font-bold text-[#E65100] mb-1" : "text-sm sm:text-base font-bold text-[#E65100] mb-0.5"}>
                {tip.h}
              </h4>
              <p className={textCls}>{tip.b}</p>
            </div>
          ))}
        </div>
      );
    }

    // Help tab
    return (
      <div className="space-y-4">
        <p className={textCls}>
          {isEn
            ? "Android and Web apps share the exact same account. If a listing is Pending, tap 'Recheck AI' in My Listings. If a listing expired after 30 days, tap 'Renew 30d' to bring it back instantly."
            : "Android और Web ऐप दोनों एक ही खाते से चलते हैं। यदि कोई विज्ञापन Pending है तो 'दोबारा AI जांच' दबाएं। यदि 30 दिन पूरे होने पर विज्ञापन समाप्त हो गया है तो '30 दिन बढ़ाएं' दबाकर तुरंत फिर से लाइव करें।"}
        </p>

        <div className="rounded-2xl bg-[#E8F5E9] border border-[#A5D6A7] p-4 space-y-3">
          <div className={large ? "text-lg font-bold text-[#1B5E20]" : "text-sm font-bold text-[#1B5E20]"}>
            {t.helplineTitle}
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <a
              href={`tel:+91${HELPLINE_PHONE}`}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#1565C0] hover:bg-[#0D47A1] text-white text-sm font-bold flex items-center justify-center gap-2 tabular-nums whitespace-nowrap transition-colors"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>+91 {HELPLINE_PHONE}</span>
            </a>
            <a
              href={`https://wa.me/91${HELPLINE_PHONE}?text=${encodeURIComponent(
                "नमस्ते, मुझे स्मार्ट किसान बाज़ार में सहायता चाहिए।"
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#128C7E] hover:bg-[#0E7065] text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t.whatsappBtn}</span>
            </a>
          </div>
          <a
            href={`mailto:${HELPLINE_EMAIL}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1B5E20] hover:underline"
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span>{HELPLINE_EMAIL}</span>
          </a>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Strong OLX-Style Farmer Profile Header Card */}
      <div className="bg-white rounded-2xl border border-[#E5E2D7] overflow-hidden">
        {!userId ? (
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] flex items-center justify-center shrink-0">
                <User className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#1B2118]">{t.profileTitle}</h2>
                <p className="text-xs sm:text-sm text-[#566052] mt-0.5">{t.loginRequiredMsg}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequireLogin}
              className="min-h-[46px] px-6 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              {t.loginTitle}
            </button>
          </div>
        ) : (
          <>
            {/* Green Banner Top */}
            <div className="bg-gradient-to-r from-[#1B5E20] to-[#00695C] text-white px-5 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-16 h-16 rounded-2xl bg-white text-[#1B5E20] flex items-center justify-center font-bold text-2xl shrink-0 shadow-sm">
                  {(profile?.farmerName || "K").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-xl sm:text-2xl font-bold truncate">
                      {profile?.farmerName || "किसान भाई"}
                    </h2>
                    <CheckCircle2 className="w-5 h-5 text-[#FFD54F] shrink-0" />
                  </div>
                  {profile?.phone && (
                    <p className="text-xs sm:text-sm text-white/90 tabular-nums">{profile.phone}</p>
                  )}
                  <p className="text-xs sm:text-sm text-white/90 flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#FFD54F] shrink-0" />
                    <span className="truncate">
                      {[
                        profile?.village,
                        profile?.block,
                        profile?.district,
                        profile?.state,
                      ]
                        .filter(Boolean)
                        .join(", ") || (isEn ? "Set your village location" : "गाँव लोकेशन सेट करें")}
                    </span>
                  </p>
                </div>
              </div>

              {onPostListing && (
                <button
                  type="button"
                  onClick={onPostListing}
                  className="min-h-[44px] px-5 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? "Post New Ad" : "नया विज्ञापन डालें"}</span>
                </button>
              )}
            </div>

            {/* Profile Completion Bar + 4 OLX-style Live Counters + Actions */}
            <div className="p-4 sm:p-5 space-y-4">
              {/* Completion Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#F0EDE4]">
                <div className="flex items-center gap-3 flex-1">
                  <span className="text-xs font-bold text-[#1B2118] whitespace-nowrap">
                    {isEn ? "Profile Strength:" : "प्रोफ़ाइल पूर्णता:"}{" "}
                    <span className="text-[#1B5E20] tabular-nums">{profileCompletion}%</span>
                  </span>
                  <div className="flex-1 max-w-[220px] h-2 rounded-full bg-[#F0EDE4] overflow-hidden">
                    <div
                      className="h-full bg-[#1B5E20] rounded-full transition-all"
                      style={{ width: `${profileCompletion}%` }}
                    />
                  </div>
                </div>
                {profileCompletion < 100 && (
                  <button
                    type="button"
                    onClick={onEditLocation}
                    className="text-xs font-bold text-[#E65100] hover:underline self-start sm:self-auto cursor-pointer"
                  >
                    {isEn ? "Complete profile →" : "प्रोफ़ाइल पूरा करें →"}
                  </button>
                )}
              </div>

              {/* 4 Live Clickable Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab("mine");
                    setMineFilter("active");
                  }}
                  className="rounded-xl bg-[#E8F5E9] hover:bg-[#D7F0D9] p-3 text-left transition-colors cursor-pointer"
                >
                  <div className="font-num text-2xl font-bold text-[#1B5E20]">{stats.active}</div>
                  <div className="text-xs font-semibold text-[#1B5E20]/90">
                    {isEn ? "Live Ads" : "लाइव विज्ञापन"}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab("mine");
                    setMineFilter("pending");
                  }}
                  className="rounded-xl bg-[#FFF3E0] hover:bg-[#FFE4CC] p-3 text-left transition-colors cursor-pointer"
                >
                  <div className="font-num text-2xl font-bold text-[#E65100]">{stats.pending}</div>
                  <div className="text-xs font-semibold text-[#4A1900]">
                    {isEn ? "Pending" : "जांच में"}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab("mine");
                    setMineFilter("sold");
                  }}
                  className="rounded-xl bg-[#F0EDE4] hover:bg-[#E5E2D7] p-3 text-left transition-colors cursor-pointer"
                >
                  <div className="font-num text-2xl font-bold text-[#1B2118]">{stats.sold}</div>
                  <div className="text-xs font-semibold text-[#566052]">
                    {isEn ? "Sold" : "बिक चुके"}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab("saved")}
                  className="rounded-xl bg-[#E3F2FD] hover:bg-[#BBDEFB] p-3 text-left transition-colors cursor-pointer"
                >
                  <div className="font-num text-2xl font-bold text-[#1565C0]">{stats.saved}</div>
                  <div className="text-xs font-semibold text-[#0D47A1]">
                    {isEn ? "Saved Ads" : "सेव किए"}
                  </div>
                </button>
              </div>

              {/* Account Actions: Location, Language, Share, Copy Link, Logout */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onEditLocation}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#D5D1C5] bg-white hover:bg-[#FAF8F2] text-xs font-semibold text-[#1B2118] flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#1B5E20]" />
                  <span>{t.editLocationBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onChangeLanguage}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#D5D1C5] bg-white hover:bg-[#FAF8F2] text-xs font-semibold text-[#1B2118] flex items-center gap-1.5 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-[#1B5E20]" />
                  <span>{t.changeLanguageBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareProfile()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#14532D]/40 bg-[#ECFDF3] hover:bg-[#DCFCE7] text-xs font-bold text-[#14532D] flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{isEn ? "Share" : "शेयर करें"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#E65100]/40 bg-[#FFF8F1] hover:bg-[#FFEDD5] text-xs font-bold text-[#C2410C] flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>
                    {copiedLink
                      ? isEn
                        ? "Link Copied"
                        : "कॉपी हो गया"
                      : isEn
                      ? "Copy Link"
                      : "लिंक कॉपी करें"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="ml-auto min-h-[40px] px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.logoutBtn}</span>
                </button>
              </div>

              {!userId ? null : feedbackMsg && (
                <div className="rounded-xl bg-[#E8F5E9] border border-[#A5D6A7] text-[#1B5E20] px-3.5 py-2 text-xs font-semibold">
                  {feedbackMsg}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Compact Chat Button — Opens Full-Page Farmer Profiles & Chat View */}
      <section
        id="profile-chat-section"
        className="bg-white rounded-2xl border border-[#E5E2D7] overflow-hidden"
      >
        <button
          type="button"
          onClick={() => {
            if (!userId) {
              onRequireLogin();
              return;
            }
            onOpenChatsPage();
          }}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#ECFDF3]/60 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#14532D] text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#0B331B]">
                  {isEn ? "Chat" : "चैट"}
                </span>
                {unreadChatCount > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E65100] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                    {unreadChatCount}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#535D50] truncate">
                {userId
                  ? isEn
                    ? "Open full page to see all farmer profiles & chat"
                    : "सभी किसानों की प्रोफ़ाइल देखने और चैट करने के लिए खोलें"
                  : isEn
                  ? "Sign in to chat with farmers"
                  : "किसानों से चैट करने के लिए लॉगिन करें"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs font-bold text-[#14532D] shrink-0">
            <span>{userId ? (isEn ? "Open" : "खोलें") : isEn ? "Login" : "लॉगिन"}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>
      </section>

      {/* My Listings & Saved Listings Management */}
      {userId && (
        <div className="bg-white rounded-2xl border border-[#E5E2D7] p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F0EDE4] rounded-xl">
            <button
              type="button"
              onClick={() => setActiveSubTab("mine")}
              className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeSubTab === "mine" ? "bg-[#1B5E20] text-white" : "text-[#1B2118]"
              }`}
            >
              {t.myListingsTab} ({myListings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("saved")}
              className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeSubTab === "saved" ? "bg-[#E65100] text-white" : "text-[#1B2118]"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>
                {t.savedListingsTab} ({savedListings.length})
              </span>
            </button>
          </div>

          {activeSubTab === "mine" && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: "all", label: isEn ? `All (${myListings.length})` : `सभी (${myListings.length})` },
                  { id: "active", label: isEn ? `Live (${stats.active})` : `लाइव (${stats.active})` },
                  { id: "pending", label: isEn ? `Pending (${stats.pending})` : `जांच में (${stats.pending})` },
                  { id: "sold", label: isEn ? `Sold (${stats.sold})` : `बिके (${stats.sold})` },
                  { id: "expired", label: isEn ? `Expired (${stats.expired})` : `समाप्त (${stats.expired})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMineFilter(tab.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    mineFilter === tab.id
                      ? "bg-[#1B5E20] text-white border-[#1B5E20]"
                      : "bg-white text-[#566052] border-[#D5D1C5] hover:bg-[#FAF8F2]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {feedbackMsg && (
            <div className="rounded-xl bg-[#E8F5E9] border border-[#A5D6A7] text-[#1B5E20] px-4 py-2.5 text-xs sm:text-sm font-medium">
              {feedbackMsg}
            </div>
          )}

          {activeSubTab === "mine" ? (
            filteredMyListings.length === 0 ? (
              <div className="text-center py-8 space-y-2.5">
                <p className="text-sm font-semibold text-[#1B2118]">
                  {mineFilter === "all"
                    ? isEn
                      ? "You haven't posted any ads yet."
                      : "आपने अभी तक कोई विज्ञापन पोस्ट नहीं किया है।"
                    : isEn
                    ? "No listings in this category."
                    : "इस सेक्शन में अभी कोई विज्ञापन नहीं है।"}
                </p>
                {mineFilter === "all" && onPostListing && (
                  <button
                    type="button"
                    onClick={onPostListing}
                    className="min-h-[42px] px-5 rounded-xl bg-[#E65100] hover:bg-[#CC4700] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isEn ? "Post Your First Ad" : "पहला विज्ञापन डालें"}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMyListings.map((item) => {
                  const isBusy = busyListingId === item.listingId;
                  const expiry = getListingExpiryInfo({ ...item, isUserCreated: true });
                  return (
                    <div
                      key={item.listingId}
                      className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row gap-3.5 ${
                        expiry.isExpired
                          ? "border-red-300 bg-red-50/40"
                          : expiry.isExpiringSoon
                          ? "border-[#E65100]/45 bg-[#FFF8F1]"
                          : "border-[#E5E2D7] bg-white"
                      }`}
                    >
                      <img
                        src={
                          item.photoUris[0] ||
                          getCategoryFallbackImage(item.categoryId, item.drawableKey)
                        }
                        alt={item.titleHi}
                        referrerPolicy="no-referrer"
                        onClick={() => onOpenDetail(item)}
                        className="w-full sm:w-32 h-36 sm:h-24 rounded-xl object-cover shrink-0 cursor-pointer bg-[#F0EDE4]"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[#566052]">
                            {t.categories[item.categoryId]} · {t.modes[item.modeId]}
                          </span>
                          {renderStatusIndicator(item.moderationStatus)}
                        </div>
                        <h4
                          onClick={() => onOpenDetail(item)}
                          className="font-bold text-[#1B2118] text-sm sm:text-base truncate cursor-pointer"
                        >
                          {isEn ? item.titleEn || item.titleHi : item.titleHi}
                        </h4>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-[#1B5E20] tabular-nums">
                          <span>
                            ₹ {formatRupees(item.priceRupees)}
                            {item.priceUnitHi ? ` / ${item.priceUnitHi}` : ""}
                          </span>
                          {item.sold && (
                            <span className="text-xs text-red-600 font-semibold">
                              · {t.soldBadge}
                            </span>
                          )}
                          <span
                            className={`text-xs font-semibold inline-flex items-center gap-1 ${
                              expiry.isExpired
                                ? "text-[#C62828]"
                                : expiry.isExpiringSoon
                                ? "text-[#E65100]"
                                : "text-[#1B5E20]/80"
                            }`}
                          >
                            · <Clock className="w-3.5 h-3.5" />
                            {expiry.isExpired
                              ? isEn
                                ? "Expired (30d over)"
                                : "30 दिन पूरे — समाप्त"
                              : expiry.isExpiringSoon
                              ? isEn
                                ? `Last ${expiry.daysRemaining}d!`
                                : `अंतिम ${expiry.daysRemaining} दिन!`
                              : isEn
                              ? `${expiry.daysRemaining}d left`
                              : `${expiry.daysRemaining} दिन बाकी`}
                          </span>
                        </div>

                        {item.moderationReason && (
                          <p
                            className={`text-xs rounded-lg px-2.5 py-1.5 ${
                              item.moderationStatus === "REJECTED"
                                ? "bg-red-50 text-red-800"
                                : item.moderationStatus === "PENDING"
                                ? "bg-amber-50 text-amber-900"
                                : "bg-[#F1F8E9] text-[#1B5E20]"
                            }`}
                          >
                            {item.moderationReason}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 pt-1">
                          {!item.sold && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRenew(item)}
                              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                expiry.isExpired
                                  ? "bg-[#E65100] hover:bg-[#CC4700] text-white"
                                  : expiry.isExpiringSoon
                                  ? "bg-[#FFF3E0] hover:bg-[#FFE0B2] text-[#E65100] border border-[#E65100]/40"
                                  : "bg-[#F1F8E9] hover:bg-[#D7F0D9] text-[#1B5E20] border border-[#1B5E20]/25"
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              <span>{isEn ? "Renew 30d" : "30 दिन बढ़ाएं"}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRecheckAi(item)}
                            className="min-h-[38px] px-3 rounded-lg bg-[#E8F5E9] hover:bg-[#D5ECD7] text-[#1B5E20] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            <span>{t.recheckAiBtn}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleSold(item)}
                            className="min-h-[38px] px-3 rounded-lg border border-[#D5D1C5] hover:bg-[#FAF8F2] text-[#1B2118] text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {item.sold ? t.markAvailableBtn : t.markSoldBtn}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(item)}
                            className="min-h-[38px] px-3 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.deleteBtn}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : savedListings.length === 0 ? (
            <p className="text-sm text-[#566052] py-4">
              {isEn
                ? "You haven't saved any listings yet."
                : "आपने अभी तक कोई विज्ञापन सेव नहीं किया है।"}
            </p>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {savedListings.map((item) => (
                <ListingCard
                  key={item.listingId}
                  listing={item}
                  languageCode={languageCode}
                  distanceKm={calculateDistanceKm(
                    profile?.latitude ?? null,
                    profile?.longitude ?? null,
                    item.latitude,
                    item.longitude
                  )}
                  isSaved={savedIds.has(item.listingId)}
                  onToggleSave={onToggleSave}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* BIG, CLEAR, READABLE TERMS & CONDITIONS, PRIVACY POLICY, SAFETY & HELP HUB */}
      <section className="bg-white rounded-2xl border border-[#E5E2D7] overflow-hidden">
        <div className="bg-[#FAF8F2] border-b border-[#E5E2D7] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-[#1B2118]">
              {isEn
                ? "Terms, Privacy Policy & Farmer Support"
                : "नियम व शर्तें, गोपनीयता नीति एवं किसान सहायता"}
            </h3>
            <p className="text-xs sm:text-sm text-[#566052] mt-0.5">
              {isEn
                ? "Clear rules protecting every buyer and seller on Smart Kisan Bazaar"
                : "हर किसान खरीदार और विक्रेता की सुरक्षा के लिए स्पष्ट नियम और पूरी जानकारी"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpandPolicyModal(true)}
            className="min-h-[38px] px-3.5 rounded-xl border border-[#1B5E20]/30 bg-white hover:bg-[#E8F5E9] text-[#1B5E20] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>{isEn ? "Full Screen Read" : "बड़े अक्षरों में पढ़ें"}</span>
          </button>
        </div>

        {/* 4 Clear Policy Tabs */}
        <div className="px-4 sm:px-5 pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: "terms", label: isEn ? "Terms & Rules" : "नियम व शर्तें", icon: FileText },
                { id: "privacy", label: isEn ? "Privacy Policy" : "गोपनीयता नीति", icon: Lock },
                { id: "safety", label: isEn ? "Safety Tips" : "सुरक्षा सलाह", icon: ShieldCheck },
                { id: "help", label: isEn ? "Help & Helpline" : "सहायता व कॉल", icon: HelpCircle },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = policyTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPolicyTab(tab.id)}
                  className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#1B5E20] text-white"
                      : "bg-[#F0EDE4] text-[#1B2118] hover:bg-[#E5E2D7]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Readable Inline Policy Body */}
        <div className="p-5 sm:p-6">{renderPolicyContent(false)}</div>

        {/* Official Helpline Footer Strip */}
        <div className="bg-[#FAF8F2] border-t border-[#E5E2D7] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#1B2118]">{t.helplineTitle}</div>
            <div className="text-xs text-[#566052] mt-0.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#1B5E20]" />
              <a href={`mailto:${HELPLINE_EMAIL}`} className="hover:underline">
                {HELPLINE_EMAIL}
              </a>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`tel:+91${HELPLINE_PHONE}`}
              className="flex-1 sm:flex-none min-h-[44px] px-4 rounded-xl bg-[#1565C0] hover:bg-[#0D47A1] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 tabular-nums whitespace-nowrap transition-colors"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>{HELPLINE_PHONE}</span>
            </a>
            <a
              href={`https://wa.me/91${HELPLINE_PHONE}?text=${encodeURIComponent(
                "नमस्ते, मुझे स्मार्ट किसान बाज़ार में सहायता चाहिए।"
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none min-h-[44px] px-4 rounded-xl bg-[#128C7E] hover:bg-[#0E7065] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t.whatsappBtn}</span>
            </a>
          </div>
        </div>
      </section>

      {/* Big Full-Screen Policy Reader Modal */}
      {expandPolicyModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={() => setExpandPolicyModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl border border-[#E5E2D7] max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1B5E20] text-white px-6 py-4 flex items-center justify-between gap-3 shrink-0">
              <h3 className="text-lg sm:text-xl font-bold">
                {policyTab === "terms"
                  ? isEn
                    ? "Terms & Conditions"
                    : "नियम व शर्तें (Terms & Conditions)"
                  : policyTab === "privacy"
                  ? isEn
                    ? "Privacy Policy"
                    : "गोपनीयता नीति (Privacy Policy)"
                  : policyTab === "safety"
                  ? isEn
                    ? "Farmer Safety Tips"
                    : "सुरक्षा सलाह (Safety Tips)"
                  : isEn
                  ? "Help & Helpline"
                  : "सहायता एवं हेल्पलाइन"}
              </h3>
              <button
                type="button"
                onClick={() => setExpandPolicyModal(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 pt-4 pb-2 border-b border-[#F0EDE4] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {(
                [
                  { id: "terms", label: isEn ? "Terms" : "नियम व शर्तें" },
                  { id: "privacy", label: isEn ? "Privacy" : "गोपनीयता नीति" },
                  { id: "safety", label: isEn ? "Safety" : "सुरक्षा सलाह" },
                  { id: "help", label: isEn ? "Help" : "सहायता" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPolicyTab(tab.id)}
                  className={`min-h-[38px] px-4 rounded-xl text-sm font-bold whitespace-nowrap cursor-pointer ${
                    policyTab === tab.id
                      ? "bg-[#1B5E20] text-white"
                      : "bg-[#F0EDE4] text-[#1B2118]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto flex-1">{renderPolicyContent(true)}</div>
          </div>
        </div>
      )}
    </div>
  );
};

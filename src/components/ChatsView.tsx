import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  Store,
  User,
  Users,
} from "lucide-react";
import type { ChatThread, LanguageCode, Listing } from "../types";
import { formatRupees } from "../utils/fuzzySearch";
import { ChatPanel } from "./ChatPanel";

interface FarmerDirectoryEntry {
  farmerId: string;
  farmerName: string;
  locationLabel: string;
  listingCount: number;
  sampleListing: Listing;
  existingChat: ChatThread | null;
}

interface ChatsViewProps {
  languageCode: LanguageCode;
  userId: string | null;
  userName: string;
  chats: ChatThread[];
  approvedListings: Listing[];
  activeChatId: string | null;
  startingChat: boolean;
  onSelectChat: (chatId: string | null) => void;
  onStartChatWithListing: (listing: Listing) => void;
  onRequireLogin: () => void;
  onBack: () => void;
  onBrowseListings: () => void;
}

export const ChatsView: React.FC<ChatsViewProps> = ({
  languageCode,
  userId,
  userName,
  chats,
  approvedListings,
  activeChatId,
  startingChat,
  onSelectChat,
  onStartChatWithListing,
  onRequireLogin,
  onBack,
  onBrowseListings,
}) => {
  const isEn = languageCode === "en";
  const [searchTerm, setSearchTerm] = useState("");
  const [busyFarmerId, setBusyFarmerId] = useState<string | null>(null);

  const unreadTotal = useMemo(() => {
    if (!userId) return 0;
    return chats.reduce(
      (sum, c) => sum + (userId === c.buyerId ? c.buyerUnreadCount : c.sellerUnreadCount),
      0
    );
  }, [chats, userId]);

  // Unique farmer profiles aggregated from approved marketplace listings
  const farmerProfiles = useMemo<FarmerDirectoryEntry[]>(() => {
    const byFarmer = new Map<string, FarmerDirectoryEntry>();

    for (const item of approvedListings) {
      if (!item.userId) continue;
      if (userId && item.userId === userId) continue;

      const existing = byFarmer.get(item.userId);
      if (existing) {
        existing.listingCount += 1;
        if (item.createdAt > existing.sampleListing.createdAt) {
          existing.sampleListing = item;
        }
        continue;
      }

      const existingChat =
        chats.find((c) => c.buyerId === item.userId || c.sellerId === item.userId) || null;
      const locationLabel = [item.village, item.block, item.district]
        .filter(Boolean)
        .join(", ");

      byFarmer.set(item.userId, {
        farmerId: item.userId,
        farmerName: item.sellerName?.trim() || (isEn ? "Farmer Seller" : "किसान भाई"),
        locationLabel: locationLabel || item.state || (isEn ? "India" : "भारत"),
        listingCount: 1,
        sampleListing: item,
        existingChat,
      });
    }

    return Array.from(byFarmer.values()).sort((a, b) => {
      // Farmers with active chats appear first
      if (Boolean(a.existingChat) !== Boolean(b.existingChat)) {
        return a.existingChat ? -1 : 1;
      }
      return b.sampleListing.createdAt - a.sampleListing.createdAt;
    });
  }, [approvedListings, chats, userId, isEn]);

  const query = searchTerm.trim().toLowerCase();

  const filteredChats = useMemo(() => {
    if (!query) return chats;
    return chats.filter((chat) => {
      const otherName = (userId === chat.buyerId ? chat.sellerName : chat.buyerName).toLowerCase();
      return (
        otherName.includes(query) ||
        chat.listingTitle.toLowerCase().includes(query) ||
        chat.lastMessageText.toLowerCase().includes(query)
      );
    });
  }, [chats, query, userId]);

  const filteredFarmers = useMemo(() => {
    if (!query) return farmerProfiles;
    return farmerProfiles.filter(
      (f) =>
        f.farmerName.toLowerCase().includes(query) ||
        f.locationLabel.toLowerCase().includes(query) ||
        f.sampleListing.titleHi.toLowerCase().includes(query) ||
        f.sampleListing.titleEn.toLowerCase().includes(query)
    );
  }, [farmerProfiles, query]);

  const handleOpenFarmerChat = (farmer: FarmerDirectoryEntry) => {
    if (!userId) {
      onRequireLogin();
      return;
    }
    if (farmer.existingChat) {
      onSelectChat(farmer.existingChat.chatId);
      return;
    }
    setBusyFarmerId(farmer.farmerId);
    onStartChatWithListing(farmer.sampleListing);
    window.setTimeout(() => setBusyFarmerId(null), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Full-Page Header */}
      <div className="bg-white rounded-2xl border border-[#E0E0D8] px-4 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (activeChatId) onSelectChat(null);
              else onBack();
            }}
            className="min-h-[40px] px-3 rounded-xl bg-[#F7F7F5] hover:bg-[#E0E0D8] border border-[#E0E0D8] text-xs sm:text-sm font-bold text-[#161C15] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{activeChatId ? (isEn ? "All Farmers" : "सभी किसान") : isEn ? "Back" : "वापस"}</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-xl font-bold text-[#0B331B] truncate">
                {isEn ? "Farmer Chats & Profiles" : "चैट — सभी किसानों की प्रोफ़ाइल"}
              </h1>
              {unreadTotal > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E65100] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                  {unreadTotal}
                </span>
              )}
            </div>
            <p className="text-xs text-[#535D50] truncate">
              {isEn
                ? "Tap any farmer profile to open direct chat"
                : "किसी भी किसान की प्रोफ़ाइल पर क्लिक करें और सीधी बात शुरू करें"}
            </p>
          </div>
        </div>
      </div>

      {/* Not Logged In Banner */}
      {!userId ? (
        <div className="bg-white rounded-2xl border border-[#E0E0D8] p-8 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#ECFDF3] text-[#14532D] flex items-center justify-center mx-auto">
            <MessageCircle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#161C15]">
            {isEn ? "Sign in to chat with farmers" : "किसानों से चैट करने के लिए लॉगिन करें"}
          </h2>
          <p className="text-xs sm:text-sm text-[#535D50] max-w-md mx-auto">
            {isEn
              ? "After logging in you can view all farmer profiles and chat directly inside the website."
              : "लॉगिन करने के बाद आप सभी किसानों की प्रोफ़ाइल देख सकते हैं और सीधे चैट कर सकते हैं।"}
          </p>
          <button
            type="button"
            onClick={onRequireLogin}
            className="min-h-[44px] px-6 rounded-xl bg-[#14532D] hover:bg-[#0B331B] text-white text-sm font-bold cursor-pointer"
          >
            {isEn ? "Sign In" : "लॉगिन करें"}
          </button>
        </div>
      ) : activeChatId ? (
        /* Active 1-to-1 Full-Page Chat Conversation */
        <ChatPanel
          languageCode={languageCode}
          userId={userId}
          userName={userName}
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={onSelectChat}
          onBrowseListings={onBrowseListings}
          focusActiveOnly
        />
      ) : (
        /* Full-Page Directory: Active Chats + All Farmer Profiles */
        <div className="space-y-5">
          {/* Search box */}
          <div className="flex items-center gap-2 rounded-2xl bg-white border border-[#E0E0D8] px-4 min-h-[48px]">
            <Search className="w-4 h-4 text-[#535D50] shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                isEn
                  ? "Search farmer name, village, or crop..."
                  : "किसान का नाम, गाँव या फसल खोजें..."
              }
              className="flex-1 bg-transparent text-sm text-[#161C15] outline-none"
            />
          </div>

          {/* Section 1: Recent Conversations */}
          {filteredChats.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#0B331B] flex items-center gap-1.5 px-1">
                <MessageCircle className="w-4 h-4 text-[#14532D]" />
                <span>
                  {isEn
                    ? `Your Conversations (${filteredChats.length})`
                    : `आपकी बातचीत (${filteredChats.length})`}
                </span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredChats.map((chat) => {
                  const isBuyer = userId === chat.buyerId;
                  const farmerName = isBuyer ? chat.sellerName : chat.buyerName;
                  const roleLabel = isBuyer
                    ? isEn
                      ? "Seller"
                      : "विक्रेता"
                    : isEn
                    ? "Buyer"
                    : "खरीदार";
                  const unread = isBuyer ? chat.buyerUnreadCount : chat.sellerUnreadCount;
                  return (
                    <button
                      key={chat.chatId}
                      type="button"
                      onClick={() => onSelectChat(chat.chatId)}
                      className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 hover:border-[#14532D] hover:bg-[#ECFDF3]/40 transition-colors cursor-pointer text-left ${
                        unread > 0 ? "border-[#E65100]/60 shadow-xs" : "border-[#E0E0D8]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-full bg-[#14532D] text-white font-bold text-lg flex items-center justify-center shrink-0">
                          {(farmerName || "क").slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm sm:text-base font-bold text-[#161C15] truncate">
                              {farmerName}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#ECFDF3] text-[#14532D] border border-emerald-200 shrink-0">
                              {roleLabel}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[#14532D] truncate">
                            {chat.listingTitle}
                            {chat.listingPrice > 0 ? ` · ₹${formatRupees(chat.listingPrice)}` : ""}
                          </div>
                          <p className="text-xs text-[#535D50] truncate mt-0.5">
                            {chat.lastMessageText ||
                              (isEn ? "Tap to continue chat..." : "बात शुरू करने के लिए खोलें...")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {unread > 0 && (
                          <span className="min-w-[22px] h-5 px-1.5 rounded-full bg-[#E65100] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                            {unread}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#535D50]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 2: All Farmer Profiles Directory */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0B331B] flex items-center gap-1.5 px-1">
              <Users className="w-4 h-4 text-[#14532D]" />
              <span>
                {isEn
                  ? `All Farmer Profiles (${filteredFarmers.length})`
                  : `सभी किसानों की प्रोफ़ाइल (${filteredFarmers.length})`}
              </span>
            </h2>

            {filteredFarmers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E0E0D8] p-8 text-center space-y-2.5">
                <User className="w-10 h-10 text-[#535D50]/40 mx-auto" />
                <p className="text-sm font-bold text-[#161C15]">
                  {query
                    ? isEn
                      ? "No matching farmer found"
                      : "इस नाम से कोई किसान नहीं मिला"
                    : isEn
                    ? "No other farmer profiles visible yet"
                    : "अभी कोई अन्य किसान प्रोफ़ाइल उपलब्ध नहीं है"}
                </p>
                <p className="text-xs text-[#535D50]">
                  {isEn
                    ? "When farmers post ads on the marketplace, their profiles appear here for direct chat."
                    : "जैसे ही किसान विज्ञापन डालेंगे, उनकी प्रोफ़ाइल सीधे चैट करने के लिए यहाँ दिख जाएगी।"}
                </p>
                <button
                  type="button"
                  onClick={onBrowseListings}
                  className="mt-1 min-h-[40px] px-4 rounded-xl bg-[#14532D] hover:bg-[#0B331B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  <span>{isEn ? "Browse Marketplace" : "बाज़ार देखें"}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredFarmers.map((farmer) => {
                  const isBusy = startingChat && busyFarmerId === farmer.farmerId;
                  return (
                    <button
                      key={farmer.farmerId}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOpenFarmerChat(farmer)}
                      className="bg-white rounded-2xl border border-[#E0E0D8] hover:border-[#14532D] hover:shadow-sm p-4 flex flex-col justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-60"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-[#ECFDF3] border border-emerald-200 text-[#14532D] font-bold text-lg flex items-center justify-center shrink-0">
                          {(farmer.farmerName || "क").slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm sm:text-base font-bold text-[#161C15] truncate">
                            {farmer.farmerName}
                          </h3>
                          <div className="text-xs text-[#535D50] flex items-center gap-1 mt-0.5 truncate">
                            <MapPin className="w-3.5 h-3.5 text-[#E65100] shrink-0" />
                            <span className="truncate">{farmer.locationLabel}</span>
                          </div>
                          <div className="text-[11px] font-semibold text-[#14532D] mt-1 truncate">
                            {farmer.listingCount}{" "}
                            {isEn
                              ? farmer.listingCount > 1
                                ? "ads"
                                : "ad"
                              : "विज्ञापन"}
                            {" · "}
                            {isEn
                              ? farmer.sampleListing.titleEn || farmer.sampleListing.titleHi
                              : farmer.sampleListing.titleHi}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#EFEFEA] flex items-center justify-between text-xs font-bold text-[#14532D]">
                        <span className="inline-flex items-center gap-1.5">
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <MessageCircle className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {farmer.existingChat
                              ? isEn
                                ? "Open Chat"
                                : "चैट खोलें"
                              : isEn
                              ? "Start Chat"
                              : "चैट शुरू करें"}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

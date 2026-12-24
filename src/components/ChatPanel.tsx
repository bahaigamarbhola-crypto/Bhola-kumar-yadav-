import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  IndianRupee,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  Sprout,
  Store,
} from "lucide-react";
import {
  markChatAsRead,
  sendChatMessage,
  subscribeToChatMessages,
} from "../lib/chatService";
import type { ChatMessage, ChatThread, LanguageCode } from "../types";
import { formatRupees } from "../utils/fuzzySearch";

interface ChatPanelProps {
  languageCode: LanguageCode;
  userId: string;
  userName: string;
  chats: ChatThread[];
  activeChatId: string | null;
  onSelectChat: (chatId: string | null) => void;
  onBrowseListings: () => void;
  focusActiveOnly?: boolean;
}

function formatChatTime(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  languageCode,
  userId,
  userName,
  chats,
  activeChatId,
  onSelectChat,
  onBrowseListings,
  focusActiveOnly = false,
}) => {
  const isEn = languageCode === "en";
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [showOfferInput, setShowOfferInput] = useState(false);
  const [offerAmount, setOfferAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeChat = useMemo(
    () => chats.find((c) => c.chatId === activeChatId) || null,
    [chats, activeChatId]
  );

  // Subscribe to messages for the active chat & clear unread counter
  useEffect(() => {
    if (!activeChat) {
      setMessages([]);
      setLoadingMsgs(false);
      return;
    }

    setLoadingMsgs(true);
    setSendError("");
    const unsub = subscribeToChatMessages(
      activeChat.chatId,
      (nextMsgs) => {
        setMessages(nextMsgs);
        setLoadingMsgs(false);
      },
      () => {
        setLoadingMsgs(false);
      }
    );

    const unread =
      userId === activeChat.buyerId
        ? activeChat.buyerUnreadCount
        : activeChat.sellerUnreadCount;
    if (unread > 0) {
      void markChatAsRead(activeChat, userId);
    }

    return () => {
      unsub();
    };
  }, [activeChat?.chatId, userId]);

  // Also clear unread count if a new message arrives while the user is actively viewing the thread
  useEffect(() => {
    if (!activeChat) return;
    const unread =
      userId === activeChat.buyerId
        ? activeChat.buyerUnreadCount
        : activeChat.sellerUnreadCount;
    if (unread > 0) {
      void markChatAsRead(activeChat, userId);
    }
  }, [activeChat?.buyerUnreadCount, activeChat?.sellerUnreadCount, activeChat?.chatId, userId]);

  // Auto-scroll to newest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, activeChatId]);

  const handleSend = async (customText?: string, customOffer?: number) => {
    if (!activeChat || sending) return;
    const textToSend = (customText ?? msgText).trim();
    const numericOffer =
      typeof customOffer === "number"
        ? customOffer
        : showOfferInput && Number(offerAmount) > 0
        ? Math.round(Number(offerAmount))
        : 0;

    if (!textToSend && numericOffer <= 0) return;

    const finalText =
      textToSend ||
      (isEn
        ? `I would like to offer ₹${formatRupees(numericOffer)} for this item.`
        : `इस सामान के लिए मेरा ऑफ़र ₹${formatRupees(numericOffer)} है। क्या बात हो सकती है?`);

    setSending(true);
    setSendError("");
    if (customText === undefined) {
      setMsgText("");
      setOfferAmount("");
      setShowOfferInput(false);
    }

    try {
      await sendChatMessage(activeChat, userId, userName, finalText, numericOffer);
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : isEn
          ? "Could not send message. Please try again."
          : "संदेश नहीं भेजा जा सका। कृपया फिर कोशिश करें।"
      );
      if (customText === undefined) setMsgText(textToSend);
    } finally {
      setSending(false);
    }
  };

  const quickReplies = isEn
    ? [
        "Is it still available?",
        "What is your final price?",
        "I want to inspect in person.",
      ]
    : [
        "क्या यह अभी उपलब्ध है?",
        "सही अंतिम भाव क्या होगा?",
        "गाँव आकर देखना चाहता हूँ।",
      ];

  const getOtherParty = (chat: ChatThread) => {
    const isBuyer = userId === chat.buyerId;
    return {
      name: isBuyer ? chat.sellerName : chat.buyerName,
      role: isBuyer
        ? isEn
          ? "Seller"
          : "विक्रेता"
        : isEn
        ? "Buyer"
        : "खरीदार",
      unread: isBuyer ? chat.buyerUnreadCount : chat.sellerUnreadCount,
    };
  };

  if (chats.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E0E0D8] p-8 sm:p-10 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#ECFDF3] text-[#14532D] flex items-center justify-center mx-auto">
          <MessageSquare className="w-7 h-7" />
        </div>
        <h3 className="text-base sm:text-lg font-bold text-[#161C15]">
          {isEn ? "No chats yet" : "अभी कोई चैट शुरू नहीं हुई है"}
        </h3>
        <p className="text-xs sm:text-sm text-[#535D50] max-w-md mx-auto leading-relaxed">
          {isEn
            ? "Open any crop, livestock, or tractor listing and tap 'Chat' to talk directly with the farmer inside the website."
            : "किसी भी फ़सल, गाय-भैंस या ट्रैक्टर विज्ञापन को खोलकर 'चैट करें' दबाएं और सीधे दूसरे किसान से बात करें।"}
        </p>
        <button
          type="button"
          onClick={onBrowseListings}
          className="min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#0B331B] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Store className="w-4 h-4" />
          <span>{isEn ? "Browse Marketplace" : "बाज़ार के विज्ञापन देखें"}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`bg-white rounded-2xl border border-[#E0E0D8] overflow-hidden min-h-[440px] max-h-[640px] ${
        focusActiveOnly ? "flex flex-col" : "grid grid-cols-1 lg:grid-cols-12"
      }`}
    >
      {/* Left Pane: Conversation List */}
      <aside
        className={`${
          focusActiveOnly
            ? "hidden"
            : `lg:col-span-4 border-r border-[#EFEFEA] flex flex-col overflow-hidden ${
                activeChat ? "hidden lg:flex" : "flex"
              }`
        }`}
      >
        <div className="px-4 py-3 border-b border-[#EFEFEA] bg-[#FAFAF8] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0B331B]">
            {isEn ? `All Chats (${chats.length})` : `सभी चैट (${chats.length})`}
          </h3>
        </div>

        <div className="divide-y divide-[#F0F0EA] overflow-y-auto flex-1">
          {chats.map((chat) => {
            const other = getOtherParty(chat);
            const selected = activeChatId === chat.chatId;
            return (
              <button
                key={chat.chatId}
                type="button"
                onClick={() => onSelectChat(chat.chatId)}
                className={`w-full px-4 py-3 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                  selected
                    ? "bg-[#ECFDF3] border-l-4 border-[#14532D]"
                    : "hover:bg-[#F7F7F5] border-l-4 border-transparent"
                }`}
              >
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#E6F4EA] text-[#14532D] flex items-center justify-center shrink-0 font-bold">
                  {chat.listingPhoto ? (
                    <img
                      src={chat.listingPhoto}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(other.name || "क").slice(0, 1).toUpperCase()}</span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#161C15] truncate">
                      {other.name}
                    </span>
                    <span className="text-[10px] text-[#535D50] shrink-0 tabular-nums">
                      {formatChatTime(chat.lastMessageAt)}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#14532D] truncate">
                    {chat.listingTitle}
                    {chat.listingPrice > 0 ? ` · ₹${formatRupees(chat.listingPrice)}` : ""}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-xs text-[#535D50] truncate">
                      {chat.lastMessageText ||
                        (isEn ? "Tap to start chatting..." : "बात शुरू करने के लिए खोलें...")}
                    </p>
                    {other.unread > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E65100] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                        {other.unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Pane: Active Conversation */}
      <section
        className={`${
          focusActiveOnly ? "flex-1 flex flex-col overflow-hidden bg-[#F7F7F5]" : `lg:col-span-8 flex flex-col overflow-hidden bg-[#F7F7F5] ${!activeChat ? "hidden lg:flex" : "flex"}`
        }`}
      >
        {!activeChat ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#535D50] space-y-2">
            <Sprout className="w-10 h-10 text-[#14532D]/40" />
            <p className="text-sm font-semibold text-[#161C15]">
              {isEn ? "Select a chat to view messages" : "बात करने के लिए कोई चैट चुनें"}
            </p>
            <p className="text-xs">
              {isEn
                ? "Your messages sync in real time between buyers and sellers."
                : "आपके सभी संदेश खरीदार व विक्रेता के बीच तुरंत पहुँचते हैं।"}
            </p>
          </div>
        ) : (
          <>
            {/* Conversation Header */}
            {(() => {
              const other = getOtherParty(activeChat);
              return (
                <div className="bg-white border-b border-[#E0E0D8] px-4 py-3 flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectChat(null)}
                    aria-label="Back to farmer names"
                    className={`${
                      focusActiveOnly ? "inline-flex" : "lg:hidden flex"
                    } items-center gap-1 px-2.5 h-9 rounded-xl bg-[#F7F7F5] hover:bg-[#E0E0D8] text-xs font-bold text-[#161C15] cursor-pointer shrink-0`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {focusActiveOnly && (
                      <span>{isEn ? "Farmers" : "सभी किसान"}</span>
                    )}
                  </button>

                  <div className="w-10 h-10 rounded-full bg-[#14532D] text-white font-bold flex items-center justify-center shrink-0">
                    {(other.name || "क").slice(0, 1).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-[#161C15] truncate">
                        {other.name}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#ECFDF3] text-[#14532D] border border-emerald-200 shrink-0">
                        {other.role}
                      </span>
                    </div>
                    <div className="text-xs text-[#535D50] truncate">
                      {activeChat.listingTitle}
                      {activeChat.listingPrice > 0
                        ? ` · ₹${formatRupees(activeChat.listingPrice)}`
                        : ""}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Safety Reminder Strip */}
            <div className="px-4 py-1.5 bg-[#FFF8E1] border-b border-amber-200/70 flex items-center gap-1.5 text-[11px] text-amber-900 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E65100] shrink-0" />
              <span className="truncate">
                {isEn
                  ? "Never send advance UPI/QR payment before seeing the item in person."
                  : "सामान सामने देखे बिना किसी को ऑनलाइन एडवांस / UPI पैसे न भेजें।"}
              </span>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[260px]">
              {loadingMsgs ? (
                <div className="flex items-center justify-center py-10 text-sm text-[#535D50] gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#14532D]" />
                  <span>{isEn ? "Loading messages..." : "संदेश लोड हो रहे हैं..."}</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <p className="text-xs sm:text-sm font-semibold text-[#161C15]">
                    {isEn ? "Say hello to start negotiating!" : "नमस्ते लिखकर बातचीत शुरू करें!"}
                  </p>
                  <p className="text-xs text-[#535D50]">
                    {isEn
                      ? "Tap any quick message below or write your own."
                      : "नीचे दिए गए त्वरित संदेश दबाएं या अपना सवाल लिखें।"}
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderId === userId;
                  return (
                    <div
                      key={msg.messageId}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                          mine
                            ? "bg-[#14532D] text-white rounded-br-sm"
                            : "bg-white text-[#161C15] border border-[#E0E0D8] rounded-bl-sm"
                        }`}
                      >
                        {msg.offerPrice > 0 && (
                          <div
                            className={`text-[11px] font-bold mb-1 inline-flex items-center gap-0.5 px-2 py-0.5 rounded ${
                              mine
                                ? "bg-white/15 text-[#FCD34D]"
                                : "bg-[#FFF3E0] text-[#E65100]"
                            }`}
                          >
                            <IndianRupee className="w-3 h-3" />
                            <span className="tabular-nums">
                              {formatRupees(msg.offerPrice)} {isEn ? "Offer" : "ऑफ़र"}
                            </span>
                          </div>
                        )}
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                        <div
                          className={`text-[10px] mt-1 tabular-nums text-right ${
                            mine ? "text-white/75" : "text-[#535D50]"
                          }`}
                        >
                          {formatChatTime(msg.createdAt)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Quick Reply Chips */}
            <div className="px-3 pt-2 pb-1 bg-white border-t border-[#E0E0D8] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {quickReplies.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSend(qr)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F7F7F5] hover:bg-[#ECFDF3] border border-[#E0E0D8] hover:border-[#14532D]/40 text-[11px] font-semibold text-[#161C15] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {qr}
                </button>
              ))}
            </div>

            {/* Optional Offer Input */}
            {showOfferInput && (
              <div className="px-3 py-2 bg-[#FFF8F1] border-t border-[#FFE0B2] flex items-center gap-2 shrink-0">
                <IndianRupee className="w-4 h-4 text-[#E65100] shrink-0" />
                <input
                  type="number"
                  min="1"
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                  placeholder={isEn ? "Enter your offer price (₹)" : "अपना भाव (₹) लिखें"}
                  className="flex-1 bg-white border border-[#E65100]/40 rounded-lg px-3 py-1.5 text-sm font-semibold tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowOfferInput(false);
                    setOfferAmount("");
                  }}
                  className="text-xs font-semibold text-[#535D50] hover:text-[#161C15] cursor-pointer px-2"
                >
                  {isEn ? "Cancel" : "हटाएं"}
                </button>
              </div>
            )}

            {sendError && (
              <div className="px-4 py-1.5 bg-red-50 text-red-700 text-xs border-t border-red-200 shrink-0">
                {sendError}
              </div>
            )}

            {/* Message Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="p-3 bg-white border-t border-[#EFEFEA] flex items-center gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={() => setShowOfferInput((prev) => !prev)}
                aria-label={isEn ? "Make price offer" : "भाव लगाएं"}
                title={isEn ? "Send ₹ offer" : "₹ भाव ऑफ़र भेजें"}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  showOfferInput
                    ? "bg-[#E65100] text-white border-[#E65100]"
                    : "bg-[#FFF3E0] text-[#E65100] border-[#FFE0B2] hover:bg-[#FFE0B2]"
                }`}
              >
                <IndianRupee className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                maxLength={1000}
                placeholder={
                  showOfferInput
                    ? isEn
                      ? "Add a short note (optional)..."
                      : "भाव के साथ संदेश लिखें (वैकल्पिक)..."
                    : isEn
                    ? "Write a message..."
                    : "संदेश लिखें..."
                }
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D4D4CC] bg-[#F7F7F5] focus:bg-white focus:border-[#14532D] text-sm outline-none"
              />

              <button
                type="submit"
                disabled={sending || (!msgText.trim() && !(showOfferInput && Number(offerAmount) > 0))}
                className="min-h-[42px] px-4 rounded-xl bg-[#14532D] hover:bg-[#0B331B] disabled:opacity-50 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">{isEn ? "Send" : "भेजें"}</span>
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
};

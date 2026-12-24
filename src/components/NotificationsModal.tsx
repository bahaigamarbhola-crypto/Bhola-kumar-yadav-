import React, { useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CloudRain,
  Loader2,
  Megaphone,
  Send,
  ShieldCheck,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  deleteAdminNotification,
  sendAdminNotification,
} from "../lib/notificationsService";
import type { AdminNotification, LanguageCode, NotificationCategory } from "../types";

interface NotificationsModalProps {
  languageCode: LanguageCode;
  notifications: AdminNotification[];
  readIds: Set<string>;
  isAdmin: boolean;
  adminSenderName: string;
  onMarkAllRead: () => void;
  onClose: () => void;
}

function formatNotifTime(ts: number, isEn: boolean): string {
  if (!ts) return "";
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return isEn ? "Just now" : "अभी";
  if (diffMin < 60) return isEn ? `${diffMin}m ago` : `${diffMin} मि. पहले`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isEn ? `${diffHr}h ago` : `${diffHr} घंटे पहले`;
  return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

const CATEGORY_META: Record<
  NotificationCategory,
  { hi: string; en: string; Icon: React.FC<{ className?: string }>; cls: string }
> = {
  INFO: {
    hi: "सामान्य सूचना",
    en: "Notice",
    Icon: Megaphone,
    cls: "bg-[#ECFDF3] text-[#14532D] border-emerald-200",
  },
  MANDI: {
    hi: "मंडी भाव",
    en: "Mandi Update",
    Icon: TrendingUp,
    cls: "bg-[#E3F2FD] text-[#1565C0] border-blue-200",
  },
  WEATHER: {
    hi: "मौसम अपडेट",
    en: "Weather",
    Icon: CloudRain,
    cls: "bg-[#E0F2F1] text-[#00695C] border-teal-200",
  },
  ALERT: {
    hi: "ज़रूरी सूचना",
    en: "Important",
    Icon: AlertTriangle,
    cls: "bg-[#FFF3E0] text-[#E65100] border-orange-200",
  },
};

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  languageCode,
  notifications,
  readIds,
  isAdmin,
  adminSenderName,
  onMarkAllRead,
  onClose,
}) => {
  const isEn = languageCode === "en";

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<NotificationCategory>("INFO");
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!title.trim() || !message.trim()) {
      setErrorMsg(
        isEn
          ? "Please enter both notification title and message."
          : "कृपया नोटिफिकेशन का शीर्षक और संदेश दोनों लिखें।"
      );
      return;
    }

    setSending(true);
    try {
      await sendAdminNotification({
        title: title.trim(),
        message: message.trim(),
        category,
        senderName: adminSenderName || "Smart Kisan Bazaar Admin",
      });
      setTitle("");
      setMessage("");
      setCategory("INFO");
      setSuccessMsg(
        isEn
          ? "Notification sent to all farmers!"
          : "नोटिफिकेशन सभी किसानों को सफलतापूर्वक भेज दिया गया!"
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
          ? "Could not send notification."
          : "नोटिफिकेशन नहीं भेजा जा सका।"
      );
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setErrorMsg("");
    try {
      await deleteAdminNotification(id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
          ? "Could not delete notification."
          : "नोटिफिकेशन हटाने में समस्या आई।"
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Notifications" : "नोटिफिकेशन"}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl border border-[#E0E0D8] shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B331B] to-[#14532D] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-[#FCD34D]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold leading-tight truncate">
                {isEn ? "Notifications" : "नोटिफिकेशन व सूचनाएँ"}
              </h2>
              <p className="text-[11px] text-white/80 truncate">
                {isAdmin
                  ? isEn
                    ? "Admin mode: send updates to all farmers"
                    : "एडमिन मोड: सभी किसानों को तुरंत सूचना भेजें"
                  : isEn
                  ? "Important updates from Smart Kisan Bazaar"
                  : "स्मार्ट किसान बाज़ार की ताज़ा व ज़रूरी सूचनाएँ"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                title={isEn ? "Mark all read" : "सभी पढ़ा मानें"}
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isEn ? "Read all" : "सभी पढ़ें"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F7F7F5]">
          {/* Admin Broadcast Composer — STRICTLY Admin only */}
          {isAdmin && (
            <form
              onSubmit={handleSend}
              className="bg-white rounded-2xl border-2 border-[#14532D]/30 p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B331B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#14532D]" />
                  <span>
                    {isEn ? "Send Admin Notification" : "नया नोटिफिकेशन भेजें (Admin)"}
                  </span>
                </h3>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["INFO", "MANDI", "WEATHER", "ALERT"] as NotificationCategory[]).map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#14532D] text-white border-[#14532D]"
                          : "bg-[#F7F7F5] text-[#161C15] border-[#D4D4CC] hover:border-[#14532D]"
                      }`}
                    >
                      {isEn ? meta.en : meta.hi}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isEn
                    ? "Title (e.g. Today's wheat rate increased)"
                    : "शीर्षक लिखें (जैसे: आज गेहूँ का भाव बढ़ा)"
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4CC] focus:border-[#14532D] text-sm font-semibold outline-none bg-[#FAFAF8] focus:bg-white"
              />

              <textarea
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isEn
                    ? "Write the full announcement for all farmers..."
                    : "सभी किसानों के लिए पूरा संदेश लिखें..."
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4CC] focus:border-[#14532D] text-sm outline-none bg-[#FAFAF8] focus:bg-white"
              />

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="rounded-xl bg-[#ECFDF3] border border-emerald-200 px-3 py-2 text-xs text-[#14532D] font-semibold">
                  {successMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={sending || !title.trim() || !message.trim()}
                className="w-full min-h-[44px] rounded-xl bg-[#E65100] hover:bg-[#CC4700] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {sending
                    ? isEn
                      ? "Sending..."
                      : "भेजा जा रहा है..."
                    : isEn
                    ? "Send to All Farmers"
                    : "सभी किसानों को भेजें"}
                </span>
              </button>
            </form>
          )}

          {/* Error banner for non-composer actions */}
          {!isAdmin && errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Notifications List */}
          {notifications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E0E0D8] p-8 text-center space-y-2">
              <Bell className="w-9 h-9 text-[#535D50]/40 mx-auto" />
              <p className="text-sm font-bold text-[#161C15]">
                {isEn ? "No notifications yet" : "अभी कोई नया नोटिफिकेशन नहीं है"}
              </p>
              <p className="text-xs text-[#535D50]">
                {isEn
                  ? "Updates from admin about mandi rates, weather, and alerts will appear here."
                  : "एडमिन द्वारा भेजी गई मंडी भाव, मौसम और ज़रूरी सूचनाएँ यहाँ दिखेंगी।"}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((item) => {
                const meta = CATEGORY_META[item.category] || CATEGORY_META.INFO;
                const Icon = meta.Icon;
                const isUnread = !readIds.has(item.notificationId);
                return (
                  <article
                    key={item.notificationId}
                    className={`bg-white rounded-2xl border p-4 space-y-1.5 transition-colors ${
                      isUnread
                        ? "border-[#E65100]/55 shadow-xs"
                        : "border-[#E0E0D8]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${meta.cls}`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span>{isEn ? meta.en : meta.hi}</span>
                        </span>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#E65100] shrink-0" />
                        )}
                        <span className="text-[11px] text-[#535D50] tabular-nums">
                          {formatNotifTime(item.createdAt, isEn)}
                        </span>
                      </div>

                      {isAdmin && (
                        <button
                          type="button"
                          disabled={deletingId === item.notificationId}
                          onClick={() => void handleDelete(item.notificationId)}
                          aria-label={isEn ? "Delete notification" : "नोटिफिकेशन हटाएं"}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          {deletingId === item.notificationId ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>

                    <h4 className="text-sm sm:text-[15px] font-bold text-[#161C15] leading-snug">
                      {item.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#3F4A3C] leading-relaxed whitespace-pre-line">
                      {item.message}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

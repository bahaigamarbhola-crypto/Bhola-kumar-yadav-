import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType, toMillis } from "./firebase";
import type { AdminNotification, NotificationCategory } from "../types";

export const ADMIN_EMAILS = ["yji52953@gmail.com", "bahaigamarbhola@gmail.com"] as const;

export function isAdminUser(email?: string | null, emailVerified?: boolean | null): boolean {
  if (!email || !emailVerified) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

function sanitizeId(raw: string, maxLen = 128): string {
  return String(raw || "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, maxLen);
}

function clampStr(val: string | undefined | null, maxLen: number, fallback = ""): string {
  const cleaned = String(val ?? "").trim();
  const resolved = cleaned.length > 0 ? cleaned : fallback;
  return resolved.slice(0, maxLen);
}

function normalizeNotification(id: string, raw: Record<string, unknown>): AdminNotification {
  const cat = raw.category;
  const safeCat: NotificationCategory =
    cat === "INFO" || cat === "MANDI" || cat === "WEATHER" || cat === "ALERT" ? cat : "INFO";

  return {
    notificationId: String(raw.notificationId || id),
    title: String(raw.title || ""),
    message: String(raw.message || ""),
    category: safeCat,
    senderName: String(raw.senderName || "Smart Kisan Bazaar Admin"),
    senderUid: String(raw.senderUid || ""),
    createdAt: toMillis(raw.createdAt),
  };
}

/**
 * Real-time listener for public admin broadcast notifications.
 * Uses `where("category", "in", ...)` to match the hardened Firestore list rule cleanly.
 */
export function subscribeToNotifications(
  onUpdate: (items: AdminNotification[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, "notifications"),
    where("category", "in", ["INFO", "MANDI", "WEATHER", "ALERT"]),
    orderBy("createdAt", "desc"),
    limit(40)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: AdminNotification[] = [];
      snap.forEach((docSnap) => {
        items.push(normalizeNotification(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(items);
    },
    (error) => {
      // Fallback query without orderBy in case composite index isn't ready yet
      console.warn("Notifications primary query warning, trying fallback:", error);
      const fallbackQ = query(
        collection(db, "notifications"),
        where("category", "in", ["INFO", "MANDI", "WEATHER", "ALERT"]),
        limit(40)
      );
      onSnapshot(
        fallbackQ,
        (snap) => {
          const items: AdminNotification[] = [];
          snap.forEach((docSnap) => {
            items.push(normalizeNotification(docSnap.id, docSnap.data() as Record<string, unknown>));
          });
          items.sort((a, b) => b.createdAt - a.createdAt);
          onUpdate(items);
        },
        (fbErr) => {
          if (onError) onError(fbErr);
        }
      );
    }
  );
}

export async function sendAdminNotification(input: {
  title: string;
  message: string;
  category: NotificationCategory;
  senderName?: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !isAdminUser(user.email, user.emailVerified)) {
    throw new Error("केवल एडमिन ही सभी किसानों को नोटिफिकेशन भेज सकते हैं।");
  }

  const notificationId = sanitizeId(`notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `notifications/${notificationId}`;

  try {
    await setDoc(doc(db, "notifications", notificationId), {
      notificationId,
      title: clampStr(input.title, 120, "जरूरी सूचना"),
      message: clampStr(input.message, 1000, ""),
      category: input.category,
      senderName: clampStr(input.senderName, 80, "Smart Kisan Bazaar Admin"),
      senderUid: sanitizeId(user.uid, 128),
      createdAt: serverTimestamp(),
    });
    return notificationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAdminNotification(notificationId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAdminUser(user.email, user.emailVerified)) {
    throw new Error("केवल एडमिन ही नोटिफिकेशन हटा सकते हैं।");
  }

  const safeId = sanitizeId(notificationId);
  const path = `notifications/${safeId}`;
  try {
    await deleteDoc(doc(db, "notifications", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const READ_STORAGE_PREFIX = "kisan_bazaar_read_notifs_";

export function getReadNotificationIds(userId?: string | null): Set<string> {
  try {
    const key = `${READ_STORAGE_PREFIX}${userId || "guest"}`;
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.map(String));
  } catch {
    // ignore storage errors
  }
  return new Set();
}

export function saveReadNotificationIds(ids: Set<string>, userId?: string | null): void {
  try {
    const key = `${READ_STORAGE_PREFIX}${userId || "guest"}`;
    localStorage.setItem(key, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // ignore storage errors
  }
}

import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType, toMillis } from "./firebase";
import type { ChatMessage, ChatThread, Listing } from "../types";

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

function safeRemotePhotoUrl(raw: string | undefined | null): string {
  const val = String(raw ?? "").trim();
  if ((val.startsWith("https://") || val.startsWith("http://")) && val.length <= 400) {
    return val;
  }
  // Never store giant base64 strings inside chat summary docs
  return "";
}

/**
 * Deterministic ID strictly matching ^[a-zA-Z0-9_\-]+$ and <= 128 chars.
 */
export function buildChatId(listingId: string, uidA: string, uidB: string): string {
  const cleanListing = sanitizeId(listingId, 44);
  const [first, second] = [sanitizeId(uidA, 36), sanitizeId(uidB, 36)].sort();
  return `${cleanListing}_${first}_${second}`.slice(0, 128);
}

function normalizeChatThread(id: string, raw: Record<string, unknown>): ChatThread {
  return {
    chatId: String(raw.chatId || id),
    buyerId: String(raw.buyerId || ""),
    sellerId: String(raw.sellerId || ""),
    buyerName: String(raw.buyerName || "किसान खरीदार"),
    sellerName: String(raw.sellerName || "किसान विक्रेता"),
    listingId: String(raw.listingId || ""),
    listingTitle: String(raw.listingTitle || "कृषि विज्ञापन"),
    listingPrice: Number(raw.listingPrice) || 0,
    listingPhoto: String(raw.listingPhoto || ""),
    lastMessageText: String(raw.lastMessageText || ""),
    lastMessageSenderId: String(raw.lastMessageSenderId || ""),
    lastMessageAt: toMillis(raw.lastMessageAt ?? raw.updatedAt ?? raw.createdAt),
    buyerUnreadCount: Math.max(0, Number(raw.buyerUnreadCount) || 0),
    sellerUnreadCount: Math.max(0, Number(raw.sellerUnreadCount) || 0),
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt ?? raw.createdAt),
  };
}

function normalizeChatMessage(id: string, raw: Record<string, unknown>): ChatMessage {
  return {
    messageId: String(raw.messageId || id),
    chatId: String(raw.chatId || ""),
    senderId: String(raw.senderId || ""),
    senderName: String(raw.senderName || "किसान"),
    text: String(raw.text || ""),
    offerPrice: Math.max(0, Math.round(Number(raw.offerPrice) || 0)),
    createdAt: toMillis(raw.createdAt),
  };
}

/**
 * Ensures a 1-to-1 chat thread exists for a buyer and seller on a specific listing.
 * Returns the deterministic chatId.
 */
export async function ensureListingChat(
  listing: Listing,
  buyerId: string,
  buyerName: string
): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== buyerId) {
    throw new Error("Please sign in first to start a chat.");
  }
  const sellerId = sanitizeId(listing.userId, 128);
  const cleanBuyerId = sanitizeId(buyerId, 128);
  const cleanListingId = sanitizeId(listing.listingId, 128);

  if (!sellerId || !cleanBuyerId || !cleanListingId) {
    throw new Error("Listing seller details are missing.");
  }
  if (sellerId === cleanBuyerId) {
    throw new Error("You cannot start a chat with yourself.");
  }

  const chatId = buildChatId(cleanListingId, cleanBuyerId, sellerId);
  const chatRef = doc(db, "chats", chatId);
  const path = `chats/${chatId}`;

  // 1. Check if thread already exists (if doc doesn't exist yet, proceed to create)
  try {
    const existingSnap = await getDoc(chatRef);
    if (existingSnap.exists()) {
      return chatId;
    }
  } catch (error) {
    // Only fail loudly for non-permission errors; otherwise attempt create below
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.toLowerCase().includes("permission")) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  // 2. Create new chat thread strictly matching firestore.rules schema
  try {
    const safePrice = Math.min(100000000, Math.max(0, Math.round(Number(listing.priceRupees) || 0)));
    await setDoc(chatRef, {
      chatId,
      buyerId: cleanBuyerId,
      sellerId,
      buyerName: clampStr(buyerName, 80, "किसान भाई"),
      sellerName: clampStr(listing.sellerName, 80, "किसान विक्रेता"),
      listingId: cleanListingId,
      listingTitle: clampStr(listing.titleHi || listing.titleEn, 160, "कृषि उत्पाद"),
      listingPrice: safePrice,
      listingPhoto: safeRemotePhotoUrl(listing.photoUris?.[0]),
      lastMessageText: "",
      lastMessageSenderId: "",
      lastMessageAt: serverTimestamp(),
      buyerUnreadCount: 0,
      sellerUnreadCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Ensures a buyer <-> seller chat thread exists AND immediately sends an initial message / offer.
 * Returns the deterministic chatId.
 */
export async function ensureChatAndSendMessage(
  listing: Listing,
  buyerId: string,
  buyerName: string,
  text: string,
  offerPrice = 0
): Promise<string> {
  const chatId = await ensureListingChat(listing, buyerId, buyerName);
  const sellerId = sanitizeId(listing.userId, 128);
  const cleanBuyerId = sanitizeId(buyerId, 128);

  let thread: ChatThread = {
    chatId,
    buyerId: cleanBuyerId,
    sellerId,
    buyerName: clampStr(buyerName, 80, "किसान भाई"),
    sellerName: clampStr(listing.sellerName, 80, "किसान विक्रेता"),
    listingId: sanitizeId(listing.listingId, 128),
    listingTitle: clampStr(listing.titleHi || listing.titleEn, 160, "कृषि उत्पाद"),
    listingPrice: Math.min(100000000, Math.max(0, Math.round(Number(listing.priceRupees) || 0))),
    listingPhoto: safeRemotePhotoUrl(listing.photoUris?.[0]),
    lastMessageText: "",
    lastMessageSenderId: "",
    lastMessageAt: Date.now(),
    buyerUnreadCount: 0,
    sellerUnreadCount: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  try {
    const snap = await getDoc(doc(db, "chats", chatId));
    if (snap.exists()) {
      thread = normalizeChatThread(snap.id, snap.data() as Record<string, unknown>);
    }
  } catch {
    // Fallback to deterministic thread object above
  }

  await sendChatMessage(thread, cleanBuyerId, buyerName, text, offerPrice);
  return chatId;
}

/**
 * Atomically writes a new chat message AND updates the parent thread summary + unread counter.
 * Enforces Firestore rules atomicity guarantee (`getAfter` on parent chat doc).
 */
export async function sendChatMessage(
  chat: ChatThread,
  senderId: string,
  senderName: string,
  text: string,
  offerPrice = 0
): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== senderId) {
    throw new Error("Please sign in to send a message.");
  }
  const cleanText = clampStr(text, 1000);
  if (!cleanText) {
    throw new Error("Message cannot be empty.");
  }

  const safeOffer = Math.min(100000000, Math.max(0, Math.round(Number(offerPrice) || 0)));
  const messageId = sanitizeId(`msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, 128);
  const chatRef = doc(db, "chats", chat.chatId);
  const msgRef = doc(db, "chats", chat.chatId, "messages", messageId);
  const path = `chats/${chat.chatId}/messages/${messageId}`;

  const isBuyerSender = senderId === chat.buyerId;
  const summaryText =
    safeOffer > 0
      ? clampStr(`₹${safeOffer.toLocaleString("en-IN")} ऑफ़र: ${cleanText}`, 500)
      : clampStr(cleanText, 500);

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      messageId,
      chatId: chat.chatId,
      senderId,
      senderName: clampStr(senderName, 80, "किसान भाई"),
      text: cleanText,
      offerPrice: safeOffer,
      createdAt: serverTimestamp(),
    });
    batch.update(chatRef, {
      lastMessageText: summaryText,
      lastMessageSenderId: senderId,
      lastMessageAt: serverTimestamp(),
      buyerUnreadCount: isBuyerSender ? 0 : increment(1),
      sellerUnreadCount: isBuyerSender ? increment(1) : 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return messageId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markChatAsRead(chat: ChatThread, userId: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== userId) return;
  const isBuyer = userId === chat.buyerId;
  const isSeller = userId === chat.sellerId;
  if (!isBuyer && !isSeller) return;
  if (isBuyer && chat.buyerUnreadCount === 0) return;
  if (isSeller && chat.sellerUnreadCount === 0) return;

  const chatRef = doc(db, "chats", chat.chatId);
  const path = `chats/${chat.chatId}`;
  try {
    await updateDoc(chatRef, {
      ...(isBuyer ? { buyerUnreadCount: 0 } : { sellerUnreadCount: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal read receipt update failure
    console.warn("Could not mark chat as read:", path);
  }
}

/**
 * Subscribes in real time to all chats where userId is either buyerId or sellerId.
 * Uses 2 bounded queries merged in memory (no composite index required).
 */
export function subscribeToMyChats(
  userId: string,
  onUpdate: (chats: ChatThread[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!userId || !auth.currentUser || auth.currentUser.uid !== userId) {
    onUpdate([]);
    return () => {};
  }

  const buyerMap = new Map<string, ChatThread>();
  const sellerMap = new Map<string, ChatThread>();

  const emitMerged = () => {
    const combined = new Map<string, ChatThread>();
    buyerMap.forEach((v, k) => combined.set(k, v));
    sellerMap.forEach((v, k) => combined.set(k, v));
    const list = Array.from(combined.values()).sort(
      (a, b) => (b.lastMessageAt || b.updatedAt) - (a.lastMessageAt || a.updatedAt)
    );
    onUpdate(list);
  };

  const buyerQuery = query(
    collection(db, "chats"),
    where("buyerId", "==", userId),
    limit(40)
  );
  const sellerQuery = query(
    collection(db, "chats"),
    where("sellerId", "==", userId),
    limit(40)
  );

  const unsubBuyer = onSnapshot(
    buyerQuery,
    (snap) => {
      buyerMap.clear();
      snap.forEach((docSnap) => {
        buyerMap.set(docSnap.id, normalizeChatThread(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      emitMerged();
    },
    (error) => {
      if (onError) onError(error);
      else console.warn("Buyer chats listener warning:", error);
    }
  );

  const unsubSeller = onSnapshot(
    sellerQuery,
    (snap) => {
      sellerMap.clear();
      snap.forEach((docSnap) => {
        sellerMap.set(docSnap.id, normalizeChatThread(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      emitMerged();
    },
    (error) => {
      if (onError) onError(error);
      else console.warn("Seller chats listener warning:", error);
    }
  );

  return () => {
    unsubBuyer();
    unsubSeller();
  };
}

/**
 * Subscribes in real time to messages inside a single chat thread.
 */
export function subscribeToChatMessages(
  chatId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanId = sanitizeId(chatId, 128);
  if (!cleanId || !auth.currentUser) {
    onUpdate([]);
    return () => {};
  }

  const msgsQuery = query(
    collection(db, "chats", cleanId, "messages"),
    orderBy("createdAt", "asc"),
    limit(120)
  );

  return onSnapshot(
    msgsQuery,
    (snap) => {
      const list: ChatMessage[] = [];
      snap.forEach((docSnap) => {
        list.push(normalizeChatMessage(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      else console.warn("Chat messages listener warning:", error);
    }
  );
}

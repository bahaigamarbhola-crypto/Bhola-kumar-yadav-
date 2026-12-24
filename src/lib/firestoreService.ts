import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType, toMillis } from "./firebase";
import { isListingExpired } from "../utils/fuzzySearch";
import { sanitizeVideoUrl } from "../utils/videoUrl";
import type {
  CategoryId,
  DoctorLog,
  DoctorTargetType,
  LanguageCode,
  Listing,
  ModeId,
  ModerationStatus,
  UserProfile,
} from "../types";

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
}

function clampStr(val: string | undefined | null, maxLen: number, fallback = ""): string {
  const cleaned = String(val ?? "").trim();
  const resolved = cleaned.length > 0 ? cleaned : fallback;
  return resolved.slice(0, maxLen);
}

function sanitizePhoneDigits(raw: string | undefined | null, fallback = "0000000000"): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length >= 10) return digits.slice(-10);
  if (digits.length > 0) return digits.slice(0, 15);
  return fallback;
}

function clampLat(lat: number | null | undefined, fallback = 26.995): number {
  if (typeof lat === "number" && Number.isFinite(lat) && lat >= -90 && lat <= 90) {
    return lat;
  }
  return fallback;
}

function clampLng(lng: number | null | undefined, fallback = 80.892): number {
  if (typeof lng === "number" && Number.isFinite(lng) && lng >= -180 && lng <= 180) {
    return lng;
  }
  return fallback;
}

function drawableKeyForCategory(categoryId: CategoryId): string {
  switch (categoryId) {
    case "MACHINERY":
      return "img_tractor_sample";
    case "LIVESTOCK":
      return "img_livestock_cow";
    case "SEEDS":
      return "img_seeds_fertilizer";
    default:
      return "img_crop_wheat";
  }
}

function normalizeListing(
  id: string,
  raw: Record<string, unknown>,
  fallbackUserId = ""
): Listing {
  const cat = raw.categoryId as CategoryId;
  const safeCat: CategoryId =
    cat === "CROPS" || cat === "LIVESTOCK" || cat === "MACHINERY" || cat === "LAND" || cat === "SEEDS"
      ? cat
      : "CROPS";
  const safeMode: ModeId = raw.modeId === "RENT" ? "RENT" : "SELL";
  const mod = raw.moderationStatus as ModerationStatus;
  const safeMod: ModerationStatus =
    mod === "APPROVED" || mod === "PENDING" || mod === "REJECTED" ? mod : "APPROVED";

  return {
    listingId: id,
    userId: String(raw.userId || fallbackUserId || ""),
    titleHi: String(raw.titleHi || raw.titleEn || ""),
    titleEn: String(raw.titleEn || raw.titleHi || ""),
    categoryId: safeCat,
    modeId: safeMode,
    priceRupees: Number(raw.priceRupees) || 0,
    priceUnitHi: String(raw.priceUnitHi || ""),
    quantityHi: String(raw.quantityHi || ""),
    descriptionHi: String(raw.descriptionHi || ""),
    sellerName: String(raw.sellerName || ""),
    phone: String(raw.phone || ""),
    state: String(raw.state || ""),
    district: String(raw.district || ""),
    block: String(raw.block || ""),
    panchayat: String(raw.panchayat || ""),
    village: String(raw.village || ""),
    latitude: typeof raw.latitude === "number" ? raw.latitude : null,
    longitude: typeof raw.longitude === "number" ? raw.longitude : null,
    drawableKey: typeof raw.drawableKey === "string" ? raw.drawableKey : drawableKeyForCategory(safeCat),
    photoUris: Array.isArray(raw.photoUris) ? raw.photoUris.map(String) : [],
    videoUrl: typeof raw.videoUrl === "string" ? sanitizeVideoUrl(raw.videoUrl) : "",
    isUserCreated: true,
    sold: Boolean(raw.sold),
    moderationStatus: safeMod,
    moderationReason: String(raw.moderationReason || ""),
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt ?? raw.createdAt),
  };
}

function normalizeUserProfile(userId: string, raw: Record<string, unknown>): UserProfile {
  const lang = raw.languageCode;
  const languageCode: LanguageCode =
    lang === "en" || lang === "te" || lang === "mr" || lang === "hi" ? lang : "hi";
  return {
    userId: String(raw.userId || userId),
    farmerName: String(raw.farmerName || "किसान भाई"),
    phone: String(raw.phone || ""),
    languageCode,
    state: String(raw.state || ""),
    district: String(raw.district || ""),
    block: String(raw.block || ""),
    panchayat: String(raw.panchayat || ""),
    village: String(raw.village || ""),
    latitude: typeof raw.latitude === "number" ? raw.latitude : null,
    longitude: typeof raw.longitude === "number" ? raw.longitude : null,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt ?? raw.createdAt),
  };
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const path = `users/${userId}`;
  try {
    const snap = await getDoc(doc(db, "users", userId));
    if (!snap.exists()) return null;
    return normalizeUserProfile(userId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Matches exact Firestore rules on /users/{userId}:
 * - create: exact 13 keys, serverTimestamp() for createdAt & updatedAt, non-empty strings (1..80)
 * - update: only mutable 11 keys, never changes userId/createdAt
 */
export async function saveUserProfile(
  profile: Omit<UserProfile, "createdAt" | "updatedAt">,
  isNewHint?: boolean
): Promise<void> {
  const path = `users/${profile.userId}`;
  try {
    const docRef = doc(db, "users", profile.userId);
    const existsAlready =
      typeof isNewHint === "boolean" ? !isNewHint : (await getDoc(docRef)).exists();

    const safeState = clampStr(profile.state, 80, "उत्तर प्रदेश");
    const safeDistrict = clampStr(profile.district, 80, "लखनऊ");
    const safeVillage = clampStr(profile.village, 80, safeDistrict);
    const safeBlock = clampStr(profile.block, 80, safeDistrict);
    const safePanchayat = clampStr(profile.panchayat, 80, safeVillage);
    const safeLang: LanguageCode =
      profile.languageCode === "en" ||
      profile.languageCode === "te" ||
      profile.languageCode === "mr" ||
      profile.languageCode === "hi"
        ? profile.languageCode
        : "hi";

    const mutableFields = {
      farmerName: clampStr(profile.farmerName, 80, "किसान भाई"),
      phone: String(profile.phone ?? "").replace(/\D/g, "").slice(0, 15),
      languageCode: safeLang,
      state: safeState,
      district: safeDistrict,
      block: safeBlock,
      panchayat: safePanchayat,
      village: safeVillage,
      latitude: clampLat(profile.latitude),
      longitude: clampLng(profile.longitude),
      updatedAt: serverTimestamp(),
    };

    if (existsAlready) {
      await updateDoc(docRef, mutableFields);
    } else {
      await setDoc(docRef, {
        userId: profile.userId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Loads ONLY real Firestore marketplace listings across all farmers:
 * 1) Public collectionGroup("listings") restricted by Firestore rules to APPROVED & unsold items.
 * 2) Merges signed-in user's own active APPROVED listings (deduplicated by listingId).
 * No demo/sample ads are injected.
 */
export async function fetchApprovedListings(currentUserId?: string): Promise<Listing[]> {
  const byId = new Map<string, Listing>();

  try {
    const publicQuery = query(
      collectionGroup(db, "listings"),
      where("moderationStatus", "==", "APPROVED"),
      where("sold", "==", false),
      limit(100)
    );
    const snap = await getDocs(publicQuery);
    snap.forEach((docSnap) => {
      const normalized = normalizeListing(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (!isListingExpired(normalized)) {
        byId.set(normalized.listingId, normalized);
      }
    });
  } catch (error) {
    console.warn("Public marketplace query unavailable yet (check Firestore index):", error);
  }

  if (currentUserId) {
    try {
      const mine = await fetchMyListings(currentUserId);
      for (const item of mine) {
        if (item.moderationStatus === "APPROVED" && !item.sold && !isListingExpired(item)) {
          byId.set(item.listingId, item);
        }
      }
    } catch (error) {
      console.warn("Could not load current user's listings:", error);
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export async function fetchMyListings(userId: string): Promise<Listing[]> {
  if (!userId || !auth.currentUser || auth.currentUser.uid !== userId) return [];
  const path = `users/${userId}/listings`;
  try {
    const q = query(
      collection(db, "users", userId, "listings"),
      where("userId", "==", userId),
      limit(80)
    );
    const snap = await getDocs(q);
    const list: Listing[] = [];
    snap.forEach((docSnap) => {
      list.push(normalizeListing(docSnap.id, docSnap.data() as Record<string, unknown>, userId));
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateListingInput {
  userId: string;
  titleHi: string;
  titleEn: string;
  categoryId: CategoryId;
  modeId: ModeId;
  priceRupees: number;
  priceUnitHi: string;
  quantityHi: string;
  descriptionHi: string;
  sellerName: string;
  phone: string;
  state: string;
  district: string;
  block: string;
  panchayat: string;
  village: string;
  latitude: number | null;
  longitude: number | null;
  photoUris: string[];
  videoUrl?: string;
  moderationStatus: ModerationStatus;
  moderationReason: string;
}

/**
 * Matches exact Firestore rules on /users/{userId}/listings/{listingId}:
 * - Valid ID matching ^[a-zA-Z0-9_-]+$
 * - priceRupees is int >= 1 && <= 100000000
 * - phone digits length 10..15
 * - non-empty strings for required fields
 * - photoUris list size <= 6
 * - serverTimestamp() for createdAt & updatedAt
 */
export async function createListing(input: CreateListingInput): Promise<string> {
  const listingId = sanitizeId(`user_${Date.now()}`);
  const path = `users/${input.userId}/listings/${listingId}`;
  try {
    const safeTitleHi = clampStr(input.titleHi, 160, "कृषि उत्पाद");
    const safeTitleEn = clampStr(input.titleEn, 160, safeTitleHi);
    const safePrice = Math.min(100000000, Math.max(1, Math.round(Number(input.priceRupees) || 1)));
    const safeState = clampStr(input.state, 80, "उत्तर प्रदेश");
    const safeDistrict = clampStr(input.district, 80, "लखनऊ");
    const safeVillage = clampStr(input.village, 80, safeDistrict);
    const safeBlock = clampStr(input.block, 80, safeDistrict);
    const safePanchayat = clampStr(input.panchayat, 80, safeVillage);
    const safePhone = sanitizePhoneDigits(input.phone, "9572356537");

    await setDoc(doc(db, "users", input.userId, "listings", listingId), {
      userId: input.userId,
      titleHi: safeTitleHi,
      titleEn: safeTitleEn,
      categoryId: input.categoryId,
      modeId: input.modeId,
      priceRupees: safePrice,
      priceUnitHi: clampStr(
        input.priceUnitHi,
        60,
        input.modeId === "RENT" ? "प्रति घंटा" : "कुल कीमत"
      ),
      quantityHi: clampStr(input.quantityHi, 100, "1 नग"),
      descriptionHi: clampStr(input.descriptionHi, 1000, "किसान द्वारा सीधा विज्ञापन"),
      sellerName: clampStr(input.sellerName, 80, "किसान भाई"),
      phone: safePhone,
      state: safeState,
      district: safeDistrict,
      block: safeBlock,
      panchayat: safePanchayat,
      village: safeVillage,
      latitude: clampLat(input.latitude),
      longitude: clampLng(input.longitude),
      drawableKey: drawableKeyForCategory(input.categoryId),
      photoUris: input.photoUris.slice(0, 6),
      videoUrl: sanitizeVideoUrl(input.videoUrl),
      sold: false,
      moderationStatus: input.moderationStatus,
      moderationReason: clampStr(input.moderationReason, 300, ""),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return listingId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateListingModeration(
  userId: string,
  listingId: string,
  moderationStatus: ModerationStatus,
  moderationReason: string
): Promise<void> {
  const safeId = sanitizeId(listingId);
  const path = `users/${userId}/listings/${safeId}`;
  try {
    await updateDoc(doc(db, "users", userId, "listings", safeId), {
      moderationStatus,
      moderationReason: clampStr(moderationReason, 300, ""),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleListingSold(
  userId: string,
  listingId: string,
  sold: boolean
): Promise<void> {
  const safeId = sanitizeId(listingId);
  const path = `users/${userId}/listings/${safeId}`;
  try {
    await updateDoc(doc(db, "users", userId, "listings", safeId), {
      sold,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteListing(userId: string, listingId: string): Promise<void> {
  const safeId = sanitizeId(listingId);
  const path = `users/${userId}/listings/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", userId, "listings", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Renews a listing for another fresh 30-day cycle without modifying existing Firestore rules
 * (creates a fresh copy with serverTimestamp() createdAt first, then deletes the expired doc).
 */
export async function renewListingFor30Days(
  userId: string,
  listing: Listing
): Promise<string> {
  const newListingId = await createListing({
    userId,
    titleHi: listing.titleHi,
    titleEn: listing.titleEn,
    categoryId: listing.categoryId,
    modeId: listing.modeId,
    priceRupees: listing.priceRupees,
    priceUnitHi: listing.priceUnitHi,
    quantityHi: listing.quantityHi,
    descriptionHi: listing.descriptionHi,
    sellerName: listing.sellerName,
    phone: listing.phone,
    state: listing.state,
    district: listing.district,
    block: listing.block,
    panchayat: listing.panchayat,
    village: listing.village,
    latitude: listing.latitude,
    longitude: listing.longitude,
    photoUris: listing.photoUris,
    videoUrl: listing.videoUrl,
    moderationStatus: listing.moderationStatus === "REJECTED" ? "PENDING" : listing.moderationStatus,
    moderationReason: listing.moderationReason,
  });
  await deleteListing(userId, listing.listingId).catch(() => {
    // non-fatal cleanup error; renewed doc already succeeded
  });
  return newListingId;
}

export async function fetchSavedListingIds(userId: string): Promise<string[]> {
  if (!userId || !auth.currentUser || auth.currentUser.uid !== userId) return [];
  const path = `users/${userId}/saved_listings`;
  try {
    const q = query(
      collection(db, "users", userId, "saved_listings"),
      where("userId", "==", userId),
      limit(100)
    );
    const snap = await getDocs(q);
    const ids: string[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as { listingId?: string };
      ids.push(data.listingId || docSnap.id);
    });
    return ids;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleSaveListing(
  userId: string,
  listingId: string,
  currentlySaved: boolean
): Promise<void> {
  const safeId = sanitizeId(listingId);
  const path = `users/${userId}/saved_listings/${safeId}`;
  try {
    const ref = doc(db, "users", userId, "saved_listings", safeId);
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        userId,
        listingId: safeId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchDoctorLogs(userId: string): Promise<DoctorLog[]> {
  if (!userId || !auth.currentUser || auth.currentUser.uid !== userId) return [];
  const path = `users/${userId}/doctor_logs`;
  try {
    const q = query(
      collection(db, "users", userId, "doctor_logs"),
      where("userId", "==", userId),
      limit(50)
    );
    const snap = await getDocs(q);
    const logs: DoctorLog[] = [];
    snap.forEach((docSnap) => {
      const raw = docSnap.data() as Record<string, unknown>;
      logs.push({
        logId: docSnap.id,
        userId: String(raw.userId || userId),
        targetType: (raw.targetType as DoctorTargetType) || "CROP",
        diseaseName: String(raw.diseaseName || ""),
        cause: String(raw.cause || ""),
        medicineAndDosage: String(raw.medicineAndDosage || ""),
        preventionTip: String(raw.preventionTip || ""),
        urgency: String(raw.urgency || "MEDIUM"),
        createdAt: toMillis(raw.createdAt),
      });
    });
    return logs.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDoctorLog(
  userId: string,
  log: Omit<DoctorLog, "logId" | "userId" | "createdAt">
): Promise<string> {
  const logId = sanitizeId(`log_${Date.now()}`);
  const path = `users/${userId}/doctor_logs/${logId}`;
  try {
    await setDoc(doc(db, "users", userId, "doctor_logs", logId), {
      userId,
      targetType: log.targetType === "LIVESTOCK" ? "LIVESTOCK" : "CROP",
      diseaseName: clampStr(log.diseaseName, 200, "प्रारंभिक लक्षण जांच"),
      cause: clampStr(log.cause, 800, "फोटो व लक्षणों के आधार पर संभावित कारण।"),
      medicineAndDosage: clampStr(
        log.medicineAndDosage,
        1000,
        "कृषि विज्ञान केंद्र / पशु चिकित्सक से सलाह लें।"
      ),
      preventionTip: clampStr(
        log.preventionTip,
        800,
        "खेत व पशु स्थान की साफ-सफाई बनाए रखें।"
      ),
      urgency: clampStr(log.urgency, 60, "MEDIUM"),
      createdAt: serverTimestamp(),
    });
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export type LanguageCode = "hi" | "en" | "te" | "mr";

export type CategoryId = "CROPS" | "LIVESTOCK" | "MACHINERY" | "LAND" | "SEEDS";

export type ModeId = "SELL" | "RENT";

export type ModerationStatus = "APPROVED" | "PENDING" | "REJECTED";

export type DoctorTargetType = "CROP" | "LIVESTOCK";

export type NavTab = "home" | "seeds" | "doctor" | "machinery" | "profile" | "chats";

export interface UserProfile {
  userId: string;
  farmerName: string;
  phone: string;
  languageCode: LanguageCode;
  state: string;
  district: string;
  block: string;
  panchayat: string;
  village: string;
  latitude: number | null;
  longitude: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Listing {
  listingId: string;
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
  drawableKey?: string;
  photoUris: string[];
  videoUrl?: string;
  isUserCreated?: boolean;
  sold: boolean;
  moderationStatus: ModerationStatus;
  moderationReason: string;
  createdAt: number;
  updatedAt: number;
}

export interface SeedFertilizerItem {
  id: string;
  nameHi: string;
  nameEn: string;
  typeHi: string;
  brand: string;
  priceRupees: number;
  unitHi: string;
  shopNameHi: string;
  village: string;
  block: string;
  latitude: number;
  longitude: number;
  phone: string;
  inStock: boolean;
  certified: boolean;
}

export interface SavedListing {
  userId: string;
  listingId: string;
  createdAt: number;
}

export interface DoctorLog {
  logId: string;
  userId: string;
  targetType: DoctorTargetType;
  diseaseName: string;
  cause: string;
  medicineAndDosage: string;
  preventionTip: string;
  urgency: "LOW" | "MEDIUM" | "HIGH" | string;
  createdAt: number;
}

export interface ChatThread {
  chatId: string;
  buyerId: string;
  sellerId: string;
  buyerName: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingPhoto: string;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: number;
  buyerUnreadCount: number;
  sellerUnreadCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  messageId: string;
  chatId: string;
  senderId: string;
  senderName: string;
  text: string;
  offerPrice: number;
  createdAt: number;
}

export type NotificationCategory = "INFO" | "MANDI" | "WEATHER" | "ALERT";

export interface AdminNotification {
  notificationId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  senderName: string;
  senderUid: string;
  createdAt: number;
}

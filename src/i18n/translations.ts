import type { CategoryId, LanguageCode, ModeId } from "../types";

export const HELPLINE_PHONE = "9572356537";
export const HELPLINE_EMAIL = "bahaigamarbhola@gmail.com";

export interface TranslationStrings {
  appName: string;
  appSubtitle: string;
  chooseLanguageTitle: string;
  chooseLanguageSubtitle: string;
  continueBtn: string;
  loginTitle: string;
  loginSubtitle: string;
  googleLoginBtn: string;
  orText: string;
  phoneLabel: string;
  phonePlaceholder: string;
  sendOtpBtn: string;
  otpLabel: string;
  otpPlaceholder: string;
  verifyOtpBtn: string;
  resendOtpIn: string;
  resendOtpBtn: string;
  changeNumberBtn: string;
  browseGuestBtn: string;
  helplineTitle: string;
  callBtn: string;
  whatsappBtn: string;
  locationSetupTitle: string;
  locationSetupSubtitle: string;
  useGpsBtn: string;
  gpsFetching: string;
  gpsSuccess: string;
  gpsError: string;
  farmerNameLabel: string;
  stateLabel: string;
  districtLabel: string;
  blockLabel: string;
  panchayatLabel: string;
  villageLabel: string;
  selectOrTypeHint: string;
  saveLocationBtn: string;
  navHome: string;
  navSeeds: string;
  navDoctor: string;
  navMachinery: string;
  navProfile: string;
  sellBtn: string;
  searchPlaceholder: string;
  askAiBtn: string;
  viewOnMapBtn: string;
  viewListBtn: string;
  allCategories: string;
  buyMode: string;
  rentMode: string;
  allModes: string;
  soldBadge: string;
  availableBadge: string;
  kmAway: string;
  noListingsFound: string;
  loadingListings: string;
  didYouMean: string;
  createListingTitle: string;
  categoryLabel: string;
  modeLabel: string;
  titleHiLabel: string;
  titleEnLabel: string;
  priceLabel: string;
  priceUnitLabel: string;
  quantityLabel: string;
  descriptionLabel: string;
  photosLabel: string;
  addPhotoBtn: string;
  submitListingBtn: string;
  aiCheckingMsg: string;
  aiRejectedTitle: string;
  aiApprovedMsg: string;
  aiPendingMsg: string;
  doctorTitle: string;
  doctorSubtitle: string;
  cropDoctorTab: string;
  livestockDoctorTab: string;
  uploadPhotoLabel: string;
  symptomsPlaceholder: string;
  diagnoseBtn: string;
  diagnosingBtn: string;
  diseaseLabel: string;
  causeLabel: string;
  medicineLabel: string;
  preventionLabel: string;
  urgencyLabel: string;
  pastConsultations: string;
  profileTitle: string;
  myListingsTab: string;
  savedListingsTab: string;
  recheckAiBtn: string;
  markSoldBtn: string;
  markAvailableBtn: string;
  deleteBtn: string;
  editLocationBtn: string;
  changeLanguageBtn: string;
  termsBtn: string;
  helpBtn: string;
  logoutBtn: string;
  loginRequiredMsg: string;
  categories: Record<CategoryId, string>;
  modes: Record<ModeId, string>;
}

const hi: TranslationStrings = {
  appName: "स्मार्ट किसान बाज़ार",
  appSubtitle: "गाँव से शहर तक — सीधा किसान बाज़ार",
  chooseLanguageTitle: "अपनी भाषा चुनें",
  chooseLanguageSubtitle: "स्मार्ट किसान बाज़ार में आपका स्वागत है",
  continueBtn: "आगे बढ़ें",
  loginTitle: "किसान लॉगिन",
  loginSubtitle: "Android ऐप वाला वही खाता इस्तेमाल करें — सब कुछ अपने आप सिंक होगा",
  googleLoginBtn: "Google से लॉगिन करें",
  orText: "या मोबाइल नंबर से",
  phoneLabel: "10 अंकों का मोबाइल नंबर",
  phonePlaceholder: "जैसे 9876543210",
  sendOtpBtn: "SMS OTP भेजें",
  otpLabel: "6 अंकों का OTP दर्ज करें (ऑटो-वेरिफ़ाई)",
  otpPlaceholder: "6 अंकों का OTP",
  verifyOtpBtn: "OTP सत्यापित करें",
  resendOtpIn: "दोबारा OTP भेजें",
  resendOtpBtn: "OTP दोबारा भेजें",
  changeNumberBtn: "नंबर बदलें",
  browseGuestBtn: "बिना लॉगिन बाज़ार देखें",
  helplineTitle: "किसान सहायता हेल्पलाइन",
  callBtn: "कॉल करें",
  whatsappBtn: "WhatsApp",
  locationSetupTitle: "मेरा गाँव व लोकेशन सेटअप",
  locationSetupSubtitle: "अपने आसपास के किसानों के सामान और दूरी देखने के लिए गाँव चुनें",
  useGpsBtn: "मेरी वर्तमान लोकेशन लें (GPS)",
  gpsFetching: "GPS लोकेशन ली जा रही है...",
  gpsSuccess: "GPS लोकेशन मिल गई!",
  gpsError: "GPS लोकेशन नहीं मिल सकी, कृपया नीचे से चुनें।",
  farmerNameLabel: "किसान का नाम",
  stateLabel: "राज्य (State)",
  districtLabel: "ज़िला (District)",
  blockLabel: "ब्लॉक / तहसील (Block)",
  panchayatLabel: "ग्राम पंचायत (Panchayat)",
  villageLabel: "गाँव (Village)",
  selectOrTypeHint: "सूची से चुनें या स्वयं लिखें",
  saveLocationBtn: "लोकेशन सेव करें",
  navHome: "बाज़ार",
  navSeeds: "बीज-खाद",
  navDoctor: "AI डॉक्टर",
  navMachinery: "मशीनरी",
  navProfile: "प्रोफ़ाइल",
  sellBtn: "+ बेचें",
  searchPlaceholder: "ट्रैक्टर, गेहूँ, भैंस, बीज खोजें... (जैसे 'tracter')",
  askAiBtn: "AI से पूछें",
  viewOnMapBtn: "मैप पर देखें",
  viewListBtn: "लिस्ट देखें",
  allCategories: "सभी",
  buyMode: "खरीदें",
  rentMode: "किराए पर",
  allModes: "सभी प्रकार",
  soldBadge: "बिक गया",
  availableBadge: "उपलब्ध",
  kmAway: "km दूर",
  noListingsFound: "इस श्रेणी में अभी कोई विज्ञापन नहीं मिला।",
  loadingListings: "ताज़ा किसान बाज़ार लोड हो रहा है...",
  didYouMean: "क्या आप खोज रहे हैं:",
  createListingTitle: "नया कृषि विज्ञापन डालें",
  categoryLabel: "श्रेणी चुनें",
  modeLabel: "बिक्री या किराया",
  titleHiLabel: "सामान का नाम (हिंदी में)",
  titleEnLabel: "सामान का नाम (English में - वैकल्पिक)",
  priceLabel: "कीमत (₹)",
  priceUnitLabel: "इकाई (जैसे प्रति क्विंटल / प्रति घंटा / कुल)",
  quantityLabel: "मात्रा / विवरण संक्षेप (जैसे 20 क्विंटल / 45 HP)",
  descriptionLabel: "पूरी जानकारी लिखें",
  photosLabel: "फोटो जोड़ें (अधिकतम 6 — केवल खेती से जुड़ी असली फोटो)",
  addPhotoBtn: "फोटो चुनें",
  submitListingBtn: "AI जांच करके प्रकाशित करें",
  aiCheckingMsg: "Gemini AI द्वारा फोटो और विवरण की सख्त जांच हो रही है...",
  aiRejectedTitle: "विज्ञापन अस्वीकृत (REJECTED) — अपलोड ब्लॉक किया गया",
  aiApprovedMsg: "बधाई हो! आपका विज्ञापन AI से सत्यापित (APPROVED) होकर बाज़ार में प्रकाशित हो गया।",
  aiPendingMsg: "विज्ञापन Pending में सहेजा गया है। प्रोफ़ाइल में जाकर 'दोबारा AI जांच' कर सकते हैं।",
  doctorTitle: "AI फसल व पशु डॉक्टर",
  doctorSubtitle: "फसल या पशु की फोटो अपलोड करें और तुरंत रोग, दवा व बचाव जानें",
  cropDoctorTab: "फसल डॉक्टर",
  livestockDoctorTab: "पशु डॉक्टर",
  uploadPhotoLabel: "प्रभावित फसल या पशु की फोटो अपलोड करें",
  symptomsPlaceholder: "लक्षण लिखें (जैसे: पत्तियों पर पीले धब्बे हैं, या गाय ने चारा खाना कम कर दिया है)...",
  diagnoseBtn: "AI जांच करें",
  diagnosingBtn: "AI जांच जारी है...",
  diseaseLabel: "संभावित रोग / समस्या",
  causeLabel: "मुख्य कारण",
  medicineLabel: "दवा और सही मात्रा",
  preventionLabel: "बचाव और देखभाल",
  urgencyLabel: "गंभीरता",
  pastConsultations: "पिछली जांच रिपोर्ट (Doctor Logs)",
  profileTitle: "मेरी किसान प्रोफ़ाइल",
  myListingsTab: "मेरे विज्ञापन",
  savedListingsTab: "सहेजे गए विज्ञापन",
  recheckAiBtn: "दोबारा AI जांच",
  markSoldBtn: "बिक गया चिह्नित करें",
  markAvailableBtn: "उपलब्ध करें",
  deleteBtn: "हटाएं",
  editLocationBtn: "गाँव / लोकेशन बदलें",
  changeLanguageBtn: "भाषा बदलें",
  termsBtn: "नियम एवं शर्तें (Terms & Conditions)",
  helpBtn: "सहायता (Help & Helpline)",
  logoutBtn: "लॉगआउट करें",
  loginRequiredMsg: "कृपया इस सुविधा के लिए पहले लॉगिन करें।",
  categories: {
    CROPS: "फसल व अनाज",
    LIVESTOCK: "पशुधन",
    MACHINERY: "ट्रैक्टर / मशीनरी",
    LAND: "खेती ज़मीन",
    SEEDS: "बीज व खाद",
  },
  modes: {
    SELL: "बिक्री",
    RENT: "किराए पर",
  },
};

const en: TranslationStrings = {
  appName: "Smart Kisan Bazaar",
  appSubtitle: "Direct Farmer Marketplace — Village to Mandi",
  chooseLanguageTitle: "Choose Your Language",
  chooseLanguageSubtitle: "Welcome to Smart Kisan Bazaar",
  continueBtn: "Continue",
  loginTitle: "Farmer Sign In",
  loginSubtitle: "Use the same account as your Android app — everything stays synced",
  googleLoginBtn: "Sign in with Google",
  orText: "Or with Mobile Number",
  phoneLabel: "10-digit Mobile Number",
  phonePlaceholder: "e.g. 9876543210",
  sendOtpBtn: "Send SMS OTP",
  otpLabel: "Enter 6-digit OTP (Auto-verifies)",
  otpPlaceholder: "6-digit OTP",
  verifyOtpBtn: "Verify OTP",
  resendOtpIn: "Resend OTP in",
  resendOtpBtn: "Resend OTP",
  changeNumberBtn: "Change Number",
  browseGuestBtn: "Browse Marketplace Without Login",
  helplineTitle: "Farmer Support Helpline",
  callBtn: "Call",
  whatsappBtn: "WhatsApp",
  locationSetupTitle: "Village & Location Setup",
  locationSetupSubtitle: "Set your village to see nearby farm listings and exact distance",
  useGpsBtn: "Use My Current Location (GPS)",
  gpsFetching: "Fetching GPS location...",
  gpsSuccess: "GPS location captured!",
  gpsError: "Could not get GPS location, please select below.",
  farmerNameLabel: "Farmer Name",
  stateLabel: "State",
  districtLabel: "District",
  blockLabel: "Block / Tehsil",
  panchayatLabel: "Gram Panchayat",
  villageLabel: "Village",
  selectOrTypeHint: "Select from list or type custom",
  saveLocationBtn: "Save Location",
  navHome: "Bazaar",
  navSeeds: "Seeds",
  navDoctor: "AI Doctor",
  navMachinery: "Machinery",
  navProfile: "Profile",
  sellBtn: "+ Sell",
  searchPlaceholder: "Search tractor, wheat, buffalo, seeds... (e.g. 'tracter')",
  askAiBtn: "Ask AI",
  viewOnMapBtn: "View on Map",
  viewListBtn: "List View",
  allCategories: "All",
  buyMode: "Buy",
  rentMode: "Rent",
  allModes: "All Modes",
  soldBadge: "Sold",
  availableBadge: "Available",
  kmAway: "km away",
  noListingsFound: "No approved listings found in this filter.",
  loadingListings: "Loading Kisan Bazaar...",
  didYouMean: "Showing results for:",
  createListingTitle: "Post Agricultural Listing",
  categoryLabel: "Category",
  modeLabel: "Sell or Rent",
  titleHiLabel: "Item Name (Hindi / Local)",
  titleEnLabel: "Item Name (English - Optional)",
  priceLabel: "Price (₹)",
  priceUnitLabel: "Unit (e.g. per Quintal / per Hour / Total)",
  quantityLabel: "Quantity / Spec (e.g. 20 Quintal / 45 HP)",
  descriptionLabel: "Full Description",
  photosLabel: "Add Photos (Max 6 — genuine farm items only)",
  addPhotoBtn: "Choose Photo",
  submitListingBtn: "Verify with AI & Publish",
  aiCheckingMsg: "Gemini AI is verifying your photos and details...",
  aiRejectedTitle: "Listing REJECTED — Upload Blocked",
  aiApprovedMsg: "Verified & APPROVED! Your listing is now live on Kisan Bazaar.",
  aiPendingMsg: "Saved as Pending. You can run 'Re-check AI' from your Profile.",
  doctorTitle: "AI Crop & Livestock Doctor",
  doctorSubtitle: "Upload a photo of your crop or animal for instant diagnosis and treatment",
  cropDoctorTab: "Crop Doctor",
  livestockDoctorTab: "Livestock Doctor",
  uploadPhotoLabel: "Upload photo of affected crop or animal",
  symptomsPlaceholder: "Describe symptoms (e.g. yellow spots on wheat leaves, cow not eating fodder)...",
  diagnoseBtn: "Diagnose with AI",
  diagnosingBtn: "Analyzing...",
  diseaseLabel: "Possible Disease / Issue",
  causeLabel: "Root Cause",
  medicineLabel: "Medicine & Dosage",
  preventionLabel: "Prevention Tip",
  urgencyLabel: "Urgency",
  pastConsultations: "Past Doctor Logs",
  profileTitle: "My Farmer Profile",
  myListingsTab: "My Listings",
  savedListingsTab: "Saved Listings",
  recheckAiBtn: "Re-check AI",
  markSoldBtn: "Mark Sold",
  markAvailableBtn: "Mark Available",
  deleteBtn: "Delete",
  editLocationBtn: "Change Village / GPS",
  changeLanguageBtn: "Language",
  termsBtn: "Terms & Conditions",
  helpBtn: "Help & Helpline",
  logoutBtn: "Logout",
  loginRequiredMsg: "Please sign in first to use this feature.",
  categories: {
    CROPS: "Crops & Grain",
    LIVESTOCK: "Livestock",
    MACHINERY: "Machinery",
    LAND: "Farm Land",
    SEEDS: "Seeds & Fertilizer",
  },
  modes: {
    SELL: "For Sale",
    RENT: "For Rent",
  },
};

const te: TranslationStrings = {
  ...hi,
  appName: "స్మార్ట్ కిసాన్ బజార్",
  appSubtitle: "రైతుల ప్రత్యక్ష మార్కెట్ — గ్రామం నుండి పట్టణం వరకు",
  chooseLanguageTitle: "మీ భాషను ఎంచుకోండి",
  chooseLanguageSubtitle: "స్మార్ట్ కిసాన్ బజార్‌కు స్వాగతం",
  continueBtn: "కొనసాగండి",
  loginTitle: "రైతు లాగిన్",
  loginSubtitle: "మీ Android యాప్ ఖాతాతోనే లాగిన్ అవ్వండి",
  googleLoginBtn: "Google తో లాగిన్",
  orText: "లేదా మొబైల్ నంబర్‌తో",
  phoneLabel: "10 అంకెల మొబైల్ నంబర్",
  sendOtpBtn: "SMS OTP పంపండి",
  verifyOtpBtn: "OTP నిర్ధారించండి",
  resendOtpBtn: "OTP మళ్లీ పంపండి",
  browseGuestBtn: "లాగిన్ లేకుండా బజార్ చూడండి",
  helplineTitle: "రైతు సహాయ హెల్ప్‌లైన్",
  callBtn: "కాల్ చేయండి",
  locationSetupTitle: "గ్రామం & లొకేషన్ సెటప్",
  useGpsBtn: "నా ప్రస్తుత లొకేషన్ (GPS)",
  saveLocationBtn: "లొకేషన్ సేవ్ చేయండి",
  navHome: "బజార్",
  navSeeds: "విత్తనాలు",
  navDoctor: "AI డాక్టర్",
  navMachinery: "యంత్రాలు",
  navProfile: "ప్రొఫైల్",
  sellBtn: "+ అమ్మండి",
  searchPlaceholder: "ట్రాక్టర్, వరి, గేదె, విత్తనాలు వెతకండి...",
  askAiBtn: "AI ని అడగండి",
  viewOnMapBtn: "మ్యాప్‌లో చూడండి",
  viewListBtn: "జాబితా చూడండి",
  allCategories: "అన్నీ",
  buyMode: "కొనుగోలు",
  rentMode: "అద్దెకు",
  soldBadge: "అమ్ముడైంది",
  availableBadge: "అందుబాటులో ఉంది",
  kmAway: "కి.మీ దూరం",
  doctorTitle: "AI పంట & పశువుల డాక్టర్",
  cropDoctorTab: "పంట డాక్టర్",
  livestockDoctorTab: "పశువుల డాక్టర్",
  diagnoseBtn: "AI పరీక్ష చేయండి",
  diseaseLabel: "వ్యాధి పేరు",
  causeLabel: "కారణం",
  medicineLabel: "మందు మరియు మోతాదు",
  preventionLabel: "నివారణ సూచనలు",
  urgencyLabel: "తీవ్రత",
  myListingsTab: "నా ప్రకటనలు",
  savedListingsTab: "సేవ్ చేసినవి",
  recheckAiBtn: "మళ్లీ AI తనిఖీ",
  termsBtn: "నిబంధనలు & షరతులు",
  helpBtn: "సహాయం (Help)",
  logoutBtn: "లాగ్ అవుట్",
  categories: {
    CROPS: "పంటలు & ధాన్యం",
    LIVESTOCK: "పశువులు",
    MACHINERY: "ట్రాక్టర్ / యంత్రాలు",
    LAND: "వ్యవసాయ భూమి",
    SEEDS: "విత్తనాలు & ఎరువులు",
  },
  modes: {
    SELL: "అమ్మకం",
    RENT: "అద్దె",
  },
};

const mr: TranslationStrings = {
  ...hi,
  appName: "स्मार्ट किसान बाजार",
  appSubtitle: "थेट शेतकरी बाजारपेठ — गावापासून शहरापर्यंत",
  chooseLanguageTitle: "तुमची भाषा निवडा",
  chooseLanguageSubtitle: "स्मार्ट किसान बाजारमध्ये आपले स्वागत आहे",
  continueBtn: "पुढे जा",
  loginTitle: "शेतकरी लॉगिन",
  loginSubtitle: "Android अ‍ॅपचेच खाते वापरा — सर्व माहिती आपोआप सिंक होईल",
  googleLoginBtn: "Google ने लॉगिन करा",
  orText: "किंवा मोबाईल नंबरने",
  phoneLabel: "10 अंकी मोबाईल नंबर",
  sendOtpBtn: "SMS OTP पाठवा",
  verifyOtpBtn: "OTP तपासा",
  resendOtpBtn: "पुन्हा OTP पाठवा",
  browseGuestBtn: "लॉगिन न करता बाजार पहा",
  helplineTitle: "शेतकरी मदत हेल्पलाइन",
  callBtn: "कॉल करा",
  locationSetupTitle: "माझे गाव व लोकेशन सेटअप",
  useGpsBtn: "माझे सध्याचे लोकेशन घ्या (GPS)",
  saveLocationBtn: "लोकेशन सेव्ह करा",
  navHome: "बाजार",
  navSeeds: "बियाणे-खते",
  navDoctor: "AI डॉक्टर",
  navMachinery: "यंत्रसामग्री",
  navProfile: "प्रोफाईल",
  sellBtn: "+ विका",
  searchPlaceholder: "ट्रॅक्टर, गहू, म्हैस, बियाणे शोधा...",
  askAiBtn: "AI ला विचारा",
  viewOnMapBtn: "नकाशावर पहा",
  viewListBtn: "यादी पहा",
  allCategories: "सर्व",
  buyMode: "खरेदी",
  rentMode: "भाड्याने",
  soldBadge: "विकले गेले",
  availableBadge: "उपलब्ध",
  kmAway: "किमी दूर",
  doctorTitle: "AI पीक व पशुधन डॉक्टर",
  cropDoctorTab: "पीक डॉक्टर",
  livestockDoctorTab: "पशुधन डॉक्टर",
  diagnoseBtn: "AI तपासणी करा",
  diseaseLabel: "संभाव्य रोग",
  causeLabel: "मुख्य कारण",
  medicineLabel: "औषध व प्रमाण",
  preventionLabel: "प्रतिबंधात्मक उपाय",
  urgencyLabel: "तातडी",
  myListingsTab: "माझ्या जाहिराती",
  savedListingsTab: "जतन केलेल्या",
  recheckAiBtn: "पुन्हा AI तपासणी",
  termsBtn: "नियम व अटी (Terms & Conditions)",
  helpBtn: "मदत (Help)",
  logoutBtn: "लॉगआउट",
  categories: {
    CROPS: "पिके व धान्य",
    LIVESTOCK: "पशुधन",
    MACHINERY: "ट्रॅक्टर / यंत्रे",
    LAND: "शेतजमीन",
    SEEDS: "बियाणे व खते",
  },
  modes: {
    SELL: "विक्री",
    RENT: "भाड्याने",
  },
};

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  hi,
  en,
  te,
  mr,
};

export const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  sample: string;
}> = [
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", sample: "फसल, पशु, ट्रैक्टर खरीदें और बेचें" },
  { code: "en", nativeName: "English", englishName: "English", sample: "Buy & sell crops, livestock, machinery" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", sample: "పంటలు, పశువులు, ట్రాక్టర్లు కొనండి & అమ్మండి" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", sample: "पिके, पशुधन, ट्रॅक्टर खरेदी व विक्री करा" },
];

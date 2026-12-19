export interface StateEntry {
  name: string;
  lat: number;
  lng: number;
  districts: string[];
}

export const INDIA_STATES: StateEntry[] = [
  {
    name: "Andhra Pradesh",
    lat: 15.9129,
    lng: 79.74,
    districts: ["Anantapur", "Chittoor", "East Godavari", "Guntur", "Krishna", "Kurnool", "Nellore", "Prakasam", "Srikakulam", "Visakhapatnam", "Vizianagaram", "West Godavari", "YSR Kadapa"],
  },
  {
    name: "Arunachal Pradesh",
    lat: 28.218,
    lng: 94.7278,
    districts: ["Changlang", "East Kameng", "East Siang", "Itanagar", "Lohit", "Lower Subansiri", "Papum Pare", "Tawang", "Tirap", "West Siang"],
  },
  {
    name: "Assam",
    lat: 26.2006,
    lng: 92.9376,
    districts: ["Barpeta", "Bongaigaon", "Cachar", "Darrang", "Dhemaji", "Dhubri", "Dibrugarh", "Goalpara", "Golaghat", "Jorhat", "Kamrup", "Karimganj", "Lakhimpur", "Nagaon", "Nalbari", "Sivasagar", "Sonitpur", "Tinsukia"],
  },
  {
    name: "Bihar",
    lat: 25.0961,
    lng: 85.3131,
    districts: ["Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul", "Vaishali", "West Champaran"],
  },
  {
    name: "Chhattisgarh",
    lat: 21.2787,
    lng: 81.8661,
    districts: ["Balod", "Baloda Bazar", "Balrampur", "Bastar", "Bemetara", "Bijapur", "Bilaspur", "Dantewada", "Dhamtari", "Durg", "Gariaband", "Janjgir-Champa", "Jashpur", "Kabirdham", "Kanker", "Korba", "Koriya", "Mahasamund", "Mungeli", "Narayanpur", "Raigarh", "Raipur", "Rajnandgaon", "Sukma", "Surajpur", "Surguja"],
  },
  {
    name: "Goa",
    lat: 15.2993,
    lng: 74.124,
    districts: ["North Goa", "South Goa"],
  },
  {
    name: "Gujarat",
    lat: 22.2587,
    lng: 71.1924,
    districts: ["Ahmedabad", "Amreli", "Anand", "Aravalli", "Banaskantha", "Bharuch", "Bhavnagar", "Botad", "Chhota Udaipur", "Dahod", "Dang", "Devbhoomi Dwarka", "Gandhinagar", "Gir Somnath", "Jamnagar", "Junagadh", "Kheda", "Kutch", "Mahisagar", "Mehsana", "Morbi", "Narmada", "Navsari", "Panchmahal", "Patan", "Porbandar", "Rajkot", "Sabarkantha", "Surat", "Surendranagar", "Tapi", "Vadodara", "Valsad"],
  },
  {
    name: "Haryana",
    lat: 29.0588,
    lng: 76.0856,
    districts: ["Ambala", "Bhiwani", "Charkhi Dadri", "Faridabad", "Fatehabad", "Gurugram", "Hisar", "Jhajjar", "Jind", "Kaithal", "Karnal", "Kurukshetra", "Mahendragarh", "Nuh", "Palwal", "Panchkula", "Panipat", "Rewari", "Rohtak", "Sirsa", "Sonipat", "Yamunanagar"],
  },
  {
    name: "Himachal Pradesh",
    lat: 31.1048,
    lng: 77.1734,
    districts: ["Bilaspur", "Chamba", "Hamirpur", "Kangra", "Kinnaur", "Kullu", "Lahaul and Spiti", "Mandi", "Shimla", "Sirmaur", "Solan", "Una"],
  },
  {
    name: "Jharkhand",
    lat: 23.6102,
    lng: 85.2799,
    districts: ["Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum", "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribagh", "Jamtara", "Khunti", "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi", "Sahibganj", "Seraikela Kharsawan", "Simdega", "West Singhbhum"],
  },
  {
    name: "Karnataka",
    lat: 15.3173,
    lng: 75.7139,
    districts: ["Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban", "Bidar", "Chamarajanagar", "Chikkaballapur", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru", "Udupi", "Uttara Kannada", "Vijayapura", "Yadgir"],
  },
  {
    name: "Kerala",
    lat: 10.8505,
    lng: 76.2711,
    districts: ["Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta", "Thiruvananthapuram", "Thrissur", "Wayanad"],
  },
  {
    name: "Madhya Pradesh",
    lat: 22.9734,
    lng: 78.6569,
    districts: ["Agar Malwa", "Alirajpur", "Anuppur", "Ashoknagar", "Balaghat", "Barwani", "Betul", "Bhind", "Bhopal", "Burhanpur", "Chhatarpur", "Chhindwara", "Damoh", "Datia", "Dewas", "Dhar", "Dindori", "Guna", "Gwalior", "Harda", "Narmadapuram", "Indore", "Jabalpur", "Jhabua", "Katni", "Khandwa", "Khargone", "Mandla", "Mandsaur", "Morena", "Narsinghpur", "Neemuch", "Panna", "Raisen", "Rajgarh", "Ratlam", "Rewa", "Sagar", "Satna", "Sehore", "Seoni", "Shahdol", "Shajapur", "Sheopur", "Shivpuri", "Sidhi", "Singrauli", "Tikamgarh", "Ujjain", "Umaria", "Vidisha"],
  },
  {
    name: "Maharashtra",
    lat: 19.7515,
    lng: 75.7139,
    districts: ["Ahmednagar", "Akola", "Amravati", "Aurangabad", "Beed", "Bhandara", "Buldhana", "Chandrapur", "Dhule", "Gadchiroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai", "Nagpur", "Nanded", "Nandurbar", "Nashik", "Osmanabad", "Palghar", "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara", "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal"],
  },
  {
    name: "Manipur",
    lat: 24.6637,
    lng: 93.9063,
    districts: ["Bishnupur", "Chandel", "Churachandpur", "Imphal East", "Imphal West", "Senapati", "Tamenglong", "Thoubal", "Ukhrul"],
  },
  {
    name: "Meghalaya",
    lat: 25.467,
    lng: 91.3662,
    districts: ["East Garo Hills", "East Jaintia Hills", "East Khasi Hills", "North Garo Hills", "Ri Bhoi", "South Garo Hills", "West Garo Hills", "West Khasi Hills"],
  },
  {
    name: "Mizoram",
    lat: 23.1645,
    lng: 92.9376,
    districts: ["Aizawl", "Champhai", "Kolasib", "Lawngtlai", "Lunglei", "Mamit", "Saiha", "Serchhip"],
  },
  {
    name: "Nagaland",
    lat: 26.1584,
    lng: 94.5624,
    districts: ["Dimapur", "Kiphire", "Kohima", "Longleng", "Mokokchung", "Mon", "Peren", "Phek", "Tuensang", "Wokha", "Zunheboto"],
  },
  {
    name: "Odisha",
    lat: 20.9517,
    lng: 85.0985,
    districts: ["Angul", "Balangir", "Balasore", "Bargarh", "Bhadrak", "Boudh", "Cuttack", "Deogarh", "Dhenkanal", "Gajapati", "Ganjam", "Jagatsinghpur", "Jajpur", "Jharsuguda", "Kalahandi", "Kandhamal", "Kendrapara", "Kendujhar", "Khordha", "Koraput", "Malkangiri", "Mayurbhanj", "Nabarangpur", "Nayagarh", "Nuapada", "Puri", "Rayagada", "Sambalpur", "Subarnapur", "Sundargarh"],
  },
  {
    name: "Punjab",
    lat: 31.1471,
    lng: 75.3412,
    districts: ["Amritsar", "Barnala", "Bathinda", "Faridkot", "Fatehgarh Sahib", "Fazilka", "Ferozepur", "Gurdaspur", "Hoshiarpur", "Jalandhar", "Kapurthala", "Ludhiana", "Mansa", "Moga", "Muktsar", "Pathankot", "Patiala", "Rupnagar", "Sangrur", "SAS Nagar (Mohali)", "SBS Nagar", "Sri Muktsar Sahib", "Tarn Taran"],
  },
  {
    name: "Rajasthan",
    lat: 27.0238,
    lng: 74.2179,
    districts: ["Ajmer", "Alwar", "Banswara", "Baran", "Barmer", "Bharatpur", "Bhilwara", "Bikaner", "Bundi", "Chittorgarh", "Churu", "Dausa", "Dholpur", "Dungarpur", "Hanumangarh", "Jaipur", "Jaisalmer", "Jalore", "Jhalawar", "Jhunjhunu", "Jodhpur", "Karauli", "Kota", "Nagaur", "Pali", "Pratapgarh", "Rajsamand", "Sawai Madhopur", "Sikar", "Sirohi", "Sri Ganganagar", "Tonk", "Udaipur"],
  },
  {
    name: "Sikkim",
    lat: 27.533,
    lng: 88.5122,
    districts: ["East Sikkim", "North Sikkim", "South Sikkim", "West Sikkim"],
  },
  {
    name: "Tamil Nadu",
    lat: 11.1271,
    lng: 78.6569,
    districts: ["Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kanchipuram", "Kanyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli", "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore", "Viluppuram", "Virudhunagar"],
  },
  {
    name: "Telangana",
    lat: 18.1124,
    lng: 79.0193,
    districts: ["Adilabad", "Bhadradri Kothagudem", "Hyderabad", "Jagtial", "Jangaon", "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar", "Khammam", "Komaram Bheem", "Mahabubabad", "Mahabubnagar", "Mancherial", "Medak", "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda", "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla", "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad", "Wanaparthy", "Warangal", "Yadadri Bhuvanagiri"],
  },
  {
    name: "Tripura",
    lat: 23.9408,
    lng: 91.9882,
    districts: ["Dhalai", "Gomati", "Khowai", "North Tripura", "Sepahijala", "South Tripura", "Unakoti", "West Tripura"],
  },
  {
    name: "Uttar Pradesh",
    lat: 26.8467,
    lng: 80.9462,
    districts: ["Agra", "Aligarh", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Ayodhya", "Azamgarh", "Baghpat", "Bahraich", "Ballia", "Balrampur", "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor", "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah", "Etawah", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad", "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur", "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi", "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", "Kushinagar", "Lakhimpur Kheri", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba", "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh", "Prayagraj", "Raebareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur", "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi"],
  },
  {
    name: "Uttarakhand",
    lat: 30.0668,
    lng: 79.0193,
    districts: ["Almora", "Bageshwar", "Chamoli", "Champawat", "Dehradun", "Haridwar", "Nainital", "Pauri Garhwal", "Pithoragarh", "Rudraprayag", "Tehri Garhwal", "Udham Singh Nagar", "Uttarkashi"],
  },
  {
    name: "West Bengal",
    lat: 22.9868,
    lng: 87.855,
    districts: ["Alipurduar", "Bankura", "Birbhum", "Cooch Behar", "Dakshin Dinajpur", "Darjeeling", "Hooghly", "Howrah", "Jalpaiguri", "Jhargram", "Kalimpong", "Kolkata", "Malda", "Murshidabad", "Nadia", "North 24 Parganas", "Paschim Bardhaman", "Paschim Medinipur", "Purba Bardhaman", "Purba Medinipur", "Purulia", "South 24 Parganas", "Uttar Dinajpur"],
  },
  // Union Territories
  { name: "Andaman and Nicobar Islands", lat: 11.7401, lng: 92.6586, districts: ["Nicobar", "North and Middle Andaman", "South Andaman"] },
  { name: "Chandigarh", lat: 30.7333, lng: 76.7794, districts: ["Chandigarh"] },
  { name: "Dadra and Nagar Haveli and Daman and Diu", lat: 20.1809, lng: 73.0169, districts: ["Dadra & Nagar Haveli", "Daman", "Diu"] },
  { name: "Delhi", lat: 28.7041, lng: 77.1025, districts: ["Central Delhi", "East Delhi", "New Delhi", "North Delhi", "North East Delhi", "North West Delhi", "Shahdara", "South Delhi", "South East Delhi", "South West Delhi", "West Delhi"] },
  { name: "Jammu and Kashmir", lat: 33.7782, lng: 76.5762, districts: ["Anantnag", "Bandipora", "Baramulla", "Budgam", "Doda", "Ganderbal", "Jammu", "Kathua", "Kishtwar", "Kulgam", "Kupwara", "Poonch", "Pulwama", "Rajouri", "Ramban", "Reasi", "Samba", "Shopian", "Srinagar", "Udhampur"] },
  { name: "Ladakh", lat: 34.1526, lng: 77.5771, districts: ["Kargil", "Leh"] },
  { name: "Lakshadweep", lat: 10.5667, lng: 72.6417, districts: ["Lakshadweep"] },
  { name: "Puducherry", lat: 11.9416, lng: 79.8083, districts: ["Karaikal", "Mahe", "Puducherry", "Yanam"] },
];

export const DISTRICT_BLOCKS_SAMPLE: Record<string, string[]> = {
  Patna: ["Bihta", "Bikram", "Danapur", "Fatwah", "Maner", "Masaurhi", "Naubatpur", "Paliganj", "Phulwari Sharif", "Punpun"],
  Nalanda: ["Asthawan", "Ben", "Bihar Sharif", "Bind", "Chandi", "Ekangarsarai", "Harnaut", "Hilsa", "Islampur", "Rajgir", "Silao"],
  Gaya: ["Atri", "Belaganj", "Bodh Gaya", "Dobhi", "Gaya Town", "Sherghati", "Tekari", "Wazirganj"],
  Muzaffarpur: ["Aurai", "Bochahan", "Gaighat", "Kanti", "Kurhani", "Minapur", "Motipur", "Muraul", "Mushahari", "Paroo", "Sakra"],
  Varanasi: ["Arajiline", "Baragaon", "Chiraigaon", "Cholapur", "Harahua", "Kashi Vidyapeeth", "Pindra", "Sevapuri"],
  Lucknow: ["Bakshi Ka Talab", "Chinhat", "Gosainganj", "Kakori", "Malihabad", "Mohanlalganj", "Sarojini Nagar"],
  Jaipur: ["Amber", "Bassi", "Chaksu", "Chomu", "Dudu", "Govindgarh", "Jhotwara", "Kotputli", "Phagi", "Sanganer", "Shahpura"],
  Indore: ["Depalpur", "Dr. Ambedkar Nagar (Mhow)", "Indore", "Sanwer"],
  Pune: ["Ambegaon", "Baramati", "Bhor", "Daund", "Haveli", "Indapur", "Junnar", "Khed", "Maval", "Mulshi", "Purandar", "Shirur"],
  Nashik: ["Baglan", "Chandwad", "Deola", "Dindori", "Igatpuri", "Kalwan", "Malegaon", "Nandgaon", "Niphad", "Sinnar", "Trimbakeshwar", "Yeola"],
  Ludhiana: ["Dehlon", "Doraha", "Jagraon", "Khanna", "Ludhiana I", "Ludhiana II", "Machhiwara", "Pakhowal", "Payal", "Raikot", "Samrala"],
  Karnal: ["Assandh", "Gharaunda", "Indri", "Karnal", "Munak", "Nilokheri", "Nissing"],
  Guntur: ["Amaravati", "Bapatla", "Chilakaluripet", "Guntur", "Mangalagiri", "Narasaraopet", "Ponnur", "Tenali"],
  Nalgonda: ["Chityal", "Devarakonda", "Miryalaguda", "Nakrekal", "Nalgonda", "Suryapet"],
  Godda: ["Basantrai", "Boarijor", "Godda", "Mahagama", "Meherma", "Pathargama", "Poreyahat", "Sundarpahari", "Thakur Gangti"],
  Dumka: ["Dumka", "Gopikandar", "Jama", "Jarmundi", "Kathikund", "Masalia", "Ramgarh", "Ranishwar", "Saraiyahat", "Shikaripara"],
  Deoghar: ["Deoghar", "Devipur", "Karon", "Madhupur", "Margomunda", "Mohanpur", "Palojori", "Sarath", "Sarwan", "Sonaraithari"],
  Sahibganj: ["Barhait", "Barharwa", "Borio", "Mandro", "Pathna", "Rajmahal", "Sahibganj", "Taljhari", "Udhwa"],
  Pakur: ["Amrapara", "Hiranpur", "Littipara", "Maheshpur", "Pakur", "Pakuria"],
  Bhagalpur: ["Bihpur", "Gopalpur", "Goradih", "Ismailpur", "Jagdishpur", "Kahalgaon", "Kharik", "Narayanpur", "Nathnagar", "Naugachhia", "Pirpainti", "Rangra Chowk", "Sabour", "Sanhaula", "Shahkund", "Sultanganj"],
  Banka: ["Amarpur", "Banka", "Barahat", "Baunsi", "Belhar", "Chandan", "Dhoraiya", "Fullidumar", "Katoria", "Rajaun", "Shambhuganj"],
};

const STATE_HI_ALIASES: Record<string, string> = {
  "उत्तर प्रदेश": "uttar pradesh",
  "बिहार": "bihar",
  "झारखंड": "jharkhand",
  "झारखण्ड": "jharkhand",
  "मध्य प्रदेश": "madhya pradesh",
  "राजस्थान": "rajasthan",
  "हरियाणा": "haryana",
  "पंजाब": "punjab",
  "महाराष्ट्र": "maharashtra",
  "गुजरात": "gujarat",
  "छत्तीसगढ़": "chhattisgarh",
  "उत्तराखंड": "uttarakhand",
  "हिमाचल प्रदेश": "himachal pradesh",
  "पश्चिम बंगाल": "west bengal",
  "ओडिशा": "odisha",
  "आंध्र प्रदेश": "andhra pradesh",
  "तेलंगाना": "telangana",
  "कर्नाटक": "karnataka",
  "केरल": "kerala",
  "तमिलनाडु": "tamil nadu",
  "असम": "assam",
  "गोवा": "goa",
  "दिल्ली": "delhi",
};

const DISTRICT_HI_ALIASES: Record<string, string> = {
  "गोड्डा": "godda",
  "दुमका": "dumka",
  "देवघर": "deoghar",
  "साहिबगंज": "sahibganj",
  "पाकुड़": "pakur",
  "रांची": "ranchi",
  "राँची": "ranchi",
  "धनबाद": "dhanbad",
  "गिरिडीह": "giridih",
  "बोकारो": "bokaro",
  "जामताड़ा": "jamtara",
  "हजारीबाग": "hazaribagh",
  "पलामू": "palamu",
  "गढ़वा": "garhwa",
  "गुमला": "gumla",
  "कोडरमा": "koderma",
  "लातेहार": "latehar",
  "लोहरदगा": "lohardaga",
  "रामगढ़": "ramgarh",
  "चतरा": "chatra",
  "खूंटी": "khunti",
  "सिमडेगा": "simdega",
  "लखनऊ": "lucknow",
  "बाराबंकी": "barabanki",
  "वाराणसी": "varanasi",
  "कानपुर": "kanpur nagar",
  "प्रयागराज": "prayagraj",
  "आगरा": "agra",
  "गोरखपुर": "gorakhpur",
  "अयोध्या": "ayodhya",
  "पटना": "patna",
  "भागलपुर": "bhagalpur",
  "बांका": "banka",
  "बाँका": "banka",
  "गया": "gaya",
  "नालंदा": "nalanda",
  "मुजफ्फरपुर": "muzaffarpur",
  "दरभंगा": "darbhanga",
  "पूर्णिया": "purnia",
  "कटिहार": "katihar",
  "सीहोर": "sehore",
  "इंदौर": "indore",
  "भोपाल": "bhopal",
  "उज्जैन": "ujjain",
  "जबलपुर": "jabalpur",
  "जयपुर": "jaipur",
  "पुणे": "pune",
  "नाशिक": "nashik",
  "नागपुर": "nagpur",
  "लुधियाना": "ludhiana",
  "करनाल": "karnal",
};

export const DISTRICT_COORDINATES: Record<string, { lat: number; lng: number }> = {
  godda: { lat: 24.8267, lng: 87.2142 },
  dumka: { lat: 24.2676, lng: 87.2497 },
  deoghar: { lat: 24.4828, lng: 86.6997 },
  sahibganj: { lat: 25.2425, lng: 87.6416 },
  pakur: { lat: 24.6336, lng: 87.8482 },
  ranchi: { lat: 23.3441, lng: 85.3096 },
  dhanbad: { lat: 23.7957, lng: 86.4304 },
  bokaro: { lat: 23.6693, lng: 86.1511 },
  giridih: { lat: 24.1913, lng: 86.3082 },
  hazaribagh: { lat: 23.9925, lng: 85.3637 },
  jamtara: { lat: 23.9631, lng: 86.803 },
  palamu: { lat: 24.0419, lng: 84.0695 },
  "east singhbhum": { lat: 22.8046, lng: 86.2029 },
  "west singhbhum": { lat: 22.5519, lng: 85.8082 },
  bhagalpur: { lat: 25.2425, lng: 86.9842 },
  banka: { lat: 24.8878, lng: 86.9222 },
  patna: { lat: 25.5941, lng: 85.1376 },
  gaya: { lat: 24.7914, lng: 85.0002 },
  nalanda: { lat: 25.1357, lng: 85.4426 },
  muzaffarpur: { lat: 26.1209, lng: 85.3647 },
  purnia: { lat: 25.7771, lng: 87.4753 },
  katihar: { lat: 25.5541, lng: 87.5686 },
  lucknow: { lat: 26.8467, lng: 80.9462 },
  barabanki: { lat: 26.9268, lng: 81.1839 },
  varanasi: { lat: 25.3176, lng: 82.9739 },
  sehore: { lat: 23.2032, lng: 77.0844 },
  indore: { lat: 22.7196, lng: 75.8577 },
  bhopal: { lat: 23.2599, lng: 77.4126 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  pune: { lat: 18.5204, lng: 73.8567 },
  nashik: { lat: 19.9975, lng: 73.7898 },
  ludhiana: { lat: 30.901, lng: 75.8573 },
  karnal: { lat: 29.6857, lng: 76.9905 },
};

export function normalizeLocationKey(value: string | null | undefined, type: "state" | "district" = "district"): string {
  const cleaned = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s*(district|ज़िला|जिला|state|राज्य)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  if (type === "state" && STATE_HI_ALIASES[cleaned]) return STATE_HI_ALIASES[cleaned];
  if (type === "district" && DISTRICT_HI_ALIASES[cleaned]) return DISTRICT_HI_ALIASES[cleaned];
  // Also check raw stripped Hindi key
  const raw = String(value || "").trim().toLowerCase();
  if (type === "state" && STATE_HI_ALIASES[raw]) return STATE_HI_ALIASES[raw];
  if (type === "district" && DISTRICT_HI_ALIASES[raw]) return DISTRICT_HI_ALIASES[raw];
  return cleaned;
}

export function resolveCanonicalStateName(stateName: string): string {
  const key = normalizeLocationKey(stateName, "state");
  const found = INDIA_STATES.find((s) => s.name.toLowerCase() === key);
  return found ? found.name : stateName;
}

export function locationNamesMatch(
  a: string | null | undefined,
  b: string | null | undefined,
  type: "state" | "district" = "district"
): boolean {
  const na = normalizeLocationKey(a, type);
  const nb = normalizeLocationKey(b, type);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

export function findStateCoordinates(stateName: string): { lat: number; lng: number } {
  const canonical = normalizeLocationKey(stateName, "state");
  const found = INDIA_STATES.find((s) => s.name.toLowerCase() === canonical);
  return found ? { lat: found.lat, lng: found.lng } : { lat: 25.5941, lng: 85.1376 };
}

export function findDistrictCoordinates(districtName: string, stateName: string): { lat: number; lng: number } {
  const distKey = normalizeLocationKey(districtName, "district");
  if (distKey && DISTRICT_COORDINATES[distKey]) {
    return DISTRICT_COORDINATES[distKey];
  }
  return findStateCoordinates(stateName);
}

export async function geocodeLocationWithOsm(
  village: string,
  block: string,
  district: string,
  state: string
): Promise<{ lat: number; lng: number } | null> {
  const queries = [
    [village, block, district, state, "India"].filter(Boolean).join(", "),
    [district, state, "India"].filter(Boolean).join(", "),
  ].filter(Boolean);

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`,
        {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        }
      );
      window.clearTimeout(timeoutId);
      if (!res.ok) continue;
      const results = (await res.json()) as Array<{ lat?: string; lon?: string }>;
      const first = results?.[0];
      if (first?.lat && first?.lon) {
        const lat = Number(first.lat);
        const lng = Number(first.lon);
        if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
          return { lat, lng };
        }
      }
    } catch {
      // ignore geocoding network/abort error and try fallback
    }
  }
  return null;
}

export async function reverseGeocodeWithOsm(
  lat: number,
  lng: number
): Promise<{
  state?: string;
  district?: string;
  block?: string;
  panchayat?: string;
  village?: string;
}> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&zoom=14&addressdetails=1`,
      {
        headers: {
          Accept: "application/json",
        },
      }
    );
    if (!res.ok) return {};
    const data = (await res.json()) as {
      address?: Record<string, string>;
    };
    const addr = data.address || {};
    const rawState = addr.state || "";
    const matchedState =
      INDIA_STATES.find((s) => s.name.toLowerCase() === rawState.toLowerCase())?.name || rawState;
    const rawDistrict = (addr.state_district || addr.county || "").replace(/\s*District$/i, "").trim();
    const block = addr.subdistrict || addr.tehsil || addr.block || addr.county || "";
    const village = addr.village || addr.hamlet || addr.town || addr.suburb || addr.city || "";
    return {
      state: matchedState,
      district: rawDistrict,
      block,
      panchayat: village,
      village,
    };
  } catch {
    return {};
  }
}

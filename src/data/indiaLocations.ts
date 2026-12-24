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

export interface VillageDirectoryEntry {
  name: string;
  aliases?: string[];
  lat?: number;
  lng?: number;
  postcode?: string;
}

export interface PanchayatDirectoryEntry {
  name: string;
  aliases?: string[];
  lat?: number;
  lng?: number;
  postcode?: string;
  villages: VillageDirectoryEntry[];
}

export interface LocationCandidate {
  id: string;
  label: string;
  state: string;
  district: string;
  block: string;
  panchayat: string;
  village: string;
  postcode?: string;
  lat: number;
  lng: number;
  precision: "village" | "panchayat" | "block" | "district" | "state";
  source: "verified" | "photon" | "nominatim";
}

export const BLOCK_COORDINATES: Record<string, { lat: number; lng: number; postcode?: string }> = {
  "godda:pathargama": { lat: 24.9241, lng: 87.2542, postcode: "814147" },
  "godda:godda": { lat: 24.8267, lng: 87.2142, postcode: "814133" },
  "godda:mahagama": { lat: 25.0218, lng: 87.3095, postcode: "814154" },
  "godda:poreyahat": { lat: 24.6967, lng: 87.1774, postcode: "814153" },
  "godda:basantrai": { lat: 24.9746, lng: 87.1419, postcode: "814155" },
  "godda:boarijor": { lat: 25.0419, lng: 87.4209, postcode: "814165" },
  "godda:meherma": { lat: 25.1345, lng: 87.3679, postcode: "814160" },
  "godda:thakur gangti": { lat: 25.1583, lng: 87.4792, postcode: "813208" },
  "godda:sundarpahari": { lat: 24.7541, lng: 87.4193, postcode: "814156" },
};

/**
 * Verified administrative Gram Panchayat -> Village hierarchy (keyed as `district:block` lowercase).
 * Includes real official spellings plus common Hindi/phonetic aliases so rural farmers match accurately.
 */
export const VERIFIED_BLOCK_PANCHAYATS: Record<
  string,
  { state: string; district: string; block: string; panchayats: PanchayatDirectoryEntry[] }
> = {
  "godda:pathargama": {
    state: "Jharkhand",
    district: "Godda",
    block: "Pathargama",
    panchayats: [
      {
        name: "Korka Ghat",
        aliases: ["Korka", "Korkaghat", "कोरका", "कोरका घाट", "कोरकाघाट"],
        lat: 24.8273,
        lng: 87.2363,
        postcode: "814133",
        villages: [
          {
            name: "Kanhaipakaria",
            aliases: [
              "Kanhaipakriya",
              "Kanhi Pakaria",
              "Kanhi Prakriya",
              "Kanhaipakria",
              "Kanhai Pakaria",
              "Kanhai Pakriya",
              "कन्हाईपकरिया",
              "कन्हाई पकड़िया",
              "कान्ही प्रक्रिया",
            ],
            lat: 24.8273,
            lng: 87.2363,
            postcode: "814133",
          },
          {
            name: "Korkaghat",
            aliases: ["Korka", "Korka Ghat", "कोरका", "कोरका घाट", "कोरकाघाट"],
            lat: 24.8273,
            lng: 87.2363,
            postcode: "814133",
          },
          { name: "Amad Khani", aliases: ["Amadkhani", "अमादखानी", "अमाद खानी"] },
          { name: "Chakwa", aliases: ["चकवा"] },
          { name: "Chamra Koli", aliases: ["Chamrakoli", "चमराकोली", "चमरा कोली"] },
          { name: "Dighi", aliases: ["डीघी"] },
          { name: "Sanatan", aliases: ["सनातन"] },
          { name: "Simariya", aliases: ["Simaria", "सिमरिया"] },
        ],
      },
      {
        name: "Pathargama",
        aliases: ["पथरगामा", "पत्थरगामा"],
        lat: 24.9241,
        lng: 87.2542,
        postcode: "814147",
        villages: [{ name: "Pathargama", aliases: ["पथरगामा"], lat: 24.9241, lng: 87.2542, postcode: "814147" }],
      },
      { name: "Boha", aliases: ["बोहा"], villages: [{ name: "Boha", aliases: ["बोहा"] }] },
      { name: "Chilara", aliases: ["चिलरा"], villages: [{ name: "Chilara", aliases: ["चिलरा"] }] },
      { name: "Chilkara Gowind", aliases: ["Chilkara Govind", "चिलकारा गोविंद"], villages: [{ name: "Chilkara Gowind", aliases: ["Chilkara Govind"] }] },
      { name: "Gangta Kala", aliases: ["Gangtakala", "गंगटा कला"], villages: [{ name: "Gangta Kala", aliases: ["Gangtakala"] }] },
      { name: "Ghat Kurawa", aliases: ["Ghatkurba", "घाट कुरवा"], villages: [{ name: "Ghat Kurawa", aliases: ["Ghatkurba"] }] },
      { name: "Kasturiya", aliases: ["Kasturia", "कस्तूरिया"], villages: [{ name: "Kasturiya", aliases: ["Kasturia"] }] },
      { name: "Lakhanpahari", aliases: ["Lakhan Pahari", "लखनपहाड़ी"], villages: [{ name: "Lakhanpahari", aliases: ["Lakhan Pahari"] }] },
      { name: "Latouna", aliases: ["लटौना"], villages: [{ name: "Latouna", aliases: ["लटौना"] }] },
      { name: "Maheshlitti", aliases: ["महेशलिट्टी"], villages: [{ name: "Maheshlitti", aliases: ["महेशलिट्टी"] }] },
      { name: "Malnistara", aliases: ["मालनिस्तारा"], villages: [{ name: "Malnistara", aliases: ["मालनिस्तारा"] }] },
      { name: "Manchhitar", aliases: ["मनछीतर"], villages: [{ name: "Manchhitar", aliases: ["मनछीतर"] }] },
      { name: "Pandua", aliases: ["पंडुआ"], villages: [{ name: "Pandua", aliases: ["पंडुआ"] }] },
      { name: "Paraspani", aliases: ["परसपानी"], villages: [{ name: "Paraspani", aliases: ["परसपानी"] }] },
      { name: "Pipra", aliases: ["पिपरा"], villages: [{ name: "Pipra", aliases: ["पिपरा"] }] },
      { name: "Ranipur", aliases: ["रानीपुर"], villages: [{ name: "Ranipur", aliases: ["रानीपुर"] }] },
      { name: "Sonarchak", aliases: ["सोनारचक"], villages: [{ name: "Sonarchak", aliases: ["सोनारचक"] }] },
      { name: "Wishaha", aliases: ["Bisaha", "बिसाहा", "विसाहा"], villages: [{ name: "Wishaha", aliases: ["Bisaha", "बिसाहा"] }] },
    ],
  },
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
  const raw = String(value || "").trim().toLowerCase();
  if (type === "state" && STATE_HI_ALIASES[raw]) return STATE_HI_ALIASES[raw];
  if (type === "district" && DISTRICT_HI_ALIASES[raw]) return DISTRICT_HI_ALIASES[raw];
  return cleaned;
}

const BLOCK_HI_ALIASES: Record<string, string> = {
  "पथरगामा": "pathargama",
  "पत्थरगामा": "pathargama",
  "गोड्डा": "godda",
  "महागामा": "mahagama",
  "पोड़ैयाहाट": "poreyahat",
  "बसंतराय": "basantrai",
  "बोआरीजोर": "boarijor",
  "मेहरमा": "meherma",
  "ठाकुरगंगटी": "thakur gangti",
  "सुंदरपहाड़ी": "sundarpahari",
};

function normalizeBlockKey(block: string | null | undefined): string {
  const cleaned = String(block || "")
    .trim()
    .toLowerCase()
    .replace(/\s*(block|प्रखंड|प्रखण्ड|tehsil|subdistrict)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return BLOCK_HI_ALIASES[cleaned] || cleaned;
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

export function findBlockCoordinates(
  blockName: string,
  districtName: string,
  stateName: string
): { lat: number; lng: number; precision: "block" | "district" | "state"; postcode?: string } {
  const distKey = normalizeLocationKey(districtName, "district");
  const blockKey = normalizeBlockKey(blockName);
  const combo = `${distKey}:${blockKey}`;
  if (BLOCK_COORDINATES[combo]) {
    return {
      lat: BLOCK_COORDINATES[combo].lat,
      lng: BLOCK_COORDINATES[combo].lng,
      precision: "block",
      postcode: BLOCK_COORDINATES[combo].postcode,
    };
  }
  if (distKey && DISTRICT_COORDINATES[distKey]) {
    return { ...DISTRICT_COORDINATES[distKey], precision: "district" };
  }
  return { ...findStateCoordinates(stateName), precision: "state" };
}

export function getPanchayatOptions(district: string, block: string): PanchayatDirectoryEntry[] {
  const key = `${normalizeLocationKey(district, "district")}:${normalizeBlockKey(block)}`;
  return VERIFIED_BLOCK_PANCHAYATS[key]?.panchayats || [];
}

export function getVillageOptions(
  district: string,
  block: string,
  panchayat: string
): VillageDirectoryEntry[] {
  const list = getPanchayatOptions(district, block);
  const pNorm = panchayat.trim().toLowerCase();
  if (!pNorm) return [];
  const found = list.find(
    (p) =>
      p.name.toLowerCase() === pNorm ||
      p.aliases?.some((al) => al.toLowerCase() === pNorm) ||
      p.name.toLowerCase().includes(pNorm) ||
      pNorm.includes(p.name.toLowerCase())
  );
  return found ? found.villages : [];
}

function compactText(val: string): string {
  return String(val || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]/g, "");
}

function fuzzyIncludes(haystack: string, needle: string): boolean {
  if (!needle) return false;
  const h = compactText(haystack);
  const n = compactText(needle);
  if (!h || !n) return false;
  if (h.includes(n) || n.includes(h)) return true;
  // Simple bigram similarity for rural spelling variants like "kanhi prakriya" vs "kanhaipakaria"
  if (n.length < 4 || h.length < 4) return false;
  const bigrams = new Set<string>();
  for (let i = 0; i < n.length - 1; i++) bigrams.add(n.slice(i, i + 2));
  let hits = 0;
  for (const bg of bigrams) {
    if (h.includes(bg)) hits++;
  }
  return hits / bigrams.size >= 0.62;
}

export function searchLocalRuralDirectory(
  rawQuery: string,
  filters?: { state?: string; district?: string; block?: string }
): LocationCandidate[] {
  const q = rawQuery.trim();
  if (q.length < 2) return [];
  const qLower = q.toLowerCase();
  const stateFilter = filters?.state ? normalizeLocationKey(filters.state, "state") : "";
  const distFilter = filters?.district ? normalizeLocationKey(filters.district, "district") : "";
  const blockFilter = filters?.block ? normalizeBlockKey(filters.block) : "";

  const hits: Array<{ score: number; candidate: LocationCandidate }> = [];

  for (const entry of Object.values(VERIFIED_BLOCK_PANCHAYATS)) {
    const entryStateKey = normalizeLocationKey(entry.state, "state");
    const entryDistKey = normalizeLocationKey(entry.district, "district");
    const entryBlockKey = normalizeBlockKey(entry.block);
    const blockCoords = BLOCK_COORDINATES[`${entryDistKey}:${entryBlockKey}`] ||
      findDistrictCoordinates(entry.district, entry.state);

    let contextBonus = 0;
    if (stateFilter && entryStateKey === stateFilter) contextBonus += 3;
    if (distFilter && entryDistKey === distFilter) contextBonus += 4;
    if (blockFilter && entryBlockKey === blockFilter) contextBonus += 5;

    for (const p of entry.panchayats) {
      const pCoords =
        p.lat && p.lng
          ? { lat: p.lat, lng: p.lng }
          : { lat: blockCoords.lat, lng: blockCoords.lng };
      const pPostcode = p.postcode || (blockCoords as { postcode?: string }).postcode || "";

      // Check villages first (highest priority)
      for (const v of p.villages) {
        const namesToCheck = [v.name, ...(v.aliases || [])];
        const exactHit = namesToCheck.some(
          (nm) => nm.toLowerCase() === qLower || compactText(nm) === compactText(q)
        );
        const partialHit =
          !exactHit &&
          namesToCheck.some(
            (nm) => nm.toLowerCase().includes(qLower) || fuzzyIncludes(nm, q)
          );
        const pinHit = Boolean(v.postcode && v.postcode === q);

        if (exactHit || partialHit || pinHit) {
          const lat = v.lat ?? pCoords.lat;
          const lng = v.lng ?? pCoords.lng;
          const postcode = v.postcode || pPostcode;
          hits.push({
            score: (exactHit ? 100 : pinHit ? 80 : 65) + contextBonus,
            candidate: {
              id: `verified_v_${entryDistKey}_${entryBlockKey}_${p.name}_${v.name}`.toLowerCase(),
              label: [v.name, p.name, entry.block, entry.district, entry.state]
                .filter(Boolean)
                .join(", ") + (postcode ? ` (${postcode})` : ""),
              state: entry.state,
              district: entry.district,
              block: entry.block,
              panchayat: p.name,
              village: v.name,
              postcode,
              lat,
              lng,
              precision: v.lat && v.lng ? "village" : "panchayat",
              source: "verified",
            },
          });
        }
      }

      // Check Panchayat names
      const pNames = [p.name, ...(p.aliases || [])];
      const pExact = pNames.some(
        (nm) => nm.toLowerCase() === qLower || compactText(nm) === compactText(q)
      );
      const pPartial =
        !pExact &&
        pNames.some(
          (nm) => nm.toLowerCase().includes(qLower) || fuzzyIncludes(nm, q)
        );
      if (pExact || pPartial) {
        hits.push({
          score: (pExact ? 85 : 50) + contextBonus,
          candidate: {
            id: `verified_p_${entryDistKey}_${entryBlockKey}_${p.name}`.toLowerCase(),
            label: `${p.name} (पंचायत), ${entry.block}, ${entry.district}, ${entry.state}` +
              (pPostcode ? ` (${pPostcode})` : ""),
            state: entry.state,
            district: entry.district,
            block: entry.block,
            panchayat: p.name,
            village: "",
            postcode: pPostcode,
            lat: pCoords.lat,
            lng: pCoords.lng,
            precision: "panchayat",
            source: "verified",
          },
        });
      }
    }

    // Check Block match
    if (
      entry.block.toLowerCase().includes(qLower) ||
      fuzzyIncludes(entry.block, q)
    ) {
      hits.push({
        score: (entry.block.toLowerCase() === qLower ? 75 : 40) + contextBonus,
        candidate: {
          id: `verified_b_${entryDistKey}_${entryBlockKey}`.toLowerCase(),
          label: `${entry.block} (ब्लॉक), ${entry.district}, ${entry.state}`,
          state: entry.state,
          district: entry.district,
          block: entry.block,
          panchayat: "",
          village: "",
          postcode: (blockCoords as { postcode?: string }).postcode || "",
          lat: blockCoords.lat,
          lng: blockCoords.lng,
          precision: "block",
          source: "verified",
        },
      });
    }
  }

  return hits
    .sort((a, b) => b.score - a.score)
    .map((h) => h.candidate)
    .slice(0, 8);
}

export async function searchLocationsApi(params: {
  q?: string;
  state?: string;
  district?: string;
  block?: string;
  village?: string;
}): Promise<LocationCandidate[]> {
  try {
    const url = new URL("/api/location/search", window.location.origin);
    if (params.q?.trim()) url.searchParams.set("q", params.q.trim());
    if (params.state?.trim()) url.searchParams.set("state", params.state.trim());
    if (params.district?.trim()) url.searchParams.set("district", params.district.trim());
    if (params.block?.trim()) url.searchParams.set("block", params.block.trim());
    if (params.village?.trim()) url.searchParams.set("village", params.village.trim());

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7500);
    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: LocationCandidate[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

export async function geocodeLocationWithOsm(
  village: string,
  block: string,
  district: string,
  state: string
): Promise<{ lat: number; lng: number } | null> {
  // 1. Check verified local rural directory first for instant exact match
  if (village.trim()) {
    const localHits = searchLocalRuralDirectory(village, { state, district, block });
    const exactVillage = localHits.find(
      (h) => h.precision === "village" && h.source === "verified"
    );
    if (exactVillage) {
      return { lat: exactVillage.lat, lng: exactVillage.lng };
    }
  }

  // 2. Query our reliable server-side Photon + Nominatim proxy
  const results = await searchLocationsApi({ village, block, district, state });
  const first = results[0];
  if (first && Number.isFinite(first.lat) && Number.isFinite(first.lng)) {
    return { lat: first.lat, lng: first.lng };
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
  postcode?: string;
  displayName?: string;
  source?: string;
}> {
  try {
    const url = new URL("/api/location/reverse", window.location.origin);
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lng", String(lng));

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7500);
    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);
    if (!res.ok) return {};
    const data = (await res.json()) as {
      state?: string;
      district?: string;
      block?: string;
      panchayat?: string;
      village?: string;
      postcode?: string;
      displayName?: string;
      source?: string;
    };
    const matchedState = data.state ? resolveCanonicalStateName(data.state) : "";
    return {
      state: matchedState || undefined,
      district: data.district || undefined,
      block: data.block || undefined,
      panchayat: data.panchayat || undefined,
      village: data.village || undefined,
      postcode: data.postcode || undefined,
      displayName: data.displayName || undefined,
      source: data.source || undefined,
    };
  } catch {
    return {};
  }
}

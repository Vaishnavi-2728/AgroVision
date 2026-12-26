import { AnalysisRecord, ChatSession, DailyForecast, FarmerSettings, SupportedLanguage } from '../types';

export const ASSETS = {
  heroCanopy: '/src/assets/images/hero_canopy_dark_1798105859077.jpg',
  landingSunrise: '/src/assets/images/landing_farm_sunrise_1798106920699.jpg',
  robotMascot: '/src/assets/images/agro_robot_mascot_1798106921739.jpg',
  robotStudio: '/src/assets/images/agrobot_studio_hero_1798107289713.jpg',
  riceLeaf: '/src/assets/images/crop_rice_leaf_1798105858624.jpg',
  wheatLeaf: '/src/assets/images/crop_wheat_leaf_1798105858029.jpg',
  tomatoLeaf: '/src/assets/images/crop_tomato_leaf_1798105859862.jpg',
  maizeLeaf: '/src/assets/images/crop_maize_leaf_1798105857434.jpg',
};

export const SAMPLE_SPECIMENS = [
  {
    id: 'sample-rice',
    label: 'Rice (Blast)',
    cropType: 'Rice (Paddy)',
    plantPart: 'Leaf',
    imageUrl: ASSETS.riceLeaf,
  },
  {
    id: 'sample-wheat',
    label: 'Wheat (Tan Spot)',
    cropType: 'Wheat',
    plantPart: 'Leaf',
    imageUrl: ASSETS.wheatLeaf,
  },
  {
    id: 'sample-tomato',
    label: 'Tomato (Blight)',
    cropType: 'Tomato',
    plantPart: 'Leaf',
    imageUrl: ASSETS.tomatoLeaf,
  },
  {
    id: 'sample-maize',
    label: 'Maize (Healthy)',
    cropType: 'Corn (Maize)',
    plantPart: 'Leaf',
    imageUrl: ASSETS.maizeLeaf,
  },
];

export const CROP_TYPES = [
  'Rice (Paddy)',
  'Wheat',
  'Tomato',
  'Corn (Maize)',
  'Cotton',
  'Chilli',
  'Potato',
  'Sugarcane',
];

export const PLANT_PARTS = ['Leaf', 'Stem', 'Fruit', 'Root', 'Panicle'];

export const AI_MODELS = [
  { id: 'Sanox - AgriDetect', desc: 'Fast field triage across 38 crop pathogens' },
  { id: 'AgroVision DeepScan', desc: 'High-sensitivity lesion & early blight analysis' },
  { id: 'FloraGuard Multimodal', desc: 'Combined nutrient stress & disease differentiation' },
];

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  English: 'English',
  Telugu: 'తెలుగు (Telugu)',
  Hindi: 'हिन्दी (Hindi)',
  Tamil: 'தமிழ் (Tamil)',
  Kannada: 'ಕನ್ನಡ (Kannada)',
};

export const NAV_TRANSLATIONS: Record<
  SupportedLanguage,
  {
    dashboard: string;
    detection: string;
    monitoring: string;
    assistant: string;
    weather: string;
    reports: string;
    history: string;
    settings: string;
    welcomeTitle: string;
    welcomeSubtitle: string;
    analyzePlant: string;
    askAssistant: string;
    viewReports: string;
  }
> = {
  English: {
    dashboard: 'Dashboard',
    detection: 'Disease Detection',
    monitoring: 'Crop Monitoring',
    assistant: 'AI Assistant',
    weather: 'Weather Advisory',
    reports: 'Reports',
    history: 'Analysis History',
    settings: 'Settings',
    welcomeTitle: 'Welcome to AgroVision',
    welcomeSubtitle:
      'Monitor your crops, detect plant diseases instantly, track local weather advisories for Kanuru, AP, and get actionable farming guidance in your language.',
    analyzePlant: 'Analyze Plant',
    askAssistant: 'Ask AI Assistant',
    viewReports: 'View Reports',
  },
  Telugu: {
    dashboard: 'డాష్‌బోర్డ్',
    detection: 'వ్యాధి గుర్తింపు',
    monitoring: 'పంట పర్యవేక్షణ',
    assistant: 'AI సహాయకుడు',
    weather: 'వాతావరణ సలహా',
    reports: 'నివేదికలు',
    history: 'విశ్లేషణ చరిత్ర',
    settings: 'సెట్టింగ్‌లు',
    welcomeTitle: 'AgroVision కు స్వాగతం',
    welcomeSubtitle:
      'మీ పంటలను పర్యవేక్షించండి, మొక్కల వ్యాధులను తక్షణమే గుర్తించండి మరియు కానూరు, ఆంధ్రప్రదేశ్ వాతావరణ సలహాలను మీ భాషలో పొందండి.',
    analyzePlant: 'మొక్కను విశ్లేషించండి',
    askAssistant: 'AI సహాయకుడిని అడగండి',
    viewReports: 'నివేదికలు చూడండి',
  },
  Hindi: {
    dashboard: 'डैशबोर्ड',
    detection: 'रोग पहचान',
    monitoring: 'फसल निगरानी',
    assistant: 'AI सहायक',
    weather: 'मौसम सलाह',
    reports: 'रिपोर्ट्स',
    history: 'विश्लेषण इतिहास',
    settings: 'सेटिंग्स',
    welcomeTitle: 'AgroVision में आपका स्वागत है',
    welcomeSubtitle:
      'अपनी फसलों की निगरानी करें, पौधों के रोगों की तुरंत पहचान करें और कानूर, आंध्र प्रदेश के लिए मौसम व खेती की सलाह अपनी भाषा में पाएं।',
    analyzePlant: 'पौधे की जांच करें',
    askAssistant: 'AI सहायक से पूछें',
    viewReports: 'रिपोर्ट देखें',
  },
  Tamil: {
    dashboard: 'முகப்புப் பலகை',
    detection: 'நோய் கண்டறிதல்',
    monitoring: 'பயிர் கண்காணிப்பு',
    assistant: 'AI உதவியாளர்',
    weather: 'வானிலை ஆலோசனை',
    reports: 'அறிக்கைகள்',
    history: 'பகுப்பாய்வு வரலாறு',
    settings: 'அமைப்புகள்',
    welcomeTitle: 'AgroVision-க்கு வரவேற்கிறோம்',
    welcomeSubtitle:
      'உங்கள் பயிர்களைக் கண்காணிக்கவும், இலை நோய்களை உடனடியாகக் கண்டறியவும், உள்ளூர் வானிலை ஆலோசனைகளை உங்கள் மொழியில் பெறவும்.',
    analyzePlant: 'பயிரை ஆய்வு செய்',
    askAssistant: 'AI உதவியாளரிடம் கேள்',
    viewReports: 'அறிக்கைகளைப் பார்',
  },
  Kannada: {
    dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    detection: 'ರೋಗ ಪತ್ತೆ',
    monitoring: 'ಬೆಳೆ ಮೇಲ್ವಿಚಾರಣೆ',
    assistant: 'AI ಸಹಾಯಕ',
    weather: 'ಹವಾಮಾನ ಸಲಹೆ',
    reports: 'ವರದಿಗಳು',
    history: 'ವಿಶ್ಲೇಷಣಾ ಇತಿಹಾಸ',
    settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    welcomeTitle: 'AgroVision ಗೆ ಸ್ವಾಗತ',
    welcomeSubtitle:
      'ನಿಮ್ಮ ಬೆಳೆಗಳನ್ನು ಮೇಲ್ವಿಚಾರಣೆ ಮಾಡಿ, ಸಸ್ಯ ರೋಗಗಳನ್ನು ತಕ್ಷಣ ಪತ್ತೆ ಮಾಡಿ ಮತ್ತು ಸ್ಥಳೀಯ ಹವಾಮಾನ ಸಲಹೆಗಳನ್ನು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಪಡೆಯಿರಿ.',
    analyzePlant: 'ಸಸ್ಯವನ್ನು ಪರೀಕ್ಷಿಸಿ',
    askAssistant: 'AI ಸಹಾಯಕರನ್ನು ಕೇಳಿ',
    viewReports: 'ವರದಿಗಳನ್ನು ನೋಡಿ',
  },
};

export const INITIAL_SETTINGS: FarmerSettings = {
  fullName: 'Ramesh Rao',
  phone: '+91 98480 41290',
  email: 'ramesh.kanuru@agrovision.farm',
  location: '',
  farmSize: '4.5 Acres',
  language: 'English',
  voiceSpeed: 'Normal',
  weatherAlerts: true,
  outbreakAlerts: true,
  weeklyReports: true,
};

export const INITIAL_ANALYSIS_RECORDS: AnalysisRecord[] = [
  {
    id: 'AV-CT2027',
    cropName: 'Wheat',
    plantPart: 'Leaf',
    diseaseName: 'Tan Spot',
    scientificName: 'Pyrenophora tritici-repentis',
    status: 'Diseased',
    confidence: 85,
    severity: 'Moderate',
    date: '2026-12-24',
    time: '09:42 AM',
    modelUsed: 'Sanox - AgriDetect',
    imageUrl: ASSETS.wheatLeaf,
    summary:
      'Tan-to-brown oval necrotic lesions bordered by distinct chlorotic yellow halos are visible along the mid-lamina. Pattern strongly matches moderate-stage fungal Tan Spot infection favored by overnight dew.',
    immediateAction: 'Isolate heavily spotted border rows and apply a preventive foliar fungicide before humid evening conditions.',
    symptoms: [
      'Diamond-to-oval tan lesions centered with small dark necrotic specks',
      'Prominent yellow chlorotic halo expanding along leaf veins',
      'Localized tip drying on lower canopy foliage',
    ],
    organicTreatments: [
      'Foliar spray of Trichoderma viride (5g/L water) in early morning hours',
      'Neem oil emulsion (3ml/L with mild soap surfactant) to slow spore spread',
      'Remove heavily blighted lower leaves to improve airflow across rows',
    ],
    chemicalTreatments: [
      'Azoxystrobin + Propiconazole at labeled dose during calm wind (< 10 km/h)',
      'Mancozeb 75% WP protectant spray every 10–12 days if dew persists',
    ],
    prevention: [
      'Rotate wheat with non-host legumes or oilseeds next season',
      'Incorporate or clear infected crop residue post-harvest',
      'Avoid overhead sprinkler irrigation late in the afternoon',
    ],
  },
  {
    id: 'AV-CT2026',
    cropName: 'Tomato',
    plantPart: 'Leaf',
    diseaseName: 'Early Blight',
    scientificName: 'Alternaria solani',
    status: 'Diseased',
    confidence: 91,
    severity: 'High',
    date: '2026-12-24',
    time: '08:15 AM',
    modelUsed: 'AgroVision DeepScan',
    imageUrl: ASSETS.tomatoLeaf,
    summary:
      'Classic concentric target-ring lesion with dark sporulating center and yellow advancing margin detected on a mature leaflet. High overnight humidity in Kanuru (84% forecast) raises rapid spread risk.',
    immediateAction: 'Prune affected lower leaflets immediately and apply a copper or chlorothalonil protectant spray.',
    symptoms: [
      'Distinct concentric bullseye rings spanning 12–18mm diameter',
      'Dark olive-brown necrotic core with soft yellow chlorotic ring',
      'Tiny satellite pin-prick lesions forming near leaflet edges',
    ],
    organicTreatments: [
      'Copper oxychloride organic-approved spray at 2.5g/L targeting lower canopy',
      'Bacillus subtilis bio-fungicide rotation every 7 days during humid spells',
      'Apply dry straw mulch around base to prevent soil splash onto foliage',
    ],
    chemicalTreatments: [
      'Chlorothalonil 75% WP or Azoxystrobin following label pre-harvest intervals',
      'Alternate fungicide modes of action to prevent pathogen resistance',
    ],
    prevention: [
      'Maintain 60cm spacing and stake plants to elevate leaves off damp soil',
      'Irrigate strictly at the root zone via drip lines during morning hours',
      'Use certified blight-tolerant hybrid seedlings for the next planting',
    ],
  },
  {
    id: 'AV-CT2025',
    cropName: 'Rice (Paddy)',
    plantPart: 'Leaf',
    diseaseName: 'Rice Leaf Blast',
    scientificName: 'Magnaporthe oryzae',
    status: 'Diseased',
    confidence: 88,
    severity: 'High',
    date: '2026-12-23',
    time: '05:28 PM',
    modelUsed: 'Sanox - AgriDetect',
    imageUrl: ASSETS.riceLeaf,
    summary:
      'Multiple spindle- and diamond-shaped lesions with greyish centers and dark brown borders appear across the rice blade alongside dense dew retention. High moisture dramatically accelerates blast sporulation.',
    immediateAction: 'Pause top-dressing excess nitrogen fertilizer and schedule targeted Tricyclazole foliar protection.',
    symptoms: [
      'Spindle-shaped lesions with pointed ends and ash-grey centers',
      'Reddish-brown necrotic margins aligned with parallel veins',
      'Heavy surface dew droplets sustaining prolonged leaf wetness',
    ],
    organicTreatments: [
      'Pseudomonas fluorescens (10g/L) foliar spray at early tillering or boot stage',
      'Apply balanced potassium and silicon amendments to toughen leaf cuticles',
    ],
    chemicalTreatments: [
      'Tricyclazole 75% WP at recommended dose (0.6g/L) when spots first cluster',
      'Isoprothiolane 40% EC as an effective follow-up if wet weather continues',
    ],
    prevention: [
      'Split nitrogen fertilizer applications rather than applying heavy single doses',
      'Maintain shallow field drainage if standing water intensifies canopy humidity',
      'Scout field bunds and shaded edges twice weekly during foggy mornings',
    ],
  },
  {
    id: 'AV-CT2024',
    cropName: 'Corn (Maize)',
    plantPart: 'Leaf',
    diseaseName: 'Healthy Canopy',
    scientificName: 'N/A',
    status: 'Healthy',
    confidence: 96,
    severity: 'None',
    date: '2026-12-23',
    time: '11:05 AM',
    modelUsed: 'FloraGuard Multimodal',
    imageUrl: ASSETS.maizeLeaf,
    summary:
      'Leaf blade exhibits uniform deep chlorophyll pigmentation, taut parallel venation, and clean margins with no evidence of fungal pustules, bacterial streaks, or nutrient chlorosis.',
    immediateAction: 'Continue regular drip irrigation and weekly visual scouting during high-humidity evenings.',
    symptoms: [
      'Rich uniform emerald coloration across entire lamina',
      'Zero necrotic spots, water-soaked margins, or spore clusters',
      'Healthy dew bead dispersion indicating intact waxy cuticle',
    ],
    organicTreatments: [
      'No treatment required — maintain compost tea or vermicompost soil conditioning',
    ],
    chemicalTreatments: [
      'No fungicide or pesticide spray needed; conserve beneficial field insects',
    ],
    prevention: [
      'Keep field free of grassy weeds that can shelter fall armyworm moths',
      'Follow balanced NPK + zinc micronutrient schedule at knee-high stage',
      'Re-scan lower leaves after heavy rain or sustained overnight humidity',
    ],
  },
  {
    id: 'AV-CT2023',
    cropName: 'Wheat',
    plantPart: 'Leaf',
    diseaseName: 'Early Chlorosis Check',
    scientificName: 'Suspected nutrient or mild fungal stress',
    status: 'Uncertain',
    confidence: 58,
    severity: 'Low',
    date: '2026-12-22',
    time: '04:12 PM',
    modelUsed: 'AgroVision DeepScan',
    imageUrl: ASSETS.wheatLeaf,
    summary:
      'Borderline yellowing around tiny leaf flecks could represent early nitrogen deficiency or initial spore germination. Re-photograph under bright diffused daylight for higher diagnostic certainty.',
    immediateAction: 'Inspect 5–6 neighboring tillers and capture a closer daylight photograph of the underside of the leaf.',
    symptoms: [
      'Mild diffuse chlorotic mottling along mid-blade',
      'Faint speckling without fully matured necrotic rings',
    ],
    organicTreatments: [
      'Foliar micronutrient kelp extract spray if soil test confirms low trace minerals',
      'Preventive neem kernel extract spray if fungal spots widen over 48 hours',
    ],
    chemicalTreatments: [
      'Hold chemical fungicide until confirmed by clearer follow-up scan',
    ],
    prevention: [
      'Monitor soil moisture tension before top-dressing nitrogen',
      'Upload daylight images focusing cleanly on the transition zone of the spot',
    ],
  },
  {
    id: 'AV-CT2022',
    cropName: 'Corn (Maize)',
    plantPart: 'Leaf',
    diseaseName: 'Healthy Canopy',
    scientificName: 'N/A',
    status: 'Healthy',
    confidence: 94,
    severity: 'None',
    date: '2026-12-21',
    time: '07:50 AM',
    modelUsed: 'Sanox - AgriDetect',
    imageUrl: ASSETS.maizeLeaf,
    summary:
      'Strong vegetative vigor and unblemished leaf tissue observed across the upper tassel canopy. Current crop growth stage appears well supported by soil moisture.',
    immediateAction: 'Maintain standard fertigation schedule and inspect ear silks weekly.',
    symptoms: [
      'Firm upright leaf blade posture with strong midrib integrity',
      'Absence of rust pustules, borers, or aphid honeydew',
    ],
    organicTreatments: ['No intervention needed.'],
    chemicalTreatments: ['No chemical application advised.'],
    prevention: [
      'Continue regular irrigation timing before mid-morning heat',
      'Check perimeter rows for early signs of stem borer egg masses',
    ],
  },
];

export const WEEKLY_FORECAST: DailyForecast[] = [
  {
    id: 'day-1',
    day: 'Thu',
    date: '24 Dec',
    condition: 'Haze',
    high: 29,
    low: 25,
    feelsLike: 31,
    humidity: 51,
    windKmh: 15,
    rainProb: 0,
    uvIndex: 6,
    sprayWindow: '06:30 AM – 09:30 AM',
    sprayRating: 'Optimal',
    irrigationNote: 'Maintain normal morning drip schedule; avoid evening wetting.',
    hourlyTemps: [
      { hour: '06h', temp: 25, humidity: 82 },
      { hour: '09h', temp: 27, humidity: 68 },
      { hour: '12h', temp: 29, humidity: 51 },
      { hour: '15h', temp: 29, humidity: 48 },
      { hour: '18h', temp: 27, humidity: 66 },
      { hour: '21h', temp: 26, humidity: 79 },
      { hour: '00h', temp: 25, humidity: 84 },
    ],
  },
  {
    id: 'day-2',
    day: 'Fri',
    date: '25 Dec',
    condition: 'Clear Sky',
    high: 28,
    low: 20,
    feelsLike: 29,
    humidity: 46,
    windKmh: 11,
    rainProb: 5,
    uvIndex: 7,
    sprayWindow: '06:00 AM – 10:00 AM',
    sprayRating: 'Optimal',
    irrigationNote: 'Ideal drying breeze; suitable for preventive Tricyclazole or copper sprays.',
    hourlyTemps: [
      { hour: '06h', temp: 21, humidity: 72 },
      { hour: '09h', temp: 25, humidity: 58 },
      { hour: '12h', temp: 28, humidity: 46 },
      { hour: '15h', temp: 28, humidity: 43 },
      { hour: '18h', temp: 25, humidity: 54 },
      { hour: '21h', temp: 22, humidity: 66 },
      { hour: '00h', temp: 20, humidity: 71 },
    ],
  },
  {
    id: 'day-3',
    day: 'Sat',
    date: '26 Dec',
    condition: 'Partly Cloudy',
    high: 29,
    low: 19,
    feelsLike: 30,
    humidity: 54,
    windKmh: 14,
    rainProb: 15,
    uvIndex: 6,
    sprayWindow: '07:00 AM – 09:30 AM',
    sprayRating: 'Optimal',
    irrigationNote: 'Light afternoon cloud cover reduces evaporation slightly; adjust drip -10%.',
    hourlyTemps: [
      { hour: '06h', temp: 20, humidity: 76 },
      { hour: '09h', temp: 25, humidity: 61 },
      { hour: '12h', temp: 29, humidity: 54 },
      { hour: '15h', temp: 28, humidity: 56 },
      { hour: '18h', temp: 25, humidity: 65 },
      { hour: '21h', temp: 22, humidity: 74 },
      { hour: '00h', temp: 19, humidity: 79 },
    ],
  },
  {
    id: 'day-4',
    day: 'Sun',
    date: '27 Dec',
    condition: 'Clear Sky',
    high: 30,
    low: 18,
    feelsLike: 31,
    humidity: 44,
    windKmh: 9,
    rainProb: 0,
    uvIndex: 8,
    sprayWindow: '06:00 AM – 10:30 AM',
    sprayRating: 'Optimal',
    irrigationNote: 'Warm dry peak mid-afternoon; verify soil moisture on shallow-rooted tomato rows.',
    hourlyTemps: [
      { hour: '06h', temp: 19, humidity: 69 },
      { hour: '09h', temp: 25, humidity: 52 },
      { hour: '12h', temp: 30, humidity: 44 },
      { hour: '15h', temp: 30, humidity: 41 },
      { hour: '18h', temp: 26, humidity: 50 },
      { hour: '21h', temp: 21, humidity: 62 },
      { hour: '00h', temp: 18, humidity: 68 },
    ],
  },
  {
    id: 'day-5',
    day: 'Mon',
    date: '28 Dec',
    condition: 'Light Rain',
    high: 27,
    low: 21,
    feelsLike: 28,
    humidity: 78,
    windKmh: 22,
    rainProb: 65,
    uvIndex: 4,
    sprayWindow: 'Postpone spraying',
    sprayRating: 'Avoid',
    irrigationNote: 'Pause scheduled drip irrigation and check field drainage channels before noon.',
    hourlyTemps: [
      { hour: '06h', temp: 21, humidity: 84 },
      { hour: '09h', temp: 24, humidity: 79 },
      { hour: '12h', temp: 27, humidity: 78 },
      { hour: '15h', temp: 25, humidity: 85 },
      { hour: '18h', temp: 23, humidity: 88 },
      { hour: '21h', temp: 22, humidity: 90 },
      { hour: '00h', temp: 21, humidity: 91 },
    ],
  },
  {
    id: 'day-6',
    day: 'Tue',
    date: '29 Dec',
    condition: 'Scattered Showers',
    high: 26,
    low: 21,
    feelsLike: 27,
    humidity: 81,
    windKmh: 19,
    rainProb: 55,
    uvIndex: 4,
    sprayWindow: 'Wait for dry break',
    sprayRating: 'Caution',
    irrigationNote: 'High fungal pressure window — scout tomato and paddy leaves right after showers clear.',
    hourlyTemps: [
      { hour: '06h', temp: 21, humidity: 89 },
      { hour: '09h', temp: 23, humidity: 84 },
      { hour: '12h', temp: 26, humidity: 81 },
      { hour: '15h', temp: 25, humidity: 82 },
      { hour: '18h', temp: 23, humidity: 85 },
      { hour: '21h', temp: 22, humidity: 86 },
      { hour: '00h', temp: 21, humidity: 87 },
    ],
  },
  {
    id: 'day-7',
    day: 'Wed',
    date: '30 Dec',
    condition: 'Partly Cloudy',
    high: 28,
    low: 20,
    feelsLike: 29,
    humidity: 60,
    windKmh: 13,
    rainProb: 15,
    uvIndex: 6,
    sprayWindow: '07:00 AM – 10:00 AM',
    sprayRating: 'Optimal',
    irrigationNote: 'Resume regular morning check once soil dries back to field capacity.',
    hourlyTemps: [
      { hour: '06h', temp: 20, humidity: 78 },
      { hour: '09h', temp: 24, humidity: 66 },
      { hour: '12h', temp: 28, humidity: 60 },
      { hour: '15h', temp: 28, humidity: 58 },
      { hour: '18h', temp: 25, humidity: 64 },
      { hour: '21h', temp: 22, humidity: 72 },
      { hour: '00h', temp: 20, humidity: 75 },
    ],
  },
];

export const INITIAL_CHAT_SESSIONS: ChatSession[] = [
  {
    id: 'chat-welcome',
    title: 'Crop Protection & Humidity',
    createdAt: 'Today, 09:50 AM',
    messages: [
      {
        id: 'm-1',
        role: 'assistant',
        timestamp: '09:50 AM',
        content: `Hello! I'm **AgroVision AI**, your agronomy advisor.

Based on tonight's humidity forecast (**84%**) and your recent scans (**Tomato Early Blight** & **Rice Leaf Blast**), here are 3 priority steps for today:

1. **Crop Management (Morning Window)**
   Complete preventive foliar sprays between **6:30 AM and 9:30 AM** while winds stay calm and leaves dry rapidly.

2. **Plant Health Inspection**
   Check lower canopy leaves on Rice and Tomato plots for expanding grey-centered diamond spots or concentric rings.

3. **Soil & Irrigation Timing**
   Switch to morning-only drip irrigation to reduce overnight leaf wetness and pause heavy nitrogen top-dressing on affected paddy rows.

Ask me anything about diseases, organic treatments, fertilizer schedules, or pest control in your preferred language.`,
      },
    ],
  },
];

export const ASSISTANT_PROMPTS = [
  'Why are my plant leaves turning yellow?',
  'How to prevent fungal disease in high humidity?',
  'What are common pests affecting rice paddy?',
  'Best drip irrigation schedule for tomato?',
];

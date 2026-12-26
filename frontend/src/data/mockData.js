import { SAMPLE_IMAGES } from '../assets/sampleLeafs';

export const CROP_OPTIONS = [
  { value: 'Rice', label: 'Rice (Paddy)' },
  { value: 'Tomato', label: 'Tomato' },
  { value: 'Cotton', label: 'Cotton' },
  { value: 'Chili', label: 'Chili (Mirchi)' },
  { value: 'Maize', label: 'Maize (Corn)' },
  { value: 'Wheat', label: 'Wheat' },
];

export const PLANT_PART_OPTIONS = ['Leaf', 'Stem', 'Fruit', 'Other'];

export const REPORT_TYPE_OPTIONS = [
  'Plant Disease Detection Report',
  'Crop Analysis Report',
  'Complete Agricultural Report',
];

export const DEFAULT_USER_PREFERENCES = {
  name: 'Ramesh Kumar',
  phone: '+91 98765 43210',
  email: 'ramesh.kumar@agrovision.in',
  location: '',
  farmSize: '4.5 Acres',
  language: 'en',
  voiceRate: '1',
  notifications: {
    weatherAlerts: true,
    diseaseAlerts: true,
    weeklyReports: false,
  },
};

export const DEFAULT_ANALYSIS_HISTORY = [
  {
    id: 'AV-101',
    crop: 'Rice',
    part: 'Leaf',
    disease: 'Leaf Blast',
    status: 'Diseased',
    confidence: 94,
    severity: 'Moderate',
    date: '2026-12-22',
    image: SAMPLE_IMAGES.riceBlast,
    symptoms:
      'Spindle-shaped lesions with gray or white centers and reddish-brown margins on leaves.',
    causes:
      'Fungus Magnaporthe oryzae favored by high humidity (>80%) and excessive nitrogen.',
    preventive:
      'Use resistant varieties, balanced nitrogen fertilization, and maintain proper spacing.',
    actions:
      'Apply Tricyclazole 75% WP @ 0.6 g/L water or Carbendazim spray at early stage.',
    isMock: true,
  },
  {
    id: 'AV-102',
    crop: 'Tomato',
    part: 'Leaf',
    disease: 'Early Blight',
    status: 'Diseased',
    confidence: 89,
    severity: 'High',
    date: '2026-12-20',
    image: SAMPLE_IMAGES.tomatoBlight,
    symptoms:
      'Dark brown concentric rings ("bulls-eye" pattern) starting on older lower leaves.',
    causes:
      'Alternaria solani fungus thriving in warm, damp conditions with overhead watering.',
    preventive:
      'Practice crop rotation, stake plants for airflow, and water at the soil base.',
    actions:
      'Remove infected lower leaves and spray Mancozeb or Chlorothalonil fungicide.',
    isMock: true,
  },
  {
    id: 'AV-103',
    crop: 'Cotton',
    part: 'Leaf',
    disease: 'Healthy',
    status: 'Healthy',
    confidence: 97,
    severity: 'Low',
    date: '2026-12-18',
    image: SAMPLE_IMAGES.cottonHealthy,
    symptoms:
      'Vibrant green foliage with no discoloration, curling, or necrotic spots.',
    causes:
      'Optimal soil moisture, balanced NPK nutrition, and good pest control.',
    preventive:
      'Continue regular field scouting and neem-based preventive sprays every 15 days.',
    actions: 'No treatment required. Maintain routine irrigation schedule.',
    isMock: true,
  },
  {
    id: 'AV-104',
    crop: 'Chili',
    part: 'Leaf',
    disease: 'Leaf Curl Virus',
    status: 'Diseased',
    confidence: 91,
    severity: 'Moderate',
    date: '2026-12-15',
    image: SAMPLE_IMAGES.chiliCurl,
    symptoms:
      'Upward curling, puckering, and reduced leaf size with stunted plant growth.',
    causes:
      'Transmitted by whiteflies (Bemisia tabaci) and thrips during dry spells.',
    preventive:
      'Install yellow sticky traps and grow barrier crops like maize around borders.',
    actions:
      'Control vectors using Neem Oil (3 ml/L) or Imidacloprid as advised by extension officer.',
    isMock: true,
  },
];

/**
 * Clearly separated mock diagnosis knowledge base used ONLY when the
 * FastAPI backend is not running or returns an unimplemented endpoint error.
 */
export const MOCK_DISEASE_KNOWLEDGE = {
  Rice: {
    disease: 'Leaf Blast',
    status: 'Diseased',
    severity: 'Moderate',
    confidence: 94,
    symptoms:
      'Diamond/spindle-shaped lesions with whitish centers and brown edges on leaf blades.',
    causes:
      'Magnaporthe oryzae fungal infection triggered by cool nights and high humidity (80%+).',
    preventive:
      'Avoid excessive urea, use certified resistant seed, and ensure good drainage.',
    actions:
      'Spray Tricyclazole 75% WP (0.6 g/L) immediately during early morning hours.',
  },
  Tomato: {
    disease: 'Early Blight',
    status: 'Diseased',
    severity: 'High',
    confidence: 91,
    symptoms:
      'Brown spots with concentric target-like rings causing yellowing and leaf drop.',
    causes:
      'Alternaria solani fungus spread by splashing rain and warm humid weather.',
    preventive:
      'Mulch soil base, stake vines, and avoid wetting foliage during irrigation.',
    actions:
      'Prune affected leaves and apply Mancozeb 75% WP @ 2 g/L at 7-day intervals.',
  },
  Cotton: {
    disease: 'Healthy',
    status: 'Healthy',
    severity: 'Low',
    confidence: 96,
    symptoms:
      'Uniform green leaf surface with healthy veins and no pest damage observed.',
    causes: 'Balanced nutrition and favorable microclimate.',
    preventive: 'Continue scouting for bollworms and sucking pests weekly.',
    actions: 'Maintain current fertigation and irrigation plan.',
  },
  Chili: {
    disease: 'Leaf Curl Virus',
    status: 'Diseased',
    severity: 'Moderate',
    confidence: 88,
    symptoms:
      'Curling leaves, thickened veins, and pale yellowing near leaf margins.',
    causes: 'Whitefly and thrips vector transmission.',
    preventive: 'Use insect-proof net nurseries and yellow sticky traps.',
    actions:
      'Spray Neem oil 1500 ppm @ 3 ml/L to suppress whitefly populations.',
  },
  Maize: {
    disease: 'Northern Corn Leaf Blight',
    status: 'Diseased',
    severity: 'Moderate',
    confidence: 90,
    symptoms:
      'Long, cigar-shaped gray-green lesions running parallel to leaf veins.',
    causes:
      'Exserohilum turcicum fungus in humid, moderate-temperature conditions.',
    preventive:
      'Rotate crops and plow under infected crop residue after harvest.',
    actions:
      'Apply Azoxystrobin or Propiconazole fungicide if lesions appear before silking.',
  },
  Wheat: {
    disease: 'Yellow Rust',
    status: 'Diseased',
    severity: 'High',
    confidence: 93,
    symptoms:
      'Bright yellow-orange pustules arranged in narrow stripes along the leaf.',
    causes:
      'Puccinia striiformis fungus favored by cool, moist winter mornings.',
    preventive:
      'Sow rust-resistant wheat varieties recommended for your zone.',
    actions:
      'Spray Propiconazole 25% EC @ 1 ml/L water at first sign of stripes.',
  },
};

export const MOCK_WEATHER_DATA = {
  location: 'Kanuru, Andhra Pradesh, India',
  shortLocation: 'Kanuru, AP',
  current: {
    temp: 27,
    feelsLike: 29,
    condition: 'Partly Cloudy',
    icon: 'cloud-sun',
    humidity: 78,
    windSpeed: 12,
    rainProb: 35,
    minTemp: 21,
    maxTemp: 30,
  },
  alert: {
    title: 'Weather Alert: High Humidity & Fungal Risk',
    description:
      'Humidity is expected to reach 84% tonight. Inspect Rice and Tomato leaves for early blight or blast spots.',
  },
  advisories: {
    spray: {
      title: 'Spray Advisory: Avoid Midday Spraying',
      description:
        'Light wind gusts expected between 12 PM – 3 PM. Schedule foliar fungicide sprays early morning (6 AM – 8:30 AM) for maximum absorption.',
    },
    irrigation: {
      title: 'Irrigation Advisory: Light Showers Ahead',
      description:
        'With 55% rain probability tomorrow, reduce drip irrigation duration for Tomato and Chili plots by 30% to prevent root waterlogging.',
    },
  },
  forecast: [
    { day: 'Wed', date: 'Dec 23', icon: 'cloud-sun', condition: 'Partly Cloudy', max: 30, min: 21, rain: 35, hum: 78 },
    { day: 'Thu', date: 'Dec 24', icon: 'cloud-rain', condition: 'Light Rain', max: 28, min: 21, rain: 55, hum: 84 },
    { day: 'Fri', date: 'Dec 25', icon: 'sun', condition: 'Sunny', max: 31, min: 20, rain: 10, hum: 62 },
    { day: 'Sat', date: 'Dec 26', icon: 'cloud-sun', condition: 'Mostly Sunny', max: 30, min: 20, rain: 15, hum: 65 },
    { day: 'Sun', date: 'Dec 27', icon: 'cloud', condition: 'Cloudy', max: 29, min: 22, rain: 30, hum: 74 },
    { day: 'Mon', date: 'Dec 28', icon: 'cloud-showers', condition: 'Showers', max: 27, min: 21, rain: 65, hum: 86 },
    { day: 'Tue', date: 'Dec 29', icon: 'sun', condition: 'Clear Sky', max: 30, min: 19, rain: 5, hum: 58 },
  ],
};

export const DEFAULT_CHAT_SESSIONS = [
  {
    id: 'chat-default-1',
    title: 'Rice Leaf Yellowing',
    updatedAt: '2026-12-22',
    messages: [
      {
        id: 'm1',
        role: 'ai',
        text: 'Namaste! I am your AgroVision AI Agricultural Assistant. Ask me about plant diseases, pests, fertilizers, irrigation, or weather advisories.',
        timestamp: '09:00 AM',
        isMock: true,
      },
      {
        id: 'm2',
        role: 'user',
        text: 'Why are my rice leaves turning yellow at the tips?',
        timestamp: '09:01 AM',
      },
      {
        id: 'm3',
        role: 'ai',
        text: 'Yellowing leaf tips (chlorosis) in rice are commonly caused by nitrogen or iron deficiency, stagnant water with poor drainage, or early fungal stress. Check field water level first, then consider a balanced top dressing or 2% urea foliar spray.',
        timestamp: '09:01 AM',
        isMock: true,
      },
    ],
  },
  {
    id: 'chat-default-2',
    title: 'Tomato Irrigation Guide',
    updatedAt: '2026-12-20',
    messages: [
      {
        id: 'm4',
        role: 'ai',
        text: 'Hello! I can help you plan irrigation and disease prevention for your Tomato crop.',
        timestamp: '04:10 PM',
        isMock: true,
      },
      {
        id: 'm5',
        role: 'user',
        text: 'What are the irrigation requirements for tomato?',
        timestamp: '04:11 PM',
      },
      {
        id: 'm6',
        role: 'ai',
        text: 'Tomato crops need consistent, deep watering — roughly 1 to 1.5 inches per week. Use drip irrigation early in the morning to keep foliage dry and reduce Early Blight and Blossom-End Rot risk.',
        timestamp: '04:11 PM',
        isMock: true,
      },
    ],
  },
];

export function buildMockAssistantReply(query, language = 'en', location = 'your region') {
  const q = query.toLowerCase();

  if (language === 'te') {
    if (q.includes('పసుపు') || q.includes('yellow')) {
      return 'ఆకులు పసుపు రంగులోకి మారడం సాధారణంగా నత్రజని లేదా ఇనుము లోపం, అధిక నీరు నిల్వ ఉండటం లేదా ప్రారంభ ఫంగస్ ఇన్ఫెక్షన్ వల్ల కలుగుతుంది. ముందుగా నేల తేమను తనిఖీ చేసి, అవసరం అయితే 2% యూరియా లేదా మైక్రోన్యూట్రియంట్ పిచికారీ చేయండి.';
    }
    if (q.includes('ఫంగస్') || q.includes('fungal')) {
      return 'ఫంగస్ వ్యాధులను నివారించడానికి: (1) మొక్కల మధ్య సరైన దూరం ఉంచండి, (2) ఆకులపై కాకుండా వేళ్ల వద్ద నీరు పెట్టండి, (3) వేప నూనె లేదా ట్రైకోడెర్మా జీవ శిలీంద్రనాశిని వాడండి, (4) ప్రతి సీజన్‌లో పంట మార్పిడి పాటించండి.';
    }
    if (q.includes('వరి') || q.includes('rice') || q.includes('తెగు')) {
      return 'వరి పంటలో సాధారణ తెగుళ్లు: గోధుమ దోమ (BPH), పసుపు కాండం తొలుచు పురుగు, మరియు ఆకు చుట్టు పురుగు. లింగాకర్షక బుట్టలను వాడండి మరియు అధిక నత్రజని ఎరువులను తగ్గించండి.';
    }
    if (q.includes('టొమాటో') || q.includes('tomato') || q.includes('నీటి')) {
      return 'టొమాటో పంటకు వారానికి సుమారు 1 నుండి 1.5 అంగుళాల నీరు అవసరం. ఆకులు తడవకుండా ఉదయం వేళల్లో డ్రిప్ నీటిపారుదల వాడటం వల్ల ఎర్లీ బ్లైట్ తగ్గుతుంది.';
    }
    return `మంచి ప్రశ్న! ${location} వాతావరణ పరిస్థితులలో సమతుల్య NPK ఎరువులు వాడండి, వారానికి రెండుసార్లు ఆకుల అడుగుభాగాన్ని తనిఖీ చేయండి మరియు పిచికారీకి ముందు వాతావరణ సలహా విభాగాన్ని చూడండి.`;
  }

  if (language === 'hi') {
    if (q.includes('पील') || q.includes('yellow')) {
      return 'पत्तियों का पीला पड़ना (क्लोरोसिस) अक्सर नाइट्रोजन या आयरन की कमी, अधिक जलभराव या शुरुआती फंगल संक्रमण के कारण होता है। पहले मिट्टी की नमी जाँचें, फिर आवश्यकता होने पर 2% यूरिया या सूक्ष्म पोषक तत्वों का छिड़काव करें।';
    }
    if (q.includes('फंगल') || q.includes('fungal')) {
      return 'फंगल रोगों की रोकथाम के लिए: (1) पौधों के बीच उचित दूरी रखें, (2) पत्तियों के बजाय जड़ के पास सिंचाई करें, (3) नीम तेल या ट्राइकोडर्मा का उपयोग करें, और (4) हर मौसम में फसल चक्र अपनाएं।';
    }
    if (q.includes('धान') || q.includes('rice') || q.includes('कीट')) {
      return 'धान की फसल में प्रमुख कीट ब्राउन प्लांटहॉपर (BPH), पीला तना छेदक और पत्ती लपेटक हैं। फेरोमोन ट्रैप का उपयोग करें और अत्यधिक यूरिया से बचें।';
    }
    if (q.includes('टमाटर') || q.includes('tomato') || q.includes('सिंचाई')) {
      return 'टमाटर की फसल को प्रति सप्ताह लगभग 1 से 1.5 इंच नियमित पानी की आवश्यकता होती है। सुबह के समय ड्रिप सिंचाई करें ताकि पत्तियाँ सूखी रहें और झुलसा रोग न फैले।';
    }
    return `अच्छा प्रश्न है! ${location} की मौसम परिस्थितियों में संतुलित NPK उर्वरक दें, सप्ताह में दो बार पत्तियों की निचली सतह की जाँच करें और छिड़काव से पहले मौसम सलाह टैब अवश्य देखें।`;
  }

  if (q.includes('yellow')) {
    return 'Yellowing leaves (chlorosis) are commonly caused by nitrogen or iron deficiency, overwatering/poor drainage, or early fungal infection. Check soil moisture first, then consider a foliar spray of urea (2%) or chelated micronutrients.';
  }
  if (q.includes('fungal')) {
    return 'To prevent fungal diseases: (1) Space plants properly for airflow, (2) Water at the soil base instead of overhead, (3) Apply preventive neem oil or Trichoderma bio-fungicide, and (4) Rotate crops every season.';
  }
  if (q.includes('rice') && (q.includes('pest') || q.includes('insect'))) {
    return 'Common pests in Rice (Paddy) include Brown Planthopper (BPH), Yellow Stem Borer, and Leaf Folder. Use pheromone traps, avoid excess nitrogen, and drain water intermittently to discourage BPH buildup.';
  }
  if (q.includes('tomato') && (q.includes('irrigation') || q.includes('water'))) {
    return 'Tomato crops need consistent, deep watering — roughly 1–1.5 inches per week. Use drip irrigation early in the morning to keep foliage dry and help prevent Early Blight and Blossom-End Rot.';
  }
  return `Good question! For best crop health in ${location}, maintain balanced NPK fertilization, inspect leaf undersides twice weekly, and check the Weather Advisory page before scheduling foliar sprays.`;
}

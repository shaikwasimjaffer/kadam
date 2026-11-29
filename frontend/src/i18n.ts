import type { SupportedLanguage } from './services/api';

export interface UIStrings {
  brandName: string;
  brandDescriptor: string;
  newCase: string;
  languageEn: string;
  languageTe: string;
  languageHi: string;

  // Intro
  introHeading: string;
  introSubtext: string;

  // Context strip in conversation
  contextService: string;
  contextIssue: string;
  contextLanguage: string;
  followUpPlaceholder: string;

  // Services
  servicesLabel: string;
  serviceAuto: string;
  serviceNsp: string;
  servicePan: string;
  servicePassport: string;

  // Voice Interaction
  tapToSpeak: string;
  speakPrompt: string;
  listening: string;
  stopRecording: string;
  cancelRecording: string;
  transcribing: string;
  recordAgain: string;

  // Transcript Preview
  reviewTranscriptTitle: string;
  reviewTranscriptSubtitle: string;
  confirmAndSend: string;
  discard: string;

  // Text Form
  textPlaceholder: string;
  sendAction: string;
  privacyWarning: string;

  // Common Problems
  commonProblemsTitle: string;
  commonProblems: Array<{ id: string; label: string; prompt: string }>;

  // Guidance card sections
  whatThisMeans: string;
  whatYouShouldCheck: string;
  yourNextStep: string;
  officialSources: string;
  officialSourcesSubtext: string;
  openOfficialPortal: string;
  verifiedOn: string;
  listenToResponse: string;
  listeningAudio: string;
  pauseAudio: string;
  audioUnavailable: string;

  // Chat message roles
  roleUser: string;
  roleKadam: string;

  // Trust & Disclaimer
  trustNotice: string;
  independentToolDisclaimer: string;

  // Status & Errors
  analyzingResponse: string;
  genericError: string;
  startNewCaseError: string;
  micPermissionDenied: string;
  noMicDetected: string;
  noSpeechDetected: string;
  voiceNotConfigured: string;
  aiNotConfigured: string;
  ttsNotConfigured: string;
  invalidApiKey: string;
  providerUnavailable: string;
  providerTimeout: string;
  apiNoticeUnconfigured: string;
}

export const STRINGS: Record<SupportedLanguage, UIStrings> = {
  'en-IN': {
    brandName: 'Kadam',
    brandDescriptor: 'Government service assistance',
    newCase: 'New Case',
    languageEn: 'English',
    languageTe: 'తెలుగు',
    languageHi: 'हिन्दी',

    introHeading: 'What problem are you facing?',
    introSubtext:
      "Speak or type in your own words. We'll help you understand what to do next.",

    contextService: 'Service',
    contextIssue: 'Issue',
    contextLanguage: 'Language',
    followUpPlaceholder:
      'Ask a follow-up question or describe more details...',

    servicesLabel: 'Service (optional):',
    serviceAuto: 'All / Auto-detect',
    serviceNsp: 'Scholarship (NSP)',
    servicePan: 'PAN Card',
    servicePassport: 'Passport',

    tapToSpeak: 'Tap to speak',
    speakPrompt: 'Speak naturally in English, Telugu or Hindi.',
    listening: 'Listening... Speak your problem clearly',
    stopRecording: 'Done speaking',
    cancelRecording: 'Cancel',
    transcribing: 'Understanding your voice...',
    recordAgain: 'Record again',

    reviewTranscriptTitle: 'Check your words before sending',
    reviewTranscriptSubtitle:
      'You can correct any words if needed before asking Kadam.',
    confirmAndSend: 'Send to Kadam →',
    discard: 'Discard',

    textPlaceholder:
      'Describe your application problem, or paste wording from a notice...',
    sendAction: 'Send',
    privacyWarning: 'Never share OTPs, passwords or bank details.',

    commonProblemsTitle: 'Common problems',
    commonProblems: [
      {
        id: 'nsp-rejected',
        label: 'My scholarship application was rejected.',
        prompt:
          'My scholarship application was rejected or marked defective. What should I do?',
      },
      {
        id: 'pan-problem',
        label: 'My PAN application has a problem.',
        prompt:
          'My PAN card application has a problem or discrepancy notice. How do I fix it?',
      },
      {
        id: 'passport-pv',
        label: 'My passport police verification is pending.',
        prompt:
          'My passport application police verification is pending. What are the next steps?',
      },
      {
        id: 'notice-help',
        label: "I don't understand the notice I received.",
        prompt:
          'I received a government application notice or remark and do not understand what it means.',
      },
    ],

    whatThisMeans: 'What this means',
    whatYouShouldCheck: 'What you should check',
    yourNextStep: 'Your next step',
    officialSources: 'Verified Official Sources',
    officialSourcesSubtext:
      'Official government department guidance retrieved to support these steps. Open any link to verify directly.',
    openOfficialPortal: 'Open official portal ↗',
    verifiedOn: 'Verified',
    listenToResponse: 'Listen to response',
    listeningAudio: 'Playing audio...',
    pauseAudio: 'Pause',
    audioUnavailable: 'Voice not available',

    roleUser: 'You',
    roleKadam: 'Kadam Assistance Desk',

    trustNotice: 'Never share OTPs, passwords or bank details.',
    independentToolDisclaimer:
      'Kadam is an independent assistance tool, not an official government portal. Kadam explains official procedures and points you to verified government websites. Kadam does not directly access or modify live government application records.',

    analyzingResponse: 'Checking official department instructions...',
    genericError: 'Unable to get an answer right now. Please try again.',
    startNewCaseError: 'Please start a new case to continue.',
    micPermissionDenied:
      'Microphone access was denied. Please allow microphone permission in your browser or type your message below.',
    noMicDetected:
      'No microphone was detected. Please connect a microphone or type below.',
    noSpeechDetected:
      'No clear speech was heard. Please tap the microphone to try again or type your message.',
    voiceNotConfigured: 'Voice recognition is not configured.',
    aiNotConfigured: 'AI assistance is unavailable because the API key is not set.',
    ttsNotConfigured: 'Voice playback is currently unavailable.',
    invalidApiKey: 'Invalid API key or unauthorized access.',
    providerUnavailable: 'The AI service is temporarily unavailable. Please try again shortly.',
    providerTimeout: 'The request timed out. Please try again.',
    apiNoticeUnconfigured: 'API Key Not Set (Offline Mode)',
  },

  'te-IN': {
    brandName: 'కదం (Kadam)',
    brandDescriptor: 'ప్రభుత్వ సేవల సహాయం',
    newCase: 'కొత్త సమస్య',
    languageEn: 'English',
    languageTe: 'తెలుగు',
    languageHi: 'हिन्दी',

    introHeading: 'మీరు ఎలాంటి సమస్యను ఎదుర్కొంటున్నారు?',
    introSubtext:
      'మీ స్వంత మాటల్లో మాట్లాడండి లేదా టైప్ చేయండి. తదుపరి ఏమి చేయాలో మేము మార్గదర్శనం చేస్తాము.',

    contextService: 'సేవ',
    contextIssue: 'సమస్య',
    contextLanguage: 'భాష',
    followUpPlaceholder:
      'తదుపరి ప్రశ్న అడగండి లేదా మరిన్ని వివరాలు చెప్పండి...',

    servicesLabel: 'సేవ (ఐచ్ఛికం):',
    serviceAuto: 'అన్ని సేవలు / ఆటో',
    serviceNsp: 'స్కాలర్‌షిప్ (NSP)',
    servicePan: 'పాన్ కార్డ్',
    servicePassport: 'పాస్‌పోర్ట్',

    tapToSpeak: 'మాట్లాడటానికి నొక్కండి',
    speakPrompt: 'ఇంగ్లీష్, తెలుగు లేదా హిందీలో సహజంగా మాట్లాడండి.',
    listening: 'వింటున్నాము... మీ సమస్యను స్పష్టంగా చెప్పండి',
    stopRecording: 'పూర్తయింది',
    cancelRecording: 'రద్దు చేయండి',
    transcribing: 'మీ మాటలను పరిశీలిస్తున్నాము...',
    recordAgain: 'మళ్లీ రికార్డ్ చేయండి',

    reviewTranscriptTitle: 'పంపే ముందు మీ మాటలను సరిచూసుకోండి',
    reviewTranscriptSubtitle:
      'అవసరమైతే పంపే ముందు మాటలను సవరించవచ్చు.',
    confirmAndSend: 'కదమ్‌కు పంపండి →',
    discard: 'రద్దు చేయండి',

    textPlaceholder:
      'మీ దరఖాస్తు సమస్యను వివరించండి లేదా నోటీసులోని వివరాలను పేస్ట్ చేయండి...',
    sendAction: 'పంపండి',
    privacyWarning: 'OTPలు, పాస్‌వర్డ్‌లు లేదా బ్యాంక్ వివరాలను ఎప్పుడూ పంచుకోవద్దు.',

    commonProblemsTitle: 'సాధారణ సమస్యలు',
    commonProblems: [
      {
        id: 'nsp-rejected',
        label: 'నా స్కాలర్‌షిప్ దరఖాస్తు తిరస్కరించబడింది.',
        prompt:
          'నా నేషనల్ స్కాలర్‌షిప్ దరఖాస్తు రిజెక్ట్ లేదా డిఫెక్టివ్ అయింది. నేను ఏమి చేయాలి?',
      },
      {
        id: 'pan-problem',
        label: 'నా పాన్ దరఖాస్తులో సమస్య ఉంది.',
        prompt:
          'నా పాన్ కార్డ్ దరఖాస్తులో లోపం లేదా డిస్క్రిపెన్సీ నోటీసు వచ్చింది. దాన్ని ఎలా సరిదిద్దాలి?',
      },
      {
        id: 'passport-pv',
        label: 'నా పాస్‌పోర్ట్ పోలీస్ వెరిఫికేషన్ పెండింగ్‌లో ఉంది.',
        prompt:
          'నా పాస్‌పోర్ట్ పోలీస్ వెరిఫికేషన్ పెండింగ్‌లో ఉంది. తదుపరి చర్య ఏమిటి?',
      },
      {
        id: 'notice-help',
        label: 'నాకు వచ్చిన నోటీసు నాకు అర్థం కాలేదు.',
        prompt:
          'ప్రభుత్వ పోర్టల్ నుండి నాకు ఒక నోటీసు లేదా రిమార్క్ వచ్చింది, దాని అర్థం ఏమిటి?',
      },
    ],

    whatThisMeans: 'దీని అర్థం ఏమిటి',
    whatYouShouldCheck: 'మీరు ఏమి తనిఖీ చేయాలి',
    yourNextStep: 'మీ తదుపరి చర్య',
    officialSources: 'ధృవీకరించబడిన అధికారిక ఆధారాలు',
    officialSourcesSubtext:
      'ఈ మార్గదర్శకానికి మద్దతుగా సేకరించిన అధికారిక ప్రభుత్వ మార్గదర్శకాలు. ధృవీకరణ కోసం లింక్ తెరవండి.',
    openOfficialPortal: 'అధికారిక పోర్టల్ తెరవండి ↗',
    verifiedOn: 'ధృవీకరించబడింది',
    listenToResponse: 'వినండి',
    listeningAudio: 'వాయిస్ ప్లే అవుతోంది...',
    pauseAudio: 'పాజ్',
    audioUnavailable: 'వాయిస్ అందుబాటులో లేదు',

    roleUser: 'మీరు',
    roleKadam: 'కదం సహాయక డెస్క్',

    trustNotice: 'OTPలు, పాస్‌వర్డ్‌లు లేదా బ్యాంక్ వివరాలను ఎప్పుడూ పంచుకోవద్దు.',
    independentToolDisclaimer:
      'కదం ఒక స్వతంత్ర పౌర సహాయక డెస్క్, ఇది ప్రభుత్వ అధికారిక పోర్టల్ కాదు. కదం అధికారిక సమాచారాన్ని వివరిస్తుంది మరియు ప్రభుత్వ వెబ్‌సైట్‌లకు మార్గదర్శనం చేస్తుంది. కదం లైవ్ దరఖాస్తు రికార్డులను నేరుగా మార్చదు లేదా యాక్సెస్ చేయదు.',

    analyzingResponse: 'అధికారిక శాఖల మార్గదర్శకాలను తనిఖీ చేస్తున్నాము...',
    genericError: 'ప్రస్తుతం స్పందన లభించలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
    startNewCaseError: 'దయచేసి కొనసాగించడానికి కొత్త కేస్ ప్రారంభించండి.',
    micPermissionDenied:
      'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి బ్రౌజర్‌లో మైక్రోఫోన్ అనుమతించండి లేదా క్రింద టైప్ చేయండి.',
    noMicDetected:
      'మైక్రోఫోన్ కనుగొనబడలేదు. దయచేసి మైక్రోఫోన్ కనెక్ట్ చేయండి లేదా క్రింద టైప్ చేయండి.',
    noSpeechDetected:
      'మాటలు స్పష్టంగా వినబడలేదు. దయచేసి మైక్రోఫోన్ నొక్కి మళ్లీ మాట్లాడండి లేదా టైప్ చేయండి.',
    voiceNotConfigured: 'వాయిస్ రికగ్నిషన్ కాన్ఫిగర్ చేయబడలేదు.',
    aiNotConfigured: 'API కీ కాన్ఫిగర్ చేయనందున AI సహాయం అందుబాటులో లేదు.',
    ttsNotConfigured: 'వాయిస్ ప్లేబ్యాక్ ప్రస్తుతం అందుబాటులో లేదు.',
    invalidApiKey: 'చెల్లని API కీ లేదా అనుమతి లేని యాక్సెస్.',
    providerUnavailable: 'AI సేవ తాత్కాలికంగా అందుబాటులో లేదు. దయచేసి కాసేపటి తర్వాత ప్రయత్నించండి.',
    providerTimeout: 'సమయం ముగిసింది. దయచేసి మళ్లీ ప్రయత్నించండి.',
    apiNoticeUnconfigured: 'API కీ సెట్ చేయలేదు (ఆఫ్‌లైన్ మోడ్)',
  },

  'hi-IN': {
    brandName: 'कदम (Kadam)',
    brandDescriptor: 'सरकारी सेवा सहायता',
    newCase: 'नया मामला',
    languageEn: 'English',
    languageTe: 'తెలుగు',
    languageHi: 'हिन्दी',

    introHeading: 'आपको क्या समस्या आ रही है?',
    introSubtext:
      'अपने शब्दों में बोलें या टाइप करें। हम आपको अगला कदम समझने में मदद करेंगे।',

    contextService: 'सेवा',
    contextIssue: 'मुद्दा',
    contextLanguage: 'भाषा',
    followUpPlaceholder:
      'आगे का सवाल पूछें या और विवरण दें...',

    servicesLabel: 'सेवा (वैकल्पिक):',
    serviceAuto: 'सभी सेवाएं / ऑटो',
    serviceNsp: 'स्कॉलरशिप (NSP)',
    servicePan: 'पैन कार्ड',
    servicePassport: 'पासपोर्ट',

    tapToSpeak: 'बोलने के लिए टैप करें',
    speakPrompt: 'हिन्दी, तेलुगु या अंग्रेज़ी में स्वाभाविक रूप से बोलें।',
    listening: 'सुन रहे हैं... अपनी समस्या स्पष्ट बोलें',
    stopRecording: 'बोलना समाप्त',
    cancelRecording: 'रद्द करें',
    transcribing: 'आपकी आवाज़ समझ रहे हैं...',
    recordAgain: 'फिर से रिकॉर्ड करें',

    reviewTranscriptTitle: 'भेजने से पहले अपने शब्द जांचें',
    reviewTranscriptSubtitle:
      'कदम को भेजने से पहले यदि आवश्यक हो तो शब्दों को सुधार सकते हैं।',
    confirmAndSend: 'कदम को भेजें →',
    discard: 'रद्द करें',

    textPlaceholder:
      'अपनी आवेदन समस्या बताएं, या नोटिस के शब्द यहां पेस्ट करें...',
    sendAction: 'भेजें',
    privacyWarning: 'OTP, पासवर्ड या बैंक विवरण कभी साझा न करें।',

    commonProblemsTitle: 'आम समस्याएं',
    commonProblems: [
      {
        id: 'nsp-rejected',
        label: 'मेरी स्कॉलरशिप का आवेदन रिजेक्ट हो गया।',
        prompt:
          'मेरी नेशनल स्कॉलरशिप का आवेदन रिजेक्ट या डिफेक्टिव हो गया है। मुझे क्या करना चाहिए?',
      },
      {
        id: 'pan-problem',
        label: 'मेरे पैन कार्ड आवेदन में समस्या है।',
        prompt:
          'मेरे पैन कार्ड आवेदन में कोई समस्या या डिस्क्रिपेंसी नोटिस आया है। इसे कैसे ठीक करें?',
      },
      {
        id: 'passport-pv',
        label: 'मेरे पासपोर्ट का पुलिस वेरिफिकेशन पेंडिंग है।',
        prompt:
          'मेरे पासपोर्ट आवेदन का पुलिस वेरिफिकेशन पेंडिंग है। आगे क्या कदम उठाना चाहिए?',
      },
      {
        id: 'notice-help',
        label: 'मुझे मिला हुआ नोटिस समझ नहीं आ रहा।',
        prompt:
          'मुझे सरकारी पोर्टल से एक नोटिस या रिमार्क मिला है, इसका क्या मतलब है?',
      },
    ],

    whatThisMeans: 'इसका क्या मतलब है',
    whatYouShouldCheck: 'आपको क्या जांचना चाहिए',
    yourNextStep: 'आपका अगला कदम',
    officialSources: 'सत्यापित आधिकारिक स्रोत',
    officialSourcesSubtext:
      'इन निर्देशों के समर्थन में प्राप्त आधिकारिक सरकारी दिशानिर्देश। सीधे जांचने के लिए कोई भी लिंक खोलें।',
    openOfficialPortal: 'आधिकारिक पोर्टल खोलें ↗',
    verifiedOn: 'सत्यापित',
    listenToResponse: 'उत्तर सुनें',
    listeningAudio: 'ऑडियो चल रहा है...',
    pauseAudio: 'रोकें',
    audioUnavailable: 'आवाज़ उपलब्ध नहीं है',

    roleUser: 'आप',
    roleKadam: 'कदम सहायता डेस्क',

    trustNotice: 'OTP, पासवर्ड या बैंक विवरण कभी साझा न करें।',
    independentToolDisclaimer:
      'कदम एक स्वतंत्र नागरिक सहायता डेस्क है, यह कोई आधिकारिक सरकारी पोर्टल नहीं है। कदम आधिकारिक प्रक्रियाओं की व्याख्या करता है और आपको सत्यापित सरकारी वेबसाइटों तक निर्देशित करता है। कदम आपके लाइव आवेदन रिकॉर्ड को सीधे एक्सेस या संशोधित नहीं करता है।',

    analyzingResponse: 'आधिकारिक विभागीय दिशानिर्देशों की जांच की जा रही है...',
    genericError: 'वर्तमान में उत्तर नहीं मिल सका। कृपया पुनः प्रयास करें।',
    startNewCaseError: 'जारी रखने के लिए कृपया नया मामला शुरू करें।',
    micPermissionDenied:
      'माइक्रोफ़ोन अनुमति अस्वीकृत कर दी गई। कृपया ब्राउज़र में अनुमति दें या नीचे टाइप करें।',
    noMicDetected:
      'कोई माइक्रोफ़ोन नहीं मिला। कृपया माइक्रोफ़ोन कनेक्ट करें या नीचे टाइप करें।',
    noSpeechDetected:
      'कोई स्पष्ट आवाज़ नहीं सुनी गई। कृपया फिर से बोलने के लिए टैप करें या टाइप करें।',
    voiceNotConfigured: 'वॉइस रिकग्निशन कॉन्फ़िगर नहीं है।',
    aiNotConfigured: 'AI सहायता उपलब्ध नहीं है क्योंकि API की (Key) सेट नहीं है।',
    ttsNotConfigured: 'वॉइस प्लेबैक वर्तमान में उपलब्ध नहीं है।',
    invalidApiKey: 'अमान्य API कुंजी (Key) या अनधिकृत एक्सेस।',
    providerUnavailable: 'AI सेवा अस्थायी रूप से अनुपलब्ध है। कृपया कुछ समय बाद पुनः प्रयास करें।',
    providerTimeout: 'अनुरोध का समय समाप्त हो गया। कृपया पुनः प्रयास करें।',
    apiNoticeUnconfigured: 'API कुंजी सेट नहीं है (ऑफ़लाइन मोड)',
  },
};

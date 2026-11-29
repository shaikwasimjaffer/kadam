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
  badgeVerifiedGuidance: string;
  badgeInformationNeeded: string;
  badgeScopeNotice: string;
  followUpClarificationLabel: string;

  // Redesign Navigation & Hero Strings
  brandTagline: string;
  welcomeHeading: string;
  sloganTitle: string;
  sloganSubtext: string;
  navAskKadam: string;
  navMyCases: string;
  recentConversations: string;
  noRecentConversations: string;
  activeCaseBadge: string;
  typeQuestionPrompt: string;
  hideTypeQuestion: string;
  cardScholarshipTitle: string;
  cardScholarshipSub: string;
  cardPanTitle: string;
  cardPanSub: string;
  cardPassportTitle: string;
  cardPassportSub: string;

  // Redesign Home Screen & Service Hubs Strings
  portalAuthorityBanner: string;
  portalOfficialBadge: string;
  portalLiveStatus: string;
  panHubDept: string;
  panHubStatus: string;
  panHubDesc: string;
  passportHubDept: string;
  passportHubStatus: string;
  passportHubDesc: string;
  nspHubDept: string;
  nspHubStatus: string;
  nspHubDesc: string;
  voiceConsoleTitle: string;
  voiceConsoleSubtitle: string;
  voiceConsolePrompt: string;
  quickActionHeading: string;
  guardrailsBanner: string;
  openServiceDesk: string;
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
      'Kadam is an independent civic assistance tool that explains official procedures and points to verified government portals.',

    analyzingResponse: 'Checking official department instructions...',
    genericError: 'Unable to get an answer right now. Please try again.',
    startNewCaseError: 'Please start a new case to continue.',
    micPermissionDenied:
      'Microphone access was denied. Please allow microphone permission in your browser or type your message below.',
    noMicDetected:
      'No microphone was detected. Please connect a microphone or type below.',
    noSpeechDetected:
      'No clear speech was heard. Please tap the microphone to try again or type your message.',
    voiceNotConfigured: 'Key not set',
    aiNotConfigured: 'Key not set',
    ttsNotConfigured: 'Key not set',
    invalidApiKey: 'Invalid API key or unauthorized access.',
    providerUnavailable: 'The AI service is temporarily unavailable. Please try again shortly.',
    providerTimeout: 'The request timed out. Please try again.',
    apiNoticeUnconfigured: 'Key not set',
    badgeVerifiedGuidance: 'Verified Guidance',
    badgeInformationNeeded: 'Information Needed',
    badgeScopeNotice: 'Note / Scope Notice',
    followUpClarificationLabel: 'Follow-up clarification:',

    brandTagline: 'Your Citizen Assistance Companion',
    welcomeHeading: 'Hi, welcome to Kadam',
    sloganTitle: 'Your Voice. Your Rights.',
    sloganSubtext: 'Get clear guidance for government services from Scholarships, PAN and Passport.',
    navAskKadam: 'Ask Kadam', 
    navMyCases: 'My Cases',
    recentConversations: 'Recents',
    noRecentConversations: 'No recent conversations yet',
    activeCaseBadge: 'Active Case',
    typeQuestionPrompt: 'Type your question instead',
    hideTypeQuestion: 'Hide text input',
    cardScholarshipTitle: 'Am I eligible for a scholarship?',
    cardScholarshipSub: 'NSP guidance and support',
    cardPanTitle: 'How do I apply for a PAN card?',
    cardPanSub: 'Application and services',
    cardPassportTitle: 'What are the steps for a passport?',
    cardPassportSub: 'Application, status and more',

    portalAuthorityBanner: 'National Citizen Assistance Portal • Digital Public Infrastructure Guidance',
    portalOfficialBadge: 'Rule-Engine Grounded in Official Department Guidelines',
    portalLiveStatus: 'Operational',
    panHubDept: 'Income Tax Dept • NSDL / UTIITSL',
    panHubStatus: 'Active • Instant e-PAN & Form 49A/CR',
    panHubDesc: 'Official guidance for new PAN applications, instant 10-minute e-PAN, minor applications, and name/address corrections.',
    passportHubDept: 'Ministry of External Affairs (MEA)',
    passportHubStatus: 'Active • Normal & Tatkaal Scheme',
    passportHubDesc: 'Verified procedures for fresh passports, Tatkaal eligibility, police verification tracking, and appointment booking.',
    nspHubDept: 'Ministry of Electronics & IT • NSP 2.0',
    nspHubStatus: 'Active • AY 2024-25 Schemes Open',
    nspHubDesc: 'Step-by-step guidance for Pre/Post-Matric scholarships, defective application correction, INO/DNO verification, and PFMS tracking.',
    voiceConsoleTitle: 'Speak Your Problem Naturally',
    voiceConsoleSubtitle: 'Instant multilingual AI assistance in Hindi, Telugu, and Indian English',
    voiceConsolePrompt: 'Tap the microphone to speak your question or notice details',
    quickActionHeading: 'Quick Actions',
    guardrailsBanner: 'Strict Verification: Kadam cites official government sources only and never asks for OTPs, passwords, or personal documents.',
    openServiceDesk: 'Open Hub →',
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
      'కదం అధికారిక విధానాలను వివరిస్తూ ధృవీకరించబడిన ప్రభుత్వ పోర్టల్‌లకు మార్గదర్శనం చేసే స్వతంత్ర పౌర సహాయ సాధనం.',

    analyzingResponse: 'అధికారిక శాఖల మార్గదర్శకాలను తనిఖీ చేస్తున్నాము...',
    genericError: 'ప్రస్తుతం స్పందన లభించలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
    startNewCaseError: 'దయచేసి కొనసాగించడానికి కొత్త కేస్ ప్రారంభించండి.',
    micPermissionDenied:
      'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి బ్రౌజర్‌లో మైక్రోఫోన్ అనుమతించండి లేదా క్రింద టైప్ చేయండి.',
    noMicDetected:
      'మైక్రోఫోన్ కనుగొనబడలేదు. దయచేసి మైక్రోఫోన్ కనెక్ట్ చేయండి లేదా క్రింద టైప్ చేయండి.',
    noSpeechDetected:
      'మాటలు స్పష్టంగా వినబడలేదు. దయచేసి మైక్రోఫోన్ నొక్కి మళ్లీ మాట్లాడండి లేదా టైప్ చేయండి.',
    voiceNotConfigured: 'కీ (Key) సెట్ చేయలేదు.',
    aiNotConfigured: 'కీ (Key) సెట్ చేయలేదు.',
    ttsNotConfigured: 'కీ (Key) సెట్ చేయలేదు.',
    invalidApiKey: 'చెల్లని API కీ లేదా అనుమతి లేని యాక్సెస్.',
    providerUnavailable: 'AI సేవ తాత్కాలికంగా అందుబాటులో లేదు. దయచేసి కాసేపటి తర్వాత ప్రయత్నించండి.',
    providerTimeout: 'సమయం ముగిసింది. దయచేసి మళ్లీ ప్రయత్నించండి.',
    apiNoticeUnconfigured: 'API కీ సెట్ చేయలేదు (ఆఫ్‌లైన్ మోడ్)',
    badgeVerifiedGuidance: 'ధృవీకరించబడిన మార్గదర్శకం',
    badgeInformationNeeded: 'మరిన్ని వివరాలు అవసరం',
    badgeScopeNotice: 'పరిధి గమనిక',
    followUpClarificationLabel: 'తదుపరి స్పష్టీకరణ:',

    brandTagline: 'మీ పౌర సహాయ సహచరి',
    welcomeHeading: 'నమస్కారం, కదమ్‌కు స్వాగతం',
    sloganTitle: 'మీ గొంతు. మీ హక్కులు.',
    sloganSubtext: 'స్కాలర్‌షిప్‌లు, పాన్ మరియు పాస్‌పోర్ట్ వంటి ప్రభుత్వ సేవల కోసం స్పష్టమైన మార్గదర్శకత్వం పొందండి.',
    navAskKadam: 'కదమ్‌ను అడగండి',
    navMyCases: 'నా సమస్యలు',
    recentConversations: 'ఇటీవలివి',
    noRecentConversations: 'ఇంకా సంభాషణలు లేవు',
    activeCaseBadge: 'ప్రస్తుత సమస్య',
    typeQuestionPrompt: 'టైప్ చేసి అడగండి',
    hideTypeQuestion: 'టైపింగ్ దాచండి',
    cardScholarshipTitle: 'స్కాలర్‌షిప్‌కు నేను అర్హుడినా?',
    cardScholarshipSub: 'NSP మార్గదర్శకం మరియు సహాయం',
    cardPanTitle: 'పాన్ కార్డ్ కోసం ఎలా దరఖాస్తు చేయాలి?',
    cardPanSub: 'దరఖాస్తు మరియు సేవలు',
    cardPassportTitle: 'పాస్‌పోర్ట్ కోసం దశలు ఏమిటి?',
    cardPassportSub: 'దరఖాస్తు, స్థితి మరియు మరిన్ని',

    portalAuthorityBanner: 'జాతీయ పౌర సహాయ పోర్టల్ • డిజిటల్ పబ్లిక్ ఇన్‌ఫ్రాస్ట్రక్చర్ మార్గదర్శకం',
    portalOfficialBadge: 'అధికారిక ప్రభుత్వ మార్గదర్శకాల ఆధారంగా రూపొందించబడింది',
    portalLiveStatus: 'సక్రియంగా ఉంది',
    panHubDept: 'ఆదాయపు పన్ను శాఖ • NSDL / UTIITSL',
    panHubStatus: 'సక్రియం • తక్షణ e-PAN & ఫారం 49A/CR',
    panHubDesc: 'కొత్త పాన్ కార్డ్, తక్షణ 10 నిమిషాల e-PAN, మైనర్ దరఖాస్తులు మరియు పేరు/చిరునామా దిద్దుబాటు కోసం అధికారిక మార్గదర్శకం.',
    passportHubDept: 'విదేశీ వ్యవహారాల మంత్రిత్వ శాఖ (MEA)',
    passportHubStatus: 'సక్రియం • సాధారణ & తత్కాల్ స్కీమ్',
    passportHubDesc: 'కొత్త పాస్‌పోర్ట్, తత్కాల్ నిబంధనలు, పోలీస్ వెరిఫికేషన్ ట్రాకింగ్ మరియు అపాయింట్‌మెంట్స్ కోసం ధృవీకరించబడిన సమాచారం.',
    nspHubDept: 'ఎలక్ట్రానిక్స్ & IT మంత్రిత్వ శాఖ • NSP 2.0',
    nspHubStatus: 'సక్రియం • AY 2024-25 పథకాలు తెరిచి ఉన్నాయి',
    nspHubDesc: 'ప్రీ/పోస్ట్-మెట్రిక్ స్కాలర్‌షిప్‌లు, లోపభూయిష్ట దరఖాస్తు సరిదిద్దడం, INO/DNO వెరిఫికేషన్ మరియు PFMS ట్రాకింగ్ వివరాలు.',
    voiceConsoleTitle: 'మీ సమస్యను సహజంగా మాట్లాడండి',
    voiceConsoleSubtitle: 'తెలుగు, హిందీ మరియు ఇంగ్లీష్‌లో తక్షణ వాయిస్ AI సహాయం',
    voiceConsolePrompt: 'మీ సమస్య లేదా నోటీసు వివరాలు చెప్పడానికి మైక్రోఫోన్ నొక్కండి',
    quickActionHeading: 'శీఘ్ర ఎంపికలు',
    guardrailsBanner: 'కచ్చితమైన ధృవీకరణ: కదం అధికారిక ప్రభుత్వ సమాచారాన్ని మాత్రమే అందిస్తుంది, OTPలు లేదా పాస్‌వర్డ్‌లను ఎప్పుడూ అడగదు.',
    openServiceDesk: 'హబ్‌ను తెరవండి →',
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
      'कदम एक स्वतंत्र नागरिक सहायता साधन है जो आधिकारिक प्रक्रियाओं को समझाता है और सत्यापित सरकारी पोर्टलों पर निर्देशित करता है।',

    analyzingResponse: 'आधिकारिक विभागीय दिशानिर्देशों की जांच की जा रही है...',
    genericError: 'वर्तमान में उत्तर नहीं मिल सका। कृपया पुनः प्रयास करें।',
    startNewCaseError: 'जारी रखने के लिए कृपया नया मामला शुरू करें।',
    micPermissionDenied:
      'माइक्रोफ़ोन अनुमति अस्वीकृत कर दी गई। कृपया ब्राउज़र में अनुमति दें या नीचे टाइप करें।',
    noMicDetected:
      'कोई माइक्रोफ़ोन नहीं मिला। कृपया माइक्रोफ़ोन कनेक्ट करें या नीचे टाइप करें।',
    noSpeechDetected:
      'कोई स्पष्ट आवाज़ नहीं सुनी गई। कृपया फिर से बोलने के लिए टैप करें या टाइप करें।',
    voiceNotConfigured: 'की (Key) सेट नहीं है।',
    aiNotConfigured: 'की (Key) सेट नहीं है।',
    ttsNotConfigured: 'की (Key) सेट नहीं है।',
    invalidApiKey: 'अमान्य API कुंजी (Key) या अनधिकृत एक्सेस।',
    providerUnavailable: 'AI सेवा अस्थायी रूप से अनुपलब्ध है। कृपया कुछ समय बाद पुनः प्रयास करें।',
    providerTimeout: 'अनुरोध का समय समाप्त हो गया। कृपया पुनः प्रयास करें।',
    apiNoticeUnconfigured: 'API कुंजी सेट नहीं है (ऑफ़लाइन मोड)',
    badgeVerifiedGuidance: 'सत्यापित मार्गदर्शन',
    badgeInformationNeeded: 'अतिरिक्त जानकारी आवश्यक',
    badgeScopeNotice: 'दायरा सूचना / नोट',
    followUpClarificationLabel: 'अतिरिक्त स्पष्टीकरण:',

    brandTagline: 'आपका नागरिक सहायता साथी',
    welcomeHeading: 'नमस्ते, कदम में आपका स्वागत है',
    sloganTitle: 'आपकी आवाज़। आपके अधिकार।',
    sloganSubtext: 'स्कॉलरशिप, पैन और पासपोर्ट जैसी सरकारी सेवाओं के लिए स्पष्ट मार्गदर्शन प्राप्त करें।',
    navAskKadam: 'कदम से पूछें',
    navMyCases: 'मेरे मामले',
    recentConversations: 'हाल के',
    noRecentConversations: 'अभी कोई बातचीत नहीं है',
    activeCaseBadge: 'सक्रिय मामला',
    typeQuestionPrompt: 'टाइप करके पूछें',
    hideTypeQuestion: 'टाइपिंग छिपाएं',
    cardScholarshipTitle: 'क्या मैं स्कॉलरशिप के लिए पात्र हूँ?',
    cardScholarshipSub: 'NSP मार्गदर्शन और सहायता',
    cardPanTitle: 'पैन कार्ड के लिए कैसे आवेदन करें?',
    cardPanSub: 'आवेदन और सेवाएँ',
    cardPassportTitle: 'पासपोर्ट के लिए क्या चरण हैं?',
    cardPassportSub: 'आवेदन, स्थिति और अधिक',

    portalAuthorityBanner: 'राष्ट्रीय नागरिक सहायता पोर्टल • डिजिटल पब्लिक इंफ्रास्ट्रक्चर मार्गदर्शन',
    portalOfficialBadge: 'आधिकारिक सरकारी दिशानिर्देशों पर आधारित नियम प्रणाली',
    portalLiveStatus: 'सक्रिय एवं चालू',
    panHubDept: 'आयकर विभाग • NSDL / UTIITSL',
    panHubStatus: 'सक्रिय • तत्काल e-PAN एवं फॉर्म 49A/CR',
    panHubDesc: 'नए पैन कार्ड, 10-मिनट तत्काल e-PAN, नाबालिग (माइनर) आवेदन तथा नाम/पते में सुधार हेतु आधिकारिक दिशानिर्देश।',
    passportHubDept: 'विदेश मंत्रालय (MEA)',
    passportHubStatus: 'सक्रिय • सामान्य एवं तत्काल योजना',
    passportHubDesc: 'नए पासपोर्ट, तत्काल पात्रता, पुलिस सत्यापन (PV) ट्रैकिंग एवं अपॉइंटमेंट हेतु सत्यापित प्रक्रियाएं।',
    nspHubDept: 'इलेक्ट्रॉनिक्स एवं सूचना प्रौद्योगिकी मंत्रालय • NSP 2.0',
    nspHubStatus: 'सक्रिय • सत्र 2024-25 योजनाएं खुली हैं',
    nspHubDesc: 'प्री/पोस्ट-मैट्रिक छात्रवृत्ति, डिफेक्टिव आवेदन सुधार, INO/DNO सत्यापन विलंब एवं PFMS भुगतान ट्रैकिंग।',
    voiceConsoleTitle: 'अपनी समस्या सहज भाषा में बोलें',
    voiceConsoleSubtitle: 'हिन्दी, तेलुगु और अंग्रेज़ी में तुरंत बहुभाषी AI सहायता',
    voiceConsolePrompt: 'अपनी समस्या या सरकारी नोटिस का विवरण बोलने के लिए माइक टैप करें',
    quickActionHeading: 'त्वरित विकल्प',
    guardrailsBanner: 'सख्त सत्यापन: कदम केवल आधिकारिक सरकारी स्रोतों का हवाला देता है और कभी भी OTP, पासवर्ड या निजी दस्तावेज़ नहीं मांगता।',
    openServiceDesk: 'हब खोलें →',
  },
};

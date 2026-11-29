import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_DIR = join(__dirname, "../knowledge");
const CATALOG_PATH = join(KNOWLEDGE_DIR, "service-catalog.json");

const STOP_WORDS = new Set([
  // English stop words & generic filler
  "a", "an", "the", "is", "are", "was", "were", "my", "i", "me", "to", "for",
  "of", "in", "on", "at", "and", "or", "with", "what", "how", "why", "do",
  "does", "did", "can", "it", "this", "that", "from", "have", "has", "been",
  "about", "please", "tell", "help", "application", "government", "service",
  "should", "could", "would", "there", "here", "any", "get", "know", "want",
  "hello", "hey", "thanks", "thank", "you", "okay", "sir", "madam", "kindly",
  "some", "something", "anything", "nothing", "now",
  // Hindi (Devanagari) stop words & generic filler
  "नमस्ते", "नमस्कार", "हैलो", "हाय", "मदद", "सहायता", "कृपया", "करो", "करें",
  "करना", "करने", "करता", "करती", "करते", "मेरा", "मेरी", "मेरे", "मुझे",
  "मुझको", "हमारा", "हमारी", "हमारे", "हमें", "आप", "आपका", "आपकी", "क्या",
  "कैसे", "कब", "क्यों", "कौन", "कहाँ", "किस", "किसे", "किसको", "किसका",
  "किसकी", "चाहिए", "चाहता", "चाहती", "बताओ", "बताइए", "बताएं", "समझाओ",
  "समझाइए", "जानकारी", "बारे", "में", "पर", "से", "को", "का", "की", "के",
  "लिए", "और", "या", "यह", "वह", "इस", "उस", "है", "हैं", "हूँ", "था",
  "थी", "थे", "हो", "हुआ", "हुई", "हुए", "गया", "गई", "गए", "रहा", "रही",
  "रहे", "सकता", "सकती", "सकते", "नहीं", "कुछ", "कोई", "अभी", "प्लीज",
  "हेल्प", "आवेदन", "एप्लीकेशन", "फॉर्म", "सरकारी", "सेवा", "करूं", "करूँ",
  // Hinglish (Romanized) stop words & generic filler
  "namaste", "namaskar", "madad", "sahayata", "kripya", "karo", "kare", "karein",
  "karna", "karne", "karta", "karti", "karu", "karun", "mera", "meri", "mere",
  "mujhe", "mujhko", "humara", "aap", "aapka", "kya", "kaise", "kab", "kyun",
  "kyu", "kaun", "kahan", "kis", "chahiye", "chahta", "batao", "bataiye",
  "bataye", "jankari", "baare", "bare", "mein", "liye", "aur", "yeh", "woh",
  "hai", "hain", "hoon", "hua", "huyi", "gaya", "gayi", "raha", "rahi",
  "sakta", "sakti", "nahi", "nahin", "kuch", "koi", "abhi", "aavedan",
  "sarkari", "seva", "plz",
  // Telugu (Script) stop words & generic filler
  "నమస్కారం", "నమస్తే", "హలో", "హాయ్", "సహాయం", "సహాయము", "దయచేసి", "చేయండి",
  "చేయాలి", "చేస్తున్నాను", "నాకు", "నేను", "మాకు", "మేము", "మీరు", "ఏమి",
  "ఏమిటి", "ఏంటీ", "ఏంటి", "ఎలా", "ఎప్పుడు", "ఎందుకు", "ఎవరు", "ఎక్కడ",
  "ఎవరికి", "చెప్పండి", "తెలపండి", "వివరించండి", "వివరాలు", "సమాచారం",
  "గురించి", "కోసం", "లో", "పై", "నుండి", "కి", "కు", "యొక్క", "మరియు",
  "లేదా", "ఇది", "అది", "ఉంది", "ఉన్నాయి", "అయింది", "అవుతుంది", "కావాలి",
  "వచ్చింది", "లేదు", "కాదు", "కొంచెం", "ఏదైనా", "ప్లీజ్", "హెల్ప్",
  "దరఖాస్తు", "అప్లికేషన్", "ఫారం", "ప్రభుత్వ", "సేవ", "ఏమైంది",
  // Tenglish (Romanized) stop words & generic filler
  "namaskaram", "sahayam", "dayachesi", "cheyandi", "cheyali", "naku", "naaku",
  "nenu", "maku", "memu", "meeru", "emi", "emiti", "enti", "ela", "eppudu",
  "enduku", "evaru", "ekkada", "cheppandi", "vivaralu", "gurinchi", "kosam",
  "undi", "unnayi", "ayindi", "kavali", "vachindi", "ledu", "kadu", "konchem",
  "edaina", "darakhastu", "prabhutva", "seva", "emayindi", "naa",
]);

const SYNONYM_MAP = {
  // Pending / stuck / delay (English, Hinglish, Tenglish, Hindi, Telugu)
  stuck: ["pending", "delay", "delayed", "institute", "police", "verification", "status"],
  pending: ["pending", "delay", "delayed", "verification", "status", "institute", "police"],
  delay: ["pending", "delayed", "verification", "status"],
  delayed: ["pending", "delay", "verification", "status"],
  arrived: ["pending", "dispatched", "received", "status"],
  received: ["dispatched", "status", "pending", "undelivered"],
  atka: ["pending", "delay", "delayed", "verification", "status"],
  atki: ["pending", "delay", "delayed", "verification", "status"],
  atke: ["pending", "delay", "delayed", "verification", "status"],
  ruka: ["pending", "delay", "delayed", "verification", "status"],
  ruki: ["pending", "delay", "delayed", "verification", "status"],
  latka: ["pending", "delay", "delayed", "verification", "status"],
  deri: ["pending", "delay", "delayed", "verification", "status"],
  lambit: ["pending", "delay", "delayed", "verification", "status"],
  aagipoyindi: ["pending", "delay", "delayed", "verification", "status"],
  agipoyindi: ["pending", "delay", "delayed", "verification", "status"],
  aalasyam: ["pending", "delay", "delayed", "verification", "status"],
  alasyam: ["pending", "delay", "delayed", "verification", "status"],
  raledu: ["pending", "delay", "delayed", "dispatched", "undelivered", "status"],
  raaledu: ["pending", "delay", "delayed", "dispatched", "undelivered", "status"],
  // Institute / school / college
  institute: ["ino", "nodal", "verification", "pending"],
  college: ["institute", "ino", "bonafide", "nodal"],
  school: ["institute", "ino", "bonafide", "nodal"],
  // Minor / child / under 18
  minor: ["representative", "assessee", "parent", "guardian", "under", "49a", "annexure", "infant", "age"],
  child: ["minor", "representative", "assessee", "parent", "guardian", "49a", "annexure", "infant", "age"],
  children: ["minor", "representative", "assessee", "parent", "guardian", "49a", "annexure", "infant", "age"],
  young: ["minor", "representative", "assessee", "parent"],
  kid: ["minor", "representative", "assessee", "parent", "annexure"],
  kids: ["minor", "representative", "assessee", "parent", "annexure"],
  under18: ["minor", "representative", "assessee", "parent", "guardian", "49a", "age"],
  age: ["minor", "child", "infant", "eligibility", "under", "representative"],
  minimum: ["age", "eligibility", "minor", "under"],
  infant: ["minor", "child", "newborn", "parent", "guardian", "annexure", "age"],
  baby: ["minor", "child", "infant", "newborn", "parent", "annexure"],
  bacche: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  bachche: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  baccha: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  bacha: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  chote: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  chhote: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  chota: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  nabalig: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  naabalig: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  pillala: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  pillalu: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  chinna: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  mainar: ["minor", "representative", "assessee", "parent", "guardian", "49a"],
  // Apply / fresh / renewal / re-issue / tatkal
  apply: ["procedure", "fresh", "online", "appointment", "steps", "form", "49a"],
  applying: ["procedure", "fresh", "online", "appointment", "steps", "form", "49a"],
  fresh: ["procedure", "online", "appointment", "steps", "form", "49a"],
  renewal: ["re-issue", "fresh", "procedure", "online", "appointment", "steps"],
  renew: ["re-issue", "fresh", "procedure", "online", "appointment", "steps"],
  reissue: ["re-issue", "fresh", "procedure", "online", "appointment", "steps"],
  "re-issue": ["re-issue", "fresh", "procedure", "online", "appointment", "steps"],
  tatkal: ["re-issue", "fresh", "procedure", "online", "appointment", "steps", "psk"],
  tatkaal: ["re-issue", "fresh", "procedure", "online", "appointment", "steps", "psk"],
  banwana: ["apply", "procedure", "fresh", "online", "steps", "form", "49a"],
  banwane: ["apply", "procedure", "fresh", "online", "steps", "form", "49a"],
  banaye: ["apply", "procedure", "fresh", "online", "steps", "form", "49a"],
  banayein: ["apply", "procedure", "fresh", "online", "steps", "form", "49a"],
  banega: ["apply", "procedure", "fresh", "online", "steps", "form", "49a"],
  naya: ["new", "fresh", "procedure", "form", "49a"],
  nayi: ["new", "fresh", "procedure", "form", "49a"],
  kotta: ["new", "fresh", "procedure", "form", "49a"],
  kotha: ["new", "fresh", "procedure", "form", "49a"],
  // Errors / discrepancy / mismatch / correction / fields
  mistake: ["discrepancy", "error", "mismatch", "defective", "correction"],
  wrong: ["discrepancy", "error", "mismatch", "defective", "correction"],
  spelling: ["discrepancy", "mismatch", "correction", "name"],
  blurred: ["illegible", "defective", "clear", "upload"],
  unclear: ["illegible", "defective", "clear", "upload"],
  galat: ["discrepancy", "error", "mismatch", "defective", "correction", "wrong"],
  galti: ["discrepancy", "error", "mismatch", "defective", "correction", "wrong"],
  ghalti: ["discrepancy", "error", "mismatch", "defective", "correction", "wrong"],
  truti: ["discrepancy", "error", "mismatch", "defective", "correction"],
  tappu: ["discrepancy", "error", "mismatch", "defective", "correction", "wrong"],
  thappu: ["discrepancy", "error", "mismatch", "defective", "correction", "wrong"],
  tappuga: ["discrepancy", "error", "mismatch", "defective", "correction", "wrong"],
  porapatu: ["discrepancy", "error", "mismatch", "defective", "correction", "wrong"],
  saripoledhu: ["mismatch", "discrepancy", "correction"],
  saripoledu: ["mismatch", "discrepancy", "correction"],
  sudhar: ["correction", "changes", "update", "discrepancy", "edit", "resubmit"],
  sudharna: ["correction", "changes", "update", "discrepancy", "edit"],
  badalna: ["correction", "changes", "update", "edit"],
  sanshodhan: ["correction", "changes", "update", "edit"],
  marpu: ["correction", "changes", "update", "discrepancy", "edit"],
  maarpu: ["correction", "changes", "update", "discrepancy", "edit"],
  marchali: ["correction", "changes", "update", "edit"],
  saricheyali: ["correction", "changes", "update", "edit"],
  savarana: ["correction", "changes", "update", "defective", "resubmit"],
  peru: ["name", "spelling", "mismatch", "correction", "discrepancy"],
  naam: ["name", "spelling", "mismatch", "correction", "discrepancy"],
  dob: ["date", "birth", "mismatch", "correction", "discrepancy", "proof"],
  janmtithi: ["date", "birth", "mismatch", "correction", "discrepancy"],
  pita: ["father", "parent", "name", "mismatch", "correction"],
  tandri: ["father", "parent", "name", "mismatch", "correction"],
  // Scholarship / NSP
  scholarship: ["scholarship", "nsp", "bonafide", "institute", "ino", "nodal", "verification"],
  chhatravritti: ["scholarship", "nsp", "bonafide", "institute", "ino", "nodal", "verification"],
  chatravritti: ["scholarship", "nsp", "bonafide", "institute", "ino", "nodal", "verification"],
  chhatravriti: ["scholarship", "nsp", "bonafide", "institute", "ino", "nodal", "verification"],
  upakara: ["scholarship", "nsp", "bonafide", "institute", "ino", "nodal", "verification"],
  upakaravetanam: ["scholarship", "nsp", "bonafide", "institute", "ino", "nodal", "verification"],
  // Defective / returned / rejection / eligibility
  defective: ["defective", "returned", "correction", "resubmit", "remark", "upload"],
  defect: ["defective", "returned", "correction", "resubmit", "remark", "upload"],
  wapas: ["returned", "defective", "resubmit", "re-dispatch"],
  vapas: ["returned", "defective", "resubmit", "re-dispatch"],
  venakki: ["returned", "defective", "resubmit", "re-dispatch"],
  tirigi: ["returned", "defective", "resubmit", "re-dispatch"],
  ineligible: ["eligibility", "eligible", "rejected", "criteria", "guidelines"],
  eligible: ["eligibility", "criteria", "guidelines"],
  reject: ["rejected", "rejection", "reason", "grievance", "eligibility"],
  rejected: ["rejection", "reason", "grievance", "eligibility"],
  kharij: ["rejected", "rejection", "reason", "grievance", "eligibility"],
  aswikrit: ["rejected", "rejection", "reason", "grievance"],
  apatra: ["ineligible", "eligibility", "rejected", "criteria"],
  // Status / tracking / police / grievance
  coupon: ["utiitsl", "tracking", "status"],
  acknowledgement: ["protean", "tracking", "status", "return"],
  police: ["verification", "pvr", "sho", "rpo", "adverse", "pending"],
  pulis: ["police", "verification", "pvr", "sho", "rpo"],
  polisu: ["police", "verification", "pvr", "sho", "rpo"],
  satyapan: ["verification", "police", "pvr"],
  parisilana: ["verification", "police", "pvr"],
  complaint: ["grievance", "feedback", "srn", "helpline", "helpdesk"],
  grievance: ["grievance", "feedback", "srn", "helpline", "helpdesk", "nodal"],
  shikayat: ["grievance", "feedback", "srn", "helpline", "helpdesk"],
  shikaayat: ["grievance", "feedback", "srn", "helpline", "helpdesk"],
  phiryad: ["grievance", "feedback", "srn", "helpline", "helpdesk"],
  firyad: ["grievance", "feedback", "srn", "helpline", "helpdesk"],
  phiryadu: ["grievance", "feedback", "srn", "helpline", "helpdesk"],
  firyadu: ["grievance", "feedback", "srn", "helpline", "helpdesk"],
  stetas: ["status", "tracking", "dispatched", "printed"],
  sthiti: ["status", "tracking", "dispatched", "printed"],
};

const ADDRESS_PROOF_OR_UPDATE_REGEX =
  /\b(address\s+(?:proof|mismatch|change|update|correction|wrong|error)|change\s+(?:my\s+)?address|update\s+(?:my\s+)?address|wrong\s+address)\b|(पते\s+का\s+प्रमाण|पता\s+(?:गलत|बदल|सुधार|अपडेट|सही)|गलत\s+पता|చిరునామా\s*(?:రుజువు|తప్పు|మార్చ|మార్పు|అప్డేట్|సవరణ)|తప్పు\s+చిరునామా)/i;

const SPECIFIC_UNCOVERED_QUERY_REGEX = new RegExp(
  [
    // English: timings, hours, holidays, center address/phone, specific Hyderabad PSK localities, live status
    "\\b(timings?|opening\\s+(?:hours?|time)|closing\\s+(?:hours?|time)|working\\s+(?:hours?|days?)|office\\s+(?:hours?|timings?)|public\\s+inquiry\\s+hours?|lunch\\s+(?:break|hours?|time)|saturday|sunday|holiday|closed\\s+(?:on|today)|open\\s+(?:on|today|till|at)|what\\s+time\\s+(?:does|do|is|will)\\b.{0,40}\\b(?:open|close))\\b",
    "\\b((?:cent(?:re|er)|office|psk|popsk|rpo|kendra|seva\\s+kendra)\\s+(?:address|location|phone|contact|number|directions|landmark)|where\\s+is\\s+[\\w\\s]{0,35}\\b(?:cent(?:re|er)|office|psk|popsk|rpo|kendra)\\b|(?:address|phone\\s+number|contact\\s+number|location)\\s+(?:of|for)\\s+(?:the\\s+)?[\\w\\s]{0,35}\\b(?:cent(?:re|er)|office|psk|popsk|rpo|kendra)\\b|local\\s+(?:office|cent(?:re|er)|psk|popsk|rpo)\\s+(?:details|address|phone|number|timings?))\\b",
    "\\b(check\\s+my\\s+(?:live|current)\\s+(?:application\\s+)?status|live\\s+(?:application\\s+)?status|status\\s+(?:right\\s+now|at\\s+this\\s+moment)|exact\\s+date\\s+when\\s+(?:it|my\\s+application|my\\s+passport|my\\s+pan|my\\s+scholarship)\\s+will\\s+be\\s+(?:approved|dispatched|credited)|when\\s+(?:exactly\\s+)?will\\s+my\\s+(?:application|passport|pan|scholarship)\\s+be\\s+(?:approved|credited)|is\\s+my\\s+(?:application|passport|pan|scholarship)\\s+approved\\s+(?:yet|now)|look\\s*up\\s+my\\s+(?:application|status|record))\\b",
    // Hinglish & Tenglish (Romanized) timings, center address, live status
    "\\b(kis\\s+samay|kitne\\s+baje|kab\\s+khul(?:ta|ti|te|ega|egi)?|kab\\s+(?:open|close)\\s+ho(?:ta|ti|te|ga|gi)?|kab\\s+band\\s+ho(?:ta|ti|ga|gi)?|khulne\\s+ka\\s+samay|band\\s+hone\\s+ka\\s+samay|(?:office|kendra|cent(?:er|re)|psk|popsk|rpo)\\s+(?:ka\\s+)?samay|samay\\s+kya|khulta|khulti|shaniwar|shanivar|ravivar|chutti|chhutti|office\\s+time|ye\\s+samayam|enni\\s+gantalaku|eppudu\\s+terustaru|eppudu\\s+open|eppudu\\s+close|eppudu\\s+moostaru|teriche\\s+samayam|office\\s+samayam|shanivaram|aadivaram|selavu|(?:cent(?:re|er)|office|psk|popsk|rpo|kendra|kendram|branch)\\s+(?:ka\\s+|lo\\s+|mein\\s+|me\\s+)?(?:pata|chirunama|address|location|phone|number|kahan|kidhar|ekkada)|(?:cent(?:re|er)|office|psk|popsk|rpo|kendra|kendram|branch)\\b[\\w\\s]{0,35}\\b(?:kahan\\s+(?:hai|par\\s+hai|sthit\\s+hai)|kidhar\\s+hai|ekkada\\s+(?:undi|untundi))|(?:pata|address|chirunama)\\s+(?:kya\\s+hai|batao|bataiye|emiti|cheppandi)|abhi\\s+status\\s+check)\\b",
    "\\b(begumpet|ameerpet|kukatpally|tolichowki)\\b",
    // Hindi (Devanagari) timings, center address/phone, live status (no ASCII \\b)
    "(किस\\s+समय|कितने\\s+बजे|कब\\s+खुलत[ाीे]?|कब\\s+बंद|खुलने\\s+का\\s+समय|बंद\\s+होने\\s+का\\s+समय|समय\\s+क्या|टाइमिंग्स?|(?:ऑफिस|दफ्तर|केंद्र|केन्द्र|सेंटर|कार्यालय)\\s*(?:का\\s+)?(?:टाइम|समय|घंटे)|शनिवार|रविवार|छुट्टी|अवकाश|(?:केंद्र|केन्द्र|सेंटर|ऑफिस|दफ्तर|कार्यालय|ब्रांच|शाखा|पी\\s*एस\\s*के|psk|popsk|rpo)\\s*(?:का|के|की)?\\s*(?:पता|लोकेशन|एड्रेस|फोन|नंबर|संपर्क|कहाँ|किधर)|(?:केंद्र|केन्द्र|सेंटर|ऑफिस|दफ्तर|कार्यालय|ब्रांच|शाखा|पी\\s*एस\\s*के|psk|popsk|rpo)[^\\n?.।]{0,35}कहाँ\\s+(?:स्थित\\s+)?(?:है|हैं)|(?:नजदीकी|निकटतम)\\s+(?:पासपोर्ट|पैन|ऑफिस|केंद्र|सेंटर)|(?:पता|लोकेशन)\\s*(?:क्या\\s+है|बताओ|बताइए)|लाइव\\s*स्टेटस|अभी\\s+(?:मेरा|मेरी)?\\s*(?:आवेदन|एप्लीकेशन|पासपोर्ट|पैन|स्कॉलरशिप)?\\s*(?:स्टेटस|स्थिति)\\s*(?:चेक|जांच|बताओ|बताइए|देख)|मेरा\\s+(?:आवेदन|पासपोर्ट|पैन|स्कॉलरशिप)\\s+(?:कब\\s+अप्रूव|अप्रूव\\s+हुआ\\s+क्या|अभी\\s+पास\\s+हुआ)|बेगमपेट|अमीरपेट|कुकटपल्ली|टोलीचौकी)",
    // Telugu (Script) timings, center address/phone, live status (no ASCII \\b)
    "(ఏ\\s+సమయం|ఎన్ని\\s+గంటల|ఎప్పుడు\\s+తెరుస్తార|ఎప్పుడు\\s+మూస్తార|ఎప్పుడు\\s+ఓపెన్|ఎప్పుడు\\s+క్లోజ్|తెరిచే\\s+సమయం|మూసే\\s+సమయం|సమయం\\s+ఏమిటి|టైమింగ్స్?|(?:ఆఫీస్|కేంద్రం|సెంటర్|కార్యాలయ)\\s*(?:యొక్క\\s+)?(?:సమయం|టైం|టైమ్)|శనివారం|ఆదివారం|సెలవు|(?:కేంద్రం|సెంటర్|ఆఫీస్|కార్యాలయం|బ్రాంచ్|శాఖ|పీ\\s*ఎస్\\s*కే|psk|popsk|rpo)\\s*(?:యొక్క|కి|లో)?\\s*(?:చిరునామా|అడ్రస్|లొకేషన్|ఫోన్|నంబర్|ఎక్కడ)|(?:కేంద్రం|సెంటర్|ఆఫీస్|కార్యాలయం|బ్రాంచ్|శాఖ|పీ\\s*ఎస్\\s*కే|psk|popsk|rpo)[^\\n?.]{0,35}ఎక్కడ\\s+(?:ఉంది|ఉంటుంది)|సమీప\\s+(?:పాస్పోర్ట్|పాన్|ఆఫీస్|కేంద్రం|సెంటర్)|(?:చిరునామా|లొకేషన్)\\s*(?:ఏమిటి|చెప్పండి)|లైవ్\\s*స్టేటస్|ప్రస్తుత\\s+(?:లైవ్\\s+)?స్టేటస్\\s*(?:ఏమిటో\\s*చెప్పు|చెప్పండి|చెక్\\s*చేయండి)|నా\\s+(?:దరఖాస్తు|అప్లికేషన్|పాస్పోర్ట్|పాన్|స్కాలర్షిప్)\\s+(?:ఇప్పుడు\\s+అప్రూవ్\\s+అయిందా|ఎప్పుడు\\s+అప్రూవ్\\s+అవుతుంది|లైవ్\\s+స్టేటస్)|బేగంపేట్|అమీర్పేట్|కూకట్పల్లి|టోలీచౌకి)",
  ].join("|"),
  "i"
);

function asksUncoveredSpecificDetails(query) {
  if (!query || typeof query !== "string") return false;
  const cleanQuery = query.replace(/[\u200C\u200D]/g, "").trim();
  if (!cleanQuery) return false;
  if (SPECIFIC_UNCOVERED_QUERY_REGEX.test(cleanQuery)) return true;
  if (
    !ADDRESS_PROOF_OR_UPDATE_REGEX.test(cleanQuery) &&
    /(?:^|\s)(?:पता|చిరునామా|samay)(?:\s*\??\s*$)/i.test(cleanQuery)
  ) {
    return true;
  }
  return false;
}

const UNSUPPORTED_CIVIC_SERVICES_ENGLISH =
  /\b(driving\s+licen[sc]e|driver'?s?\s+licen[sc]e|dl\b|rto\b|ration\s+card|voter\s+id|epic\s+card|election\s+card|electoral\s+roll|birth\s+certificate|death\s+certificate|caste\s+certificate|income\s+certificate|domicile\s+certificate|residence\s+certificate|nativity\s+certificate|aay\s+praman\s*patra|aay\s+certificate|jati\s+praman\s*patra|jaati\s+praman\s*patra|jati\s+certificate|jaati\s+certificate|(?:mool\s+|mul\s+)?niwas\s+praman\s*patra|(?:mool\s+|mul\s+)?nivas\s+praman\s*patra|niwas\s+certificate|nivas\s+certificate|aawasiya\s+praman\s*patra|awasiya\s+praman\s*patra|(?:income|caste|domicile|birth|death|janam|janma|mrityu)\s+praman\s*patra|aadayam\s+(?:certificate|dhruvikarana|patram)|aadaayam\s+(?:certificate|dhruvikarana|patram)|adayam\s+(?:certificate|dhruvikarana|patram)|aadayapu\s+(?:certificate|dhruvikarana|patram)|kulam\s+(?:certificate|dhruvikarana|patram)|kula\s+(?:certificate|dhruvikarana|patram)|nivaasa\s+(?:certificate|dhruvikarana|patram)|nivasa\s+(?:certificate|dhruvikarana|patram)|janana\s+(?:certificate|dhruvikarana|patram)|marana\s+(?:certificate|dhruvikarana|patram)|property\s+tax|electricity\s+(?:bill|connection)|water\s+(?:bill|connection)|dharani|patta|epfo?\b|provident\s+fund|\bpf\s+withdrawal\b|ayushman\s+(?:bharat|card)|pm[-\s]*kisan|lpg\s+(?:subsidy|cylinder|connection|kyc)|gas\s+(?:cylinder|subsidy|connection)|uidai\b|aadhaar\s+(?:enrolment|update|correction|card|download))\b/i;

// Indic scripts (Telugu, Devanagari) do not use ASCII \b word boundaries
const UNSUPPORTED_CIVIC_SERVICES_INDIC =
  /(రైస్\s*కార్డు|రేషన్\s*కార్డు|డ్రైవింగ్\s*లైసెన్స్|ఆర్టీఓ|ఆధార్\s*కార్డు|పీఎఫ్|ఈపీఎఫ్ఓ|ప్రావిడెంట్\s*ఫండ్|ఓటర్\s*ఐడీ|ఓటర్\s*కార్డు|ఓటరు\s*గుర్తింపు\s*కార్డు|ఎపిక్\s*కార్డు|జనన\s*ధృవీకరణ|జనన\s*సర్టిఫికెట్|మరణ\s*ధృవీకరణ|మరణ\s*సర్టిఫికెట్|కులం\s*సర్టిఫికెట్|కుల\s*(?:ధృవీకరణ|సర్టిఫికెట్)|క్యాస్ట్\s*సర్టిఫికెట్|ఆదాయ\s*ధృవీకరణ|ఆదాయ\s*సర్టిఫికెట్|ఆదాయపు\s*ధృవీకరణ|ఇన్కమ్\s*సర్టిఫికెట్|నివాస\s*(?:ధృవీకరణ|సర్టిఫికెట్)|డొమిసైల్\s*సర్టిఫికెట్|రెసిడెన్స్\s*సర్టిఫికెట్|విద్యుత్\s*బిల్లు|కరెంట్\s*బిల్లు|నీటి\s*బిల్లు|వాటర్\s*బిల్లు|పీఎం\s*కిసాన్|పీఎం-కిసాన్|ఆయుష్మాన్\s*భారత్|ఆరోగ్యశ్రీ|ఎల్పీజీ|గ్యాస్\s*(?:సబ్సిడీ|సిలిండర్|కనెక్షన్)|ड्राइविंग\s*लाइसेंस|लर्निंग\s*लाइसेंस|आरटीओ|राशन\s*कार्ड|वोटर\s*आईडी|वोटर\s*कार्ड|मतदाता\s*(?:पहचान\s*पत्र|कार्ड)|जन्म\s*प्रमाण\s*पत्र|जन्म\s*प्रमाणपत्र|मृत्यु\s*प्रमाण\s*पत्र|मृत्यु\s*प्रमाणपत्र|जाति\s*प्रमाण\s*पत्र|जाति\s*प्रमाणपत्र|कास्ट\s*सर्टिफिकेट|आय\s*प्रमाण\s*पत्र|आय\s*प्रमाणपत्र|इनकम\s*सर्टिफिकेट|निवास\s*प्रमाण\s*पत्र|निवास\s*प्रमाणपत्र|मूल\s*निवास|आवासीय\s*प्रमाण\s*पत्र|डोमिसाइल\s*सर्टिफिकेट|बिजली\s*(?:का\s*)?(?:बिल|कनेक्शन)|पानी\s*(?:का\s*)?बिल|जल\s*(?:कर|कनेक्शन)|आधार\s*कार्ड|पीएफ|ईपीएफओ|भविष्य\s*निधि|पीएम\s*किसान|पीएम-किसान|प्रधानमंत्री\s*किसान|आयुष्मान\s*भारत|आयुष्मान\s*कार्ड|एलपीजी|गैस\s*(?:सब्सिडी|सिलेंडर|सिलिंडर|कनेक्शन))/i;

export function isExplicitlyUnsupportedService(text) {
  if (!text || typeof text !== "string") return false;
  const cleanText = text.replace(/[\u200C\u200D]/g, "");
  const lower = cleanText.toLowerCase();
  const hasSupported =
    /\b(?:nsp|national\s+scholarship|scholarships?|chhatravritti|chatravritti|chhatravriti|upakara(?:vetanam)?|bonafide|ino|pan|pancard|49a|protean|utiitsl|passports?|pasport|passpot|psk|popsk|rpo|pvr)\b|(?:పాన్|ప్యాన్|పాస్?పోర్|పాసుపోర్|స్కాలర్|ఉపకార|ఎన్ఎస్పి|पैन|पासपोर्ट|स्कॉलरशिप|छात्रवृत्ति|एनएसपी)/i.test(
      lower
    );
  if (
    hasSupported &&
    !/(driving\s+licen|ration\s+card|రైస్|రేషన్|డ్రైవింగ్|राशन|ड्राइविंग)/i.test(
      lower
    )
  ) {
    return false;
  }
  return (
    UNSUPPORTED_CIVIC_SERVICES_ENGLISH.test(cleanText) ||
    UNSUPPORTED_CIVIC_SERVICES_INDIC.test(cleanText)
  );
}

export function getServiceCatalog() {
  return JSON.parse(readFileSync(CATALOG_PATH, "utf-8"));
}

export function getActiveServices() {
  return getServiceCatalog().filter((service) => service.status === "active");
}

export function isServiceActive(serviceId) {
  if (!serviceId) return false;
  return getActiveServices().some((service) => service.id === serviceId);
}

export function loadAllKnowledgeSources() {
  const docs = [];
  const entries = readdirSync(KNOWLEDGE_DIR);

  for (const entry of entries) {
    const fullPath = join(KNOWLEDGE_DIR, entry);
    if (!statSync(fullPath).isDirectory()) continue;

    const files = readdirSync(fullPath).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      const parsed = JSON.parse(readFileSync(join(fullPath, file), "utf-8"));
      if (Array.isArray(parsed)) {
        docs.push(...parsed);
      } else if (parsed && typeof parsed === "object") {
        docs.push(parsed);
      }
    }
  }

  return docs;
}

function tokenizeAndExpand(text) {
  if (!text || typeof text !== "string") return { raw: [], expanded: [] };
  const cleanText = text.replace(/[\u200C\u200D]/g, "");
  const normalizedTeluguAndHindi = cleanText
    .replace(/డిఫెక్టివ్|సవరణ|తిరిగి|डिफेक्टिव|त्रुटिपूर्ण|खामी|वापस|लौटा/g, " defective returned correction ")
    .replace(/పెండింగ్|ఆలస్యం|ఆగిపోయింది|రాలేదు|पेंडिंग|लंबित|अटक[ाीे]?|रुक[ाीे]?|देरी|विलंब/g, " pending delayed ")
    .replace(/తిరస్కరించ|రిజెక్ట్|తిరస్కరణ|रिजेक्ट|खारिज|अस्वीकृत/g, " rejected rejection ")
    .replace(/అనర్హత|ఇనెలిజిబుల్|అర్హత|अपात्र|इनएलिजिबल|पात्रता|योग्यता/g, " ineligible eligibility criteria ")
    .replace(/కారణం|తెలియదు|कारण/g, " reason ")
    .replace(/బోనఫైడ్|बोनाफाइड|సంస్థాన్|संस्थान|कॉलेज|स्कूल|కాలేజీ|స్కూల్/g, " bonafide institute college ")
    .replace(/మైనర్|పిల్లల|పిల్లలు|18\s*సంవత్సరాల\s*లోపు|नाबालिग|माइनर|बच्च[ाेो]ं?|छोट[ाेो]ं?|18\s*से\s*कम|अभिभावक|माता-पिता|తల్లిదండ్ర|సంరక్షక|ప్రతినిధి|प्रतिनिधि/g, " minor under18 representative assessee parent guardian 49a ")
    .replace(/స్టేటస్|స్థితి|స్ఠితి|ట్రాక్|स्टेटस|स्थिति|ट्रैक|डिस्पैच|प्रिंट|డిస్పాచ్/g, " status tracking dispatched printed ")
    .replace(/డిస్క్రిపెన్సీ|పేరు\s*సరిపోలలేదు|సరిపోలలేదు|పొరపాటు|विसंगति|डिस्क्रिपेंसी|गलत[ी]?/g, " discrepancy mismatch error wrong ")
    .replace(/పోలీస్\s*వెరిఫికేషన్|పోలీసు\s*పరిశీలన|పోలీస్|पुलिस\s*वेरिफिकेशन|पुलिस|सत्यापन|थाना|जांच/g, " police verification pvr ")
    .replace(/పాస్?పోర్[ట్టు]*|పాసుపోర్టు|पासपोर्ट/g, " passport ")
    .replace(/స్కాలర్‌?షిప్|స్కాలర్|ఉపకార\s*వేతనం|విద్యార్థి\s*వేతనం|स्कॉलरशिप|छात्रवृत्ति|एनएसपी|ఎన్ఎస్పి/g, " scholarship nsp ")
    .replace(/పాన్|ప్యాన్|पैन/g, " pan ")
    .replace(/దరఖాస్తు\s*(?:చేసు|చేయ)|అప్లై|आवेदन\s*कर|अप्लाई|बनवा[एएं]ं?|बनवाना|बनाना/g, " apply procedure fresh online ")
    .replace(/కొత్త|నయా|नया|नई|नए|ताजा/g, " new fresh ")
    .replace(/రెన్యూవల్|తత్కాల్|रिन्यूअल|तत्काल/g, " re-issue fresh procedure online appointment ")
    .replace(/ఫీజు|చెల్లింపు|రసీదు|शुल्क|फीस|भुगतान|रसीद/g, " fee payment challan online receipt ")
    .replace(/అపాయింట్మెంట్|अपॉइंटमेंट|अपॉइंटमेन्ट|स्लॉट|స్లాట్/g, " appointment slot schedule psk ")
    .replace(/తప్పు|సరిచేయ|సవరణ|మార్పు|మార్చాలి|అప్డేట్|गलती|सुधार|संशोधन|बदलना|बदलाव|अपडेट/g, " correction discrepancy mismatch change update ")
    .replace(/పేరు|नाम/g, " name spelling mismatch correction ")
    .replace(/తండ్రి|पिता/g, " father parent name ")
    .replace(/పుట్టిన\s*తేదీ|जन्म\s*तिथि|जन्मतिथि/g, " date birth dob mismatch correction ")
    .replace(/ఫోటో|फोटो/g, " photo signature correction ")
    .replace(/సంతకం|हस्ताक्षर|दस्तखत/g, " signature photo correction ")
    .replace(/ఫిర్యాదు|గ్రీవెన్స్|హెల్ప్లైన్|शिकायत|फरियाद|ग्रीवांस|हेल्पलाइन/g, " grievance feedback srn helpline helpdesk ");

  const raw = normalizedTeluguAndHindi
    .toLowerCase()
    .replace(/under\s+18/g, "under18 minor")
    .replace(/[^a-z0-9\u0900-\u097F\u0C00-\u0C7F\s-]/g, " ")
    .replace(/(^|\s)-+|-+(\s|$)/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

  const expanded = new Set(raw);
  for (const token of raw) {
    const synonyms = SYNONYM_MAP[token];
    if (synonyms) {
      for (const syn of synonyms) expanded.add(syn);
    }
  }
  return { raw, expanded: [...expanded] };
}

export function inferCandidateServices(queryText) {
  const normalized = (queryText || "").replace(/[\u200C\u200D]/g, "");
  const lower = normalized.toLowerCase();
  const candidates = new Set();
  if (
    /\b(?:nsp|national\s+scholarship|scholarships?|chhatravritti|chatravritti|chhatravriti|upakara(?:vetanam)?|bonafide|ino)\b|(?:స్కాలర్|ఉపకార|ఎన్ఎస్పి|स्कॉलरशिप|छात्रवृत्ति|एनएसपी)/i.test(
      lower
    )
  ) {
    candidates.add("nsp");
  }
  if (
    /\b(?:pan|pancard|49a|protean|utiitsl|representative\s+assessee|discrepancy\s+letter)\b|(?:పాన్|ప్యాన్|पैन)/i.test(
      lower
    )
  ) {
    candidates.add("pan");
  }
  if (
    /\b(?:passports?|pasport|passpot|psk|popsk|rpo|police\s+verification|pvr|file\s+number)\b|(?:పాస్?పోర్|పాసుపోర్|పోలీస్\s*వెరిఫికేషన్|पासपोर्ट|पुलिस\s*वेरिफिकेशन)/i.test(
      lower
    )
  ) {
    candidates.add("passport");
  }
  return [...candidates];
}

export function retrieveSources({
  serviceId,
  jurisdiction,
  issueType,
  applicationType,
  applicantAgeCategory,
  location,
  requiresLocationSpecificEvidence,
  query,
} = {}) {
  const allSources = loadAllKnowledgeSources();
  const queryText = [query, applicationType, applicantAgeCategory]
    .filter(Boolean)
    .join(" ");

  const asksSpecificLocationOrHours =
    Boolean(requiresLocationSpecificEvidence) ||
    asksUncoveredSpecificDetails(query || "");

  let targetServices = [];
  if (serviceId) {
    if (!isServiceActive(serviceId)) return [];
    targetServices = [serviceId];
  } else {
    targetServices = inferCandidateServices(queryText);
    if (targetServices.length === 0) return [];
  }

  const serviceDocs = allSources.filter((source) => {
    if (!targetServices.includes(source.serviceId)) return false;
    const meta = getActiveServices().find((s) => s.id === source.serviceId);
    if (
      meta?.jurisdiction !== "central" &&
      jurisdiction &&
      source.jurisdiction !== jurisdiction
    ) {
      return false;
    }
    return true;
  });

  if (serviceDocs.length === 0) return [];

  if (asksSpecificLocationOrHours) {
    const hasCoveringDoc = serviceDocs.some((source) => {
      const searchable = `${source.title || ""} ${source.topic || ""} ${source.sourceSection || ""} ${source.content || ""}`.toLowerCase();
      return /(timings|opening\s+hours|working\s+hours|begumpet|saturday|sunday|center\s+address)/i.test(
        searchable
      );
    });
    if (!hasCoveringDoc) return [];
  }

  const { raw: rawTokens, expanded: contextTokens } = tokenizeAndExpand(queryText);

  if (
    rawTokens.length === 0 &&
    !issueType &&
    !applicationType &&
    !applicantAgeCategory
  ) {
    return [];
  }

  const scored = serviceDocs
    .map((source) => {
      const titleLower = (source.title || "").toLowerCase();
      const topicLower = (source.topic || "").toLowerCase();
      const sectionLower = (source.sourceSection || "").toLowerCase();
      const contentLower = (source.content || "").toLowerCase();
      const searchableAll = `${titleLower} ${topicLower} ${sectionLower} ${contentLower}`;

      if (asksSpecificLocationOrHours) {
        if (location) {
          const locTokens = location
            .toLowerCase()
            .split(/[^a-z0-9\u0900-\u097F\u0C00-\u0C7F]+/)
            .filter((t) => t.length > 2);
          const hasLocationMatch = locTokens.some((t) => searchableAll.includes(t));
          if (!hasLocationMatch) {
            return { source, score: 0, keywordHits: 0 };
          }
        }
        const hasHoursOrLocation =
          /(timings|opening\s+hours|working\s+hours|begumpet|saturday|sunday|center\s+address)/i.test(
            searchableAll
          );
        if (!hasHoursOrLocation) {
          return { source, score: 0, keywordHits: 0 };
        }
      }

      let score = 0;
      let keywordHits = 0;

      if (issueType && source.issueTypes?.includes(issueType)) {
        score += 3;
      }

      if (
        applicantAgeCategory === "minor" &&
        (titleLower.includes("minor") || contentLower.includes("representative assessee"))
      ) {
        score += 8;
        keywordHits += 1;
      }

      if (
        applicationType === "new" &&
        (titleLower.includes("new pan") || contentLower.includes("form 49a"))
      ) {
        score += 4;
        keywordHits += 1;
      }

      for (const token of contextTokens) {
        let matched = false;
        if (titleLower.includes(token)) {
          score += 3;
          matched = true;
        }
        if (topicLower.includes(token)) {
          score += 2.5;
          matched = true;
        }
        if (sectionLower.includes(token)) {
          score += 2;
          matched = true;
        }
        if (contentLower.includes(token)) {
          score += 1;
          matched = true;
        }
        if (matched) keywordHits += 1;
      }

      if (rawTokens.length > 0 && keywordHits === 0) {
        return { source, score: 0, keywordHits: 0 };
      }

      return { source, score, keywordHits };
    })
    .filter((item) => item.score > 0);

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.source);
}

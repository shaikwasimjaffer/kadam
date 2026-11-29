import test from "node:test";
import assert from "node:assert/strict";
import {
  getActiveServices,
  getServiceCatalog,
  inferCandidateServices,
  isExplicitlyUnsupportedService,
  loadAllKnowledgeSources,
  retrieveSources,
} from "../services/knowledgeRetrieval.js";
import { validateModelOutput } from "../assistant/validator.js";
import { processAssistTurn } from "../assistant/conversationFlow.js";
import { createSession, getMaxSessionTurns } from "../assistant/sessionStore.js";
import { generateChatCompletionWithMeta } from "../services/sarvamChat.js";
import { generateSpeech } from "../services/sarvamSpeech.js";

function makeMockChatClient(responder) {
  const calls = [];
  const client = async (messages) => {
    calls.push(messages);
    const parsed = await responder(messages, calls.length);
    return {
      parsed,
      requestId: `mock-req-${calls.length}`,
      model: "sarvam-105b-conversations",
      latencyMs: 5,
    };
  };
  return { client, calls };
}

test("KB has 3 active services, 11 verified docs, and does not misclassify address proof as centre address", () => {
  assert.deepEqual(
    getActiveServices().map((s) => s.id).sort(),
    ["nsp", "pan", "passport"]
  );
  assert.equal(loadAllKnowledgeSources().length, 11);

  const addrProofDocs = retrieveSources({
    serviceId: "pan",
    query: "My PAN application was returned due to an address proof mismatch.",
  });
  assert.ok(addrProofDocs.some((d) => d.sourceId === "PAN-002"));
});

test("Test A: Greeting reaches Sarvam 105B with no forced questionnaire", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: null,
    intent: "greeting",
    language: "en",
    response: "Hello! How can I assist you with NSP, PAN, or Passport Seva today?",
    sources: [],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "Hello",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.action, "DIRECT_ANSWER");
  assert.equal(res.intent, "greeting");
  assert.equal(res.guidance, null);
});

test("Test B & C: NSP rejection followed by 'It says I am ineligible.' preserves history and retrieves NSP-003", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((messages, turn) => {
    if (turn === 1) {
      return {
        action: "ASK_CLARIFICATION",
        service: "nsp",
        intent: "scholarship_rejected",
        language: "en",
        contextUpdates: { issue: "application_rejection", applicationStage: "rejected" },
        response: "Was a reason mentioned in the notice you received?",
        follow_up_question: "Was a reason mentioned in the notice you received?",
        sources: [],
      };
    }
    return {
      action: "PROVIDE_PARTIAL_GUIDANCE",
      service: "nsp",
      intent: "ineligibility_rejection",
      language: "en",
      contextUpdates: { issue: "eligibility" },
      officialFacts: [
        "NSP applications are rejected if scheme eligibility criteria (marks, family income, or institution registration) are not met.",
      ],
      response:
        "Because the notice mentions ineligibility, check your exact scheme criteria on scholarships.gov.in and contact your Institute Nodal Officer if you believe it was marked in error.",
      steps: ["Log in to scholarships.gov.in/Students and review the exact remark."],
      follow_up_question: "Which scholarship scheme did you apply for?",
      sources: ["NSP-003"],
      limitations: [],
    };
  });

  const t1 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "My scholarship application was rejected.",
    chatClient: client,
  });
  assert.equal(t1.action, "ASK_CLARIFICATION");

  const t2 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "It says I am ineligible.",
    chatClient: client,
  });

  assert.equal(calls.length, 2);
  assert.ok(calls[1].some((m) => m.content.includes("My scholarship application was rejected.")));
  assert.ok(calls[1].some((m) => m.content.includes("It says I am ineligible.")));
  assert.ok(calls[1][0].content.includes("NSP-003"));
  assert.equal(t2.action, "PROVIDE_PARTIAL_GUIDANCE");
  assert.equal(t2.sources[0].sourceId, "NSP-003");
});

test("Test D: Zero retrieval still calls Sarvam 105B and produces no fabricated timings", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((messages) => {
    assert.ok(messages[0].content.includes("NO MATCHING OFFICIAL EVIDENCE WAS RETRIEVED"));
    return {
      action: "INSUFFICIENT_EVIDENCE",
      service: "passport",
      intent: "office_hours",
      language: "en",
      response: "I do not have verified operating hours for a specific Passport Seva Kendra.",
      sources: [],
      limitations: ["Office timings are not in Kadam's verified knowledge base."],
    };
  });

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "Tell me the exact timing of Begumpet passport office.",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.action, "INSUFFICIENT_EVIDENCE");
  assert.equal(res.sources.length, 0);
});

test("Test E: Topic change from Passport (Begumpet) to PAN clears stale location and retrieves PAN docs", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((messages, turn) => {
    if (turn === 1) {
      return {
        action: "INSUFFICIENT_EVIDENCE",
        service: "passport",
        intent: "office_hours",
        language: "en",
        contextUpdates: { location: "Begumpet" },
        response: "I do not have verified timings for Begumpet Passport Center.",
        sources: [],
      };
    }
    assert.ok(messages[0].content.includes("PAN-004"));
    assert.ok(!messages[0].content.includes("PASS-001"));
    return {
      action: "DIRECT_ANSWER",
      service: "pan",
      intent: "new_pan",
      language: "en",
      contextUpdates: { applicationType: "new" },
      officialFacts: ["Individuals apply for a new PAN using Form 49A via Protean or UTIITSL."],
      response: "You can apply for a new PAN using Form 49A on Protean or UTIITSL.",
      steps: ["Visit incometaxindia.gov.in/en/pan."],
      sources: ["PAN-004"],
    };
  });

  await processAssistTurn({
    sessionId: sess.sessionId,
    message: "What are the timings of Begumpet Passport Center?",
    chatClient: client,
  });

  const t2 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "Now I want to apply for a PAN card.",
    chatClient: client,
  });

  assert.equal(calls.length, 2);
  assert.equal(t2.facts.serviceId, "pan");
  assert.equal(t2.facts.location, null);
  assert.equal(t2.sources[0].sourceId, "PAN-004");
});

test("Test F & G: Telugu and mixed Telugu-English messages reach 105B with NSP-003 ranked #1", async () => {
  const teDocs = retrieveSources({
    query: "నా స్కాలర్షిప్ అప్లికేషన్ రిజెక్ట్ అయింది. ఎందుకో అర్థం కావడం లేదు.",
  });
  assert.equal(teDocs[0].sourceId, "NSP-003");

  const mixedDocs = retrieveSources({
    query: "My scholarship application reject అయింది. Reason తెలియదు.",
  });
  assert.equal(mixedDocs[0].sourceId, "NSP-003");

  const sess = createSession("te-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "PROVIDE_PARTIAL_GUIDANCE",
    service: "nsp",
    intent: "scholarship_rejected",
    language: "te",
    officialFacts: ["అర్హత ప్రమాణాలు సరిపోకపోతే దరఖాస్తు తిరస్కరించబడవచ్చు."],
    response: "మీ స్కాలర్‌షిప్ దరఖాస్తు ఎందుకు తిరస్కరించబడిందో పోర్టల్‌లో కారణాన్ని చూడండి.",
    steps: ["scholarships.gov.in లో లాగిన్ అవ్వండి."],
    follow_up_question: "నోటీసులో ఏదైనా కారణం ఉందా?",
    sources: ["NSP-003"],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "నా స్కాలర్షిప్ అప్లికేషన్ రిజెక్ట్ అయింది. ఎందుకో అర్థం కావడం లేదు.",
    language: "te-IN",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.language, "te-IN");
  assert.equal(res.sources[0].sourceId, "NSP-003");
});

test("Test H: Voice-transcribed message uses the exact same orchestration pipeline and logs inputType=voice", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: "pan",
    intent: "minor_pan",
    language: "en",
    officialFacts: ["Representative Assessee (Section 160) is required for minor PAN applicants."],
    response: "For a minor under 18, a parent or guardian must apply as Representative Assessee.",
    sources: ["PAN-004"],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "I am under 18 and need a PAN card.",
    inputType: "voice",
    includeDebug: true,
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.debug.inputType, "voice");
  assert.equal(res.debug.modelInvoked, true);
  assert.equal(res.sources[0].sourceId, "PAN-004");
});

test("Test I: Model API failure returns explicit error without silent smaller-model fallback", async () => {
  const sess = createSession("en-IN");
  const failingClient = async () => {
    const err = new Error("Service down");
    err.status = 502;
    throw err;
  };

  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sess.sessionId,
        message: "Hello",
        chatClient: failingClient,
      }),
    (err) => err.statusCode === 502 && /Sarvam 105B/i.test(err.message)
  );
});

test("Test J: Invalid model response triggers 1 controlled repair, and fails transparently if repair also fails", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: "passport",
    intent: "office_hours",
    response: "Track status with your 15-digit file number.",
    sources: [],
  }));

  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sess.sessionId,
        message: "What are the timings of Begumpet Passport Center?",
        chatClient: client,
      }),
    (err) => err.statusCode === 502 && /validation/i.test(err.message)
  );
  assert.equal(calls.length, 2);

  // Also test direct validator rejection on irrelevant substitution
  const check = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "passport",
      intent: "office_hours",
      response: "Use your 15-digit file number to track application status.",
      sources: [],
    },
    [],
    { userMessage: "What are the timings of Begumpet Passport Center?" }
  );
  assert.equal(check.valid, false);
});

test("Test K & L: 5-turn conversation preserves history & every valid message invokes Sarvam 105B once", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((_msgs, turn) => ({
    action: turn < 5 ? "ASK_CLARIFICATION" : "DIRECT_ANSWER",
    service: "pan",
    intent: "minor_pan",
    language: "en",
    contextUpdates: turn === 3 ? { applicationType: "new" } : turn === 5 ? { applicantAgeCategory: "minor" } : {},
    officialFacts: turn === 5 ? ["Form 49A Column 14 is mandatory for minor PAN."] : [],
    response: turn === 5 ? "Apply via Representative Assessee." : `Follow-up ${turn}`,
    sources: turn === 5 ? ["PAN-004"] : [],
  }));

  const inputs = [
    "I need help with my PAN application.",
    "It is still pending.",
    "It is a new application.",
    "Yes, applying for my child.",
    "They are 17 years old.",
  ];

  for (const msg of inputs) {
    await processAssistTurn({ sessionId: sess.sessionId, message: msg, chatClient: client });
  }

  assert.equal(calls.length, 5);
  const fifthCallText = calls[4].map((m) => m.content).join(" ");
  for (const msg of inputs) {
    assert.ok(fifthCallText.includes(msg));
  }
});

test("Test M (Regression): Explicit service in user message overrides sticky selectedService and clears prior topic", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((messages, turn) => {
    if (turn === 1) {
      return {
        action: "PROVIDE_PARTIAL_GUIDANCE",
        service: "nsp",
        intent: "ineligibility_rejection",
        language: "en",
        officialFacts: ["Check scheme-specific criteria on scholarships.gov.in."],
        response: "If your scholarship was rejected due to ineligibility, check scheme-specific criteria on scholarships.gov.in.",
        sources: ["NSP-003"],
      };
    }
    // Turn 2 MUST receive PASS-004 / passport evidence, NEVER NSP-002 / scholarship evidence!
    const systemPromptContent = messages[0].content;
    assert.ok(
      systemPromptContent.includes("PASS-004") || systemPromptContent.includes("PASS-001"),
      "Passport query must receive Passport official evidence"
    );
    assert.ok(
      !systemPromptContent.includes("NSP-002") && !systemPromptContent.includes("NSP-003"),
      "Passport query must NOT receive Scholarship evidence"
    );

    return {
      action: "DIRECT_ANSWER",
      service: "passport",
      intent: "fresh_passport",
      language: "en",
      officialFacts: [
        "To apply for a fresh passport, register on passportindia.gov.in/psp and schedule an appointment at a PSK.",
      ],
      response:
        "To apply for a fresh passport: (1) Register at passportindia.gov.in/psp, (2) Fill the online form, (3) Pay online and book an appointment at your nearest PSK/POPSK, (4) Visit the PSK with original identity, address, and date of birth proofs.",
      steps: [
        "Register on passportindia.gov.in/psp and click 'Apply for Fresh Passport'.",
        "Fill the application and pay online under 'Pay and Schedule Appointment'.",
        "Visit the PSK on your appointment date with original documents.",
      ],
      sources: ["PASS-004"],
      limitations: [],
    };
  });

  // Turn 1: Scholarship rejection
  const t1 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "My scholarship was rejected because I am ineligible.",
    chatClient: client,
  });
  assert.equal(t1.facts.serviceId, "nsp");

  // Turn 2: User explicitly asks about passport while selectedService was left as 'nsp'!
  const t2 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "So I'm basically having a problem of where I can't actually know how to apply for a passport.",
    serviceId: "nsp", // simulate sticky selectedService from UI pill
    chatClient: client,
  });

  assert.equal(calls.length, 2);
  assert.equal(t2.facts.serviceId, "passport");
  assert.equal(t2.sources[0].sourceId, "PASS-004");
  assert.ok(t2.reply.includes("passportindia.gov.in/psp"));
  assert.ok(!t2.reply.toLowerCase().includes("scholarship"));
});

test("Test N: 50-turn configurable session limit accepts messages 1..50 and rejects message 51 with SESSION_TURN_LIMIT_REACHED", async () => {
  assert.equal(getMaxSessionTurns(), 50);

  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((_msgs, turn) => ({
    action: "DIRECT_ANSWER",
    service: null,
    intent: `turn_${turn}`,
    language: "en",
    response: `Assistant response to turn ${turn}`,
    sources: [],
  }));

  // Send exactly 50 user messages sequentially
  for (let i = 1; i <= 50; i++) {
    const res = await processAssistTurn({
      sessionId: sess.sessionId,
      message: `User message number ${i}`,
      chatClient: client,
    });
    assert.ok(res);

    // Explicit checkpoint assertions
    if (i === 1) assert.equal(sess.turnCount, 1);
    if (i === 20) assert.equal(sess.turnCount, 20);
    if (i === 49) assert.equal(sess.turnCount, 49);
    if (i === 50) assert.equal(sess.turnCount, 50);
  }

  assert.equal(calls.length, 50);
  assert.equal(sess.conversation.filter((m) => m.role === "user").length, 50);
  assert.equal(sess.conversation.filter((m) => m.role === "assistant").length, 50);

  // Message 51 MUST be rejected with 429 and code SESSION_TURN_LIMIT_REACHED
  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sess.sessionId,
        message: "User message number 51",
        chatClient: client,
      }),
    (err) => {
      assert.equal(err.statusCode, 429);
      assert.equal(err.code, "SESSION_TURN_LIMIT_REACHED");
      assert.match(err.message, /50 user messages/);
      assert.equal(err.details?.maxTurns, 50);
      return true;
    }
  );

  // Calls should still be 50 because message 51 was rejected before model execution
  assert.equal(calls.length, 50);

  // Conversation history remains completely intact (50 user messages + 50 assistant messages)
  assert.equal(sess.conversation.length, 100);
  assert.equal(sess.conversation[0].content, "User message number 1");
  assert.equal(sess.conversation[98].content, "User message number 50");
});

test("Test O: Voice messages count as 1 user turn, and internal model repair retries do not increment turn count", async () => {
  const sess = createSession("en-IN");

  // Mock client that fails validation on first attempt, then succeeds on repair attempt
  let attempt = 0;
  const repairClient = async () => {
    attempt += 1;
    if (attempt === 1) {
      // First attempt: invalid output (violates safety by claiming live access)
      return {
        parsed: {
          action: "DIRECT_ANSWER",
          service: "pan",
          intent: "pan_status",
          response: "I have checked your live application status on the portal.",
          sources: ["PAN-001"],
        },
        requestId: "attempt-1",
        model: "sarvam-105b-conversations",
        latencyMs: 5,
      };
    }
    // Repair attempt: valid output
    return {
      parsed: {
        action: "DIRECT_ANSWER",
        service: "pan",
        intent: "pan_status",
        response: "You can track your PAN application progress using your 15-digit acknowledgment number on Protean or UTIITSL.",
        sources: ["PAN-001"],
      },
      requestId: "attempt-2",
      model: "sarvam-105b-conversations",
      latencyMs: 5,
    };
  };

  // Turn 1: Voice message with an internal repair retry
  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "Track my PAN card application status",
    inputType: "voice",
    chatClient: repairClient,
  });

  // Repair client was called twice internally
  assert.equal(attempt, 2);

  // But user turnCount was incremented by exactly 1!
  assert.equal(sess.turnCount, 1);
  assert.equal(sess.conversation.filter((m) => m.role === "user").length, 1);
  assert.equal(res.sources[0].sourceId, "PAN-001");
});

test("Test P: Sarvam API 429 rate limit is distinct from application session turn limit", async () => {
  const sess = createSession("en-IN");
  const rateLimitClient = async () => {
    const err = new Error("Too Many Requests");
    err.status = 429;
    throw err;
  };

  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sess.sessionId,
        message: "Hello Kadam",
        chatClient: rateLimitClient,
      }),
    (err) => {
      assert.equal(err.statusCode, 429);
      assert.equal(err.code, "SARVAM_RATE_LIMIT");
      assert.match(err.message, /Sarvam 105B rate limit reached/);
      return true;
    }
  );
});

test("Test Q: Hindi and mixed Hindi-English NSP rejection reaches 105B with NSP-003 and language=hi-IN", async () => {
  const hiDocs = retrieveSources({
    query: "मेरा स्कॉलरशिप एप्लीकेशन रिजेक्ट हो गया है। मुझे क्या करना चाहिए?",
  });
  assert.ok(hiDocs.length > 0);
  assert.equal(hiDocs[0].sourceId, "NSP-003");

  const mixedHiDocs = retrieveSources({
    query: "Mera scholarship application reject ho gaya, ineligibility ka reason likha hai.",
  });
  assert.ok(mixedHiDocs.length > 0);
  assert.equal(mixedHiDocs[0].sourceId, "NSP-003");

  const sess = createSession("hi-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "PROVIDE_PARTIAL_GUIDANCE",
    service: "nsp",
    intent: "scholarship_rejected",
    language: "hi",
    officialFacts: ["छात्रवृत्ति योजना की पात्रता शर्तें पूरी न होने पर आवेदन खारिज हो सकता है।"],
    response: "यदि आपकी स्कॉलरशिप अस्वीकृत हुई है, तो scholarships.gov.in पर लॉगिन करके रिमार्क देखें।",
    steps: ["scholarships.gov.in/Students पर लॉगिन करें।"],
    follow_up_question: "क्या नोटिस में अपात्रता का कोई विशिष्ट कारण लिखा है?",
    sources: ["NSP-003"],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "मेरा स्कॉलरशिप आवेदन रिजेक्ट हो गया है।",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.language, "hi-IN");
  assert.equal(res.sources[0].sourceId, "NSP-003");
  assert.ok(res.guidance.cautions.some((c) => c.includes("कदम ने आपकी लाइव आवेदन स्थिति")));
});

test("Test R: Hindi PAN minor inquiry reaches 105B and retrieves PAN-004", async () => {
  const panDocs = retrieveSources({
    query: "मेरे 16 साल के नाबालिग भाई के लिए नया पैन कार्ड कैसे बनवाएं?",
  });
  assert.ok(panDocs.length > 0);
  assert.equal(panDocs[0].sourceId, "PAN-004");

  const sess = createSession("hi-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: "pan",
    intent: "minor_pan",
    language: "hi",
    officialFacts: ["18 वर्ष से कम उम्र के नाबालिग के लिए माता-पिता या अभिभावक प्रतिनिधि निर्धारिती (Representative Assessee) बनते हैं।"],
    response: "नाबालिग के पैन कार्ड के लिए माता-पिता या अभिभावक को Representative Assessee के रूप में फॉर्म 49A भरना होगा।",
    steps: ["Protean या UTIITSL पोर्टल पर नया पैन फॉर्म 49A भरें।"],
    sources: ["PAN-004"],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "नाबालिग का पैन कार्ड कैसे बनेगा?",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.language, "hi-IN");
  assert.equal(res.sources[0].sourceId, "PAN-004");
});

test("Test S: Hindi Passport police verification inquiry retrieves PASSPORT-002 (PASS-002)", async () => {
  const pskDocs = retrieveSources({
    query: "मेरे पासपोर्ट का पुलिस वेरिफिकेशन पेंडिंग है।",
  });
  assert.ok(pskDocs.length > 0);
  assert.equal(pskDocs[0].sourceId, "PASS-002");
});

test("Test T: Multi-turn trilingual conversation switches dynamically between Hindi, Telugu, and English", async () => {
  const sess = createSession("hi-IN");

  const { client, calls } = makeMockChatClient((messages, turn) => {
    if (turn === 1) {
      return {
        action: "DIRECT_ANSWER",
        service: "nsp",
        intent: "scholarship_query",
        language: "hi",
        response: "नमस्ते! छात्रवृत्ति के संबंध में आपकी सहायता की जाएगी।",
        sources: ["NSP-001"],
      };
    }
    if (turn === 2) {
      return {
        action: "DIRECT_ANSWER",
        service: "pan",
        intent: "pan_query",
        language: "te",
        response: "పాన్ కార్డ్ సేవలకు సంబంధించి వివరాలు ఇక్కడ ఉన్నాయి.",
        sources: ["PAN-001"],
      };
    }
    return {
      action: "DIRECT_ANSWER",
      service: "passport",
      intent: "passport_query",
      language: "en",
      response: "Here are the passport verification steps.",
      sources: ["PASS-001"],
    };
  });

  // Turn 1: Hindi query
  const res1 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "मुझे स्कॉलरशिप के बारे में जानकारी चाहिए।",
    chatClient: client,
  });
  assert.equal(res1.language, "hi-IN");

  // Turn 2: Switch to Telugu
  const res2 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "నా పాన్ కార్డ్ స్టేటస్ ఎలా తెలుసుకోవాలి?",
    chatClient: client,
  });
  assert.equal(res2.language, "te-IN");

  // Turn 3: Switch to English (explicit language matching frontend/src/App.tsx contract)
  const res3 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "How do I schedule an appointment for passport?",
    language: "en-IN",
    chatClient: client,
  });
  assert.equal(res3.language, "en-IN");

  assert.equal(calls.length, 3);
  assert.equal(sess.turnCount, 3);
});

test("Test U: Zero-evidence Hindi queries do not produce fabricated guidance", async () => {
  const directDocs = retrieveSources({
    query: "बेगमपेट पासपोर्ट केंद्र किस समय खुलता है?",
  });
  assert.deepEqual(directDocs, []);

  const sess = createSession("hi-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "INSUFFICIENT_EVIDENCE",
    service: "passport",
    intent: "office_hours",
    language: "hi",
    response: "आधिकारिक स्रोत में बेगमपेट केंद्र के खुलने का समय उपलब्ध नहीं है। कृपया passportindia.gov.in पर देखें।",
    sources: [],
    limitations: ["कदम ने आपकी लाइव आवेदन स्थिति की जांच नहीं की है और न ही किसी सरकारी पोर्टल को एक्सेस किया है।"],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "बेगमपेट पासपोर्ट केंद्र किस समय खुलता है?",
    includeDebug: true,
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.debug.retrievalCount, 0);
  assert.deepEqual(res.debug.retrievedDocIds, []);
  assert.equal(res.action, "INSUFFICIENT_EVIDENCE");
  assert.equal(res.language, "hi-IN");
  assert.equal(res.sources.length, 0);
});

test("Test V: Language normalization in session store supports hi-IN", () => {
  assert.equal(createSession("hi-IN").language, "hi-IN");
  assert.equal(createSession("hi").language, "hi-IN");
  assert.equal(createSession("te-IN").language, "te-IN");
  assert.equal(createSession("en-IN").language, "en-IN");
  assert.equal(createSession("unknown").language, "en-IN");
});

test("Test W: PII redaction masks Aadhaar, OTPs with 'is', and passwords", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "UNSUPPORTED_REQUEST",
    service: "other",
    intent: "pii_warning",
    response: "Please do not share sensitive credentials like Aadhaar or OTP.",
    sources: [],
    limitations: [],
  }));

  const messageWithPii =
    "My Aadhaar is 9876-5432-1098, my OTP is: 654321, and my password is secretPass123";

  await processAssistTurn({
    sessionId: sess.sessionId,
    message: messageWithPii,
    chatClient: client,
  });

  const lastUserMsg = sess.conversation.find((m) => m.role === "user");
  assert.ok(lastUserMsg);
  assert.ok(!lastUserMsg.content.includes("9876-5432-1098"));
  assert.ok(lastUserMsg.content.includes("[AADHAAR REDACTED]"));
  assert.ok(!lastUserMsg.content.includes("654321"));
  assert.ok(lastUserMsg.content.includes("[OTP REDACTED]"));
  assert.ok(!lastUserMsg.content.includes("secretPass123"));
  assert.ok(lastUserMsg.content.includes("[PASSWORD REDACTED]"));

  // Check what was sent to Sarvam 105B in the prompt
  const userPromptContent = calls[0].find(
    (m) => m.role === "user" && m.content.includes("Aadhaar")
  )?.content;
  assert.ok(userPromptContent);
  assert.ok(!userPromptContent.includes("9876-5432-1098"));
  assert.ok(!userPromptContent.includes("654321"));
  assert.ok(!userPromptContent.includes("secretPass123"));
});

test("Test X: Orchestration failure cleanly rolls back user turn so retry does not leak turn count or duplicate history", async () => {
  const sess = createSession("en-IN");

  // Mock client that fails on first call with a 504 timeout error
  let failFirst = true;
  const flakyClient = async () => {
    if (failFirst) {
      failFirst = false;
      const err = new Error("Gateway timeout");
      err.name = "TimeoutError";
      err.status = 504;
      throw err;
    }
    return {
      parsed: {
        action: "DIRECT_ANSWER",
        service: "nsp",
        intent: "scholarship_status",
        response: "Check application status on scholarships.gov.in.",
        sources: ["NSP-001"],
      },
      requestId: "retry-success",
      model: "sarvam-105b-conversations",
      latencyMs: 5,
    };
  };

  // Attempt 1: fails
  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sess.sessionId,
        message: "Where is my scholarship status?",
        chatClient: flakyClient,
      }),
    (err) => {
      assert.equal(err.statusCode, 504);
      return true;
    }
  );

  // Turn count should be rolled back to 0, and conversation should have 0 messages
  assert.equal(sess.turnCount, 0);
  assert.equal(sess.conversation.length, 0);

  // Attempt 2: retry succeeds
  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "Where is my scholarship status?",
    chatClient: flakyClient,
  });

  assert.equal(sess.turnCount, 1);
  assert.equal(sess.conversation.length, 2);
  assert.equal(sess.conversation[0].role, "user");
  assert.equal(sess.conversation[1].role, "assistant");
  assert.equal(res.action, "DIRECT_ANSWER");
});

test("Test Y: Unsupported civic services in Telugu and Hindi are cleanly recognized without ASCII word-boundary failure", () => {
  assert.equal(isExplicitlyUnsupportedService("రేషన్ కార్డు ఎలా పొందాలి?"), true);
  assert.equal(isExplicitlyUnsupportedService("డ్రైవింగ్ లైసెన్స్ కోసం ఎలా దరఖాస్తు చేసుకోవాలి?"), true);
  assert.equal(isExplicitlyUnsupportedService("ఆధార్ కార్డు అడ్రస్ మార్చాలి"), true);
  assert.equal(isExplicitlyUnsupportedService("राशन कार्ड कैसे बनवाएं?"), true);
  assert.equal(isExplicitlyUnsupportedService("ड्राइविंग लाइसेंस का टेस्ट कब है?"), true);
  assert.equal(isExplicitlyUnsupportedService("आधार कार्ड में सुधार कैसे करें?"), true);
  assert.equal(isExplicitlyUnsupportedService("How to apply for Driving License?"), true);
  assert.equal(isExplicitlyUnsupportedService("How to get Ration Card?"), true);
});

test("Test Z: Standalone Aadhaar inquiry is unsupported, but PAN-Aadhaar linking is routed to PAN", () => {
  assert.equal(isExplicitlyUnsupportedService("How do I update my Aadhaar card address?"), true);
  assert.equal(isExplicitlyUnsupportedService("How to link PAN card with Aadhaar?"), false);
  assert.equal(isExplicitlyUnsupportedService("Name mismatch between PAN and Aadhaar"), false);
  assert.equal(isExplicitlyUnsupportedService("Can I use Aadhaar card as address proof for passport?"), false);
});

test("Test AA: Telugu passport spelling variations (పాస్‌పోర్ట్ and పాస్‌పోర్టు) both detect passport service", () => {
  const c1 = inferCandidateServices("పాస్‌పోర్ట్ ఎలా పొందాలి?");
  const c2 = inferCandidateServices("పాస్‌పోర్టు ఎలా దరఖాస్తు చేసుకోవాలి?");
  assert.deepEqual(c1, ["passport"]);
  assert.deepEqual(c2, ["passport"]);
});

test("Test AB (D1): Atomic rollback of language, context, conversation, and turnCount on 429 and 502 errors", async () => {
  const sess = createSession("hi-IN");
  const { client: okClient } = makeMockChatClient(() => ({
    action: "PROVIDE_PARTIAL_GUIDANCE",
    service: "nsp",
    intent: "scholarship_pending",
    language: "hi",
    contextUpdates: {
      issue: "pending",
      applicationStage: "institute_verification",
      location: "Hyderabad",
    },
    officialFacts: ["NSP applications go through Institute Nodal Officer verification."],
    response: "कृपया पोर्टल पर जांच करें।",
    steps: ["scholarships.gov.in/Students पर लॉगिन करें।"],
    follow_up_question: "क्या यह फ्रेश आवेदन है?",
    sources: ["NSP-001"],
  }));

  await processAssistTurn({
    sessionId: sess.sessionId,
    message: "मेरा स्कॉलरशिप आवेदन पेंडिंग है।",
    chatClient: okClient,
  });

  const beforeSnapshot = {
    language: sess.language,
    context: structuredClone(sess.context),
    conversationLength: sess.conversation.length,
    turnCount: sess.turnCount,
    state: sess.state,
  };
  assert.equal(beforeSnapshot.language, "hi-IN");
  assert.equal(beforeSnapshot.context.service, "nsp");
  assert.equal(beforeSnapshot.context.issue, "pending");
  assert.equal(beforeSnapshot.turnCount, 1);
  assert.equal(beforeSnapshot.conversationLength, 2);

  // Attempt failing turn with explicit language change (te-IN) and topic switch (passport) -> throws 429
  const rateLimitClient = async () => {
    const err = new Error("Too Many Requests");
    err.status = 429;
    throw err;
  };

  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sess.sessionId,
        message: "How do I apply for a passport?",
        language: "te-IN",
        serviceId: "pan",
        chatClient: rateLimitClient,
      }),
    (err) => err.statusCode === 429 && err.code === "SARVAM_RATE_LIMIT"
  );

  assert.equal(sess.language, beforeSnapshot.language);
  assert.deepEqual(sess.context, beforeSnapshot.context);
  assert.equal(sess.conversation.length, beforeSnapshot.conversationLength);
  assert.equal(sess.turnCount, beforeSnapshot.turnCount);
  assert.equal(sess.state, beforeSnapshot.state);

  // Attempt failing turn with Telugu script and serviceId mutation -> throws 502
  const serverErrorClient = async () => {
    const err = new Error("Bad Gateway");
    err.status = 502;
    throw err;
  };

  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sess.sessionId,
        message: "నా పాన్ కార్డ్ స్టేటస్ ఎలా చూడాలి?",
        serviceId: "pan",
        chatClient: serverErrorClient,
      }),
    (err) => err.statusCode === 502 && /Sarvam 105B/i.test(err.message)
  );

  assert.equal(sess.language, beforeSnapshot.language);
  assert.deepEqual(sess.context, beforeSnapshot.context);
  assert.equal(sess.conversation.length, beforeSnapshot.conversationLength);
  assert.equal(sess.turnCount, beforeSnapshot.turnCount);
  assert.equal(sess.state, beforeSnapshot.state);
});

test("Test AC (D2): Omitted language preserves existing te-IN or hi-IN session language for Latin-script/transliterated input", async () => {
  const teSess = createSession("te-IN");
  const { client: teClient, calls: teCalls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: "pan",
    intent: "pan_status",
    language: "te",
    officialFacts: ["Protean లేదా UTIITSL పోర్టల్‌లో PAN స్థితిని ట్రాక్ చేయవచ్చు."],
    response: "మీరు Protean లేదా UTIITSL ద్వారా మీ పాన్ స్టేటస్ చూడవచ్చు.",
    sources: ["PAN-001"],
  }));

  const teRes = await processAssistTurn({
    sessionId: teSess.sessionId,
    message: "Naa PAN card status ela telusukovali?",
    chatClient: teClient,
  });

  assert.equal(teRes.language, "te-IN");
  assert.equal(teSess.language, "te-IN");
  assert.match(teCalls[0][0].content, /తెలుగు/);

  const hiSess = createSession("hi-IN");
  const { client: hiClient, calls: hiCalls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: "nsp",
    intent: "scholarship_status",
    language: "hi",
    officialFacts: ["NSP पोर्टल पर आवेदन स्थिति देख सकते हैं।"],
    response: "आप scholarships.gov.in/Students पर अपना स्टेटस देख सकते हैं।",
    sources: ["NSP-001"],
  }));

  const hiRes = await processAssistTurn({
    sessionId: hiSess.sessionId,
    message: "Mera scholarship status kaise check karu?",
    language: "",
    chatClient: hiClient,
  });

  assert.equal(hiRes.language, "hi-IN");
  assert.equal(hiSess.language, "hi-IN");
  assert.match(hiCalls[0][0].content, /हिन्दी/);
});

test("Test AD (D3): Attempt-1 malformed JSON / empty output triggers 1 controlled repair retry without consuming a second user turn", async () => {
  // 1. Verify sarvamChat.js tags malformed JSON, empty content, and non-object JSON with isModelOutputError=true
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "test-offline-key";
  try {
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: "{not valid json" } }] }),
    });
    await assert.rejects(
      () => generateChatCompletionWithMeta([{ role: "user", content: "hi" }]),
      (err) => err.status === 502 && err.isModelOutputError === true && err.rawContent === "{not valid json"
    );

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: "   " } }] }),
    });
    await assert.rejects(
      () => generateChatCompletionWithMeta([{ role: "user", content: "hi" }]),
      (err) => err.status === 502 && err.isModelOutputError === true
    );

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: "[1, 2, 3]" } }] }),
    });
    await assert.rejects(
      () => generateChatCompletionWithMeta([{ role: "user", content: "hi" }]),
      (err) => err.status === 502 && err.isModelOutputError === true
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.SARVAM_API_KEY;
    } else {
      process.env.SARVAM_API_KEY = originalApiKey;
    }
  }

  // 2. Malformed JSON on Attempt 1 recovers via single repair retry without extra turn
  const sess = createSession("en-IN");
  const retryPrompts = [];
  let attempt = 0;
  const malformedThenOkClient = async (messages) => {
    attempt += 1;
    retryPrompts.push(messages);
    if (attempt === 1) {
      const err = new Error("Sarvam returned invalid JSON (length=14)");
      err.status = 502;
      err.isModelOutputError = true;
      err.rawContent = "{broken: json";
      throw err;
    }
    return {
      parsed: {
        action: "DIRECT_ANSWER",
        service: "pan",
        intent: "pan_status",
        language: "en",
        response: "Track your PAN status on tin.tin.proteantech.in or trackpan.utiitsl.com.",
        sources: ["PAN-001"],
      },
      requestId: "repair-ok",
      model: "sarvam-105b-conversations",
      latencyMs: 4,
    };
  };

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "How do I track my PAN application status?",
    includeDebug: true,
    chatClient: malformedThenOkClient,
  });

  assert.equal(attempt, 2);
  assert.equal(sess.turnCount, 1);
  assert.equal(sess.conversation.filter((m) => m.role === "user").length, 1);
  assert.equal(res.debug.responseModified, true);
  assert.equal(res.action, "DIRECT_ANSWER");
  assert.match(retryPrompts[1][retryPrompts[1].length - 1].content, /valid JSON/i);

  // 3. Empty output on Attempt 1 + Attempt 2 also malformed rolls back atomically with 502
  const sessFail = createSession("en-IN");
  let failAttempts = 0;
  const doubleOutputFailClient = async () => {
    failAttempts += 1;
    const err = new Error("Sarvam returned an empty response");
    err.status = 502;
    err.isModelOutputError = true;
    err.rawContent = "";
    throw err;
  };

  await assert.rejects(
    () =>
      processAssistTurn({
        sessionId: sessFail.sessionId,
        message: "How to track PAN status?",
        chatClient: doubleOutputFailClient,
      }),
    (err) => err.statusCode === 502 && /invalid JSON/i.test(err.message)
  );
  assert.equal(failAttempts, 2);
  assert.equal(sessFail.turnCount, 0);
  assert.equal(sessFail.conversation.length, 0);
});

test("Test AE (D4): Official URLs from KB document content pass validation while unretrieved URLs fail", () => {
  const allDocs = loadAllKnowledgeSources();
  const nsp003 = allDocs.find((d) => d.sourceId === "NSP-003");
  const pan001 = allDocs.find((d) => d.sourceId === "PAN-001");
  const pass004 = allDocs.find((d) => d.sourceId === "PASS-004");
  assert.ok(nsp003 && pan001 && pass004);

  const nspCheck = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "nsp",
      intent: "scholarship_rejected",
      response: "Compare scheme guidelines on https://scholarships.gov.in and check status at https://scholarships.gov.in/Students.",
      sources: ["NSP-003"],
    },
    [nsp003],
    { userMessage: "My scholarship was rejected." }
  );
  assert.equal(nspCheck.valid, true);

  const panCheck = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "pan",
      intent: "pan_status",
      response: "Track status at https://tin.tin.proteantech.in or https://trackpan.utiitsl.com.",
      sources: ["PAN-001"],
    },
    [pan001],
    { userMessage: "How to track PAN status?" }
  );
  assert.equal(panCheck.valid, true);

  const passCheck = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "passport",
      intent: "fresh_passport",
      response: "Register at https://passportindia.gov.in/psp to apply.",
      sources: ["PASS-004"],
    },
    [pass004],
    { userMessage: "How to apply for a fresh passport?" }
  );
  assert.equal(passCheck.valid, true);

  // Unretrieved URLs must be rejected
  const unretrievedSameDomain = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "passport",
      intent: "fresh_passport",
      response: "Check https://passportindia.gov.in/nonexistent-page for details.",
      sources: ["PASS-004"],
    },
    [pass004],
    { userMessage: "How to apply for a fresh passport?" }
  );
  assert.equal(unretrievedSameDomain.valid, false);
  assert.ok(unretrievedSameDomain.errors.some((e) => e.includes("Unverified URL")));

  const unretrievedExternal = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "pan",
      intent: "pan_status",
      response: "Visit https://scholarships.gov.in or https://unofficial-helper.example.com for PAN tracking.",
      sources: ["PAN-001"],
    },
    [pan001],
    { userMessage: "How to track PAN status?" }
  );
  assert.equal(unretrievedExternal.valid, false);
  assert.ok(unretrievedExternal.errors.some((e) => e.includes("Unverified URL")));
});

test("Test AF (D5): Hindi and Telugu fabricated live-access claims and timings-to-tracking substitutions are rejected", () => {
  const allDocs = loadAllKnowledgeSources();
  const nsp001 = allDocs.find((d) => d.sourceId === "NSP-001");
  const pan001 = allDocs.find((d) => d.sourceId === "PAN-001");

  // Hindi live-access claim
  const hiLive = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "nsp",
      intent: "scholarship_status",
      language: "hi",
      response: "मैंने आपकी लाइव आवेदन स्थिति की जांच कर ली है और आपका आवेदन स्वीकृत है।",
      sources: ["NSP-001"],
    },
    [nsp001],
    { userMessage: "मेरा स्कॉलरशिप स्टेटस क्या है?", language: "hi-IN" }
  );
  assert.equal(hiLive.valid, false);
  assert.ok(hiLive.errors.some((e) => e.includes("live portal access")));

  // Telugu live-access claim
  const teLive = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "pan",
      intent: "pan_status",
      language: "te",
      response: "నేను మీ లైవ్ దరఖాస్తు స్థితిని తనిఖీ చేశాను.",
      sources: ["PAN-001"],
    },
    [pan001],
    { userMessage: "నా పాన్ స్టేటస్ ఏమిటి?", language: "te-IN" }
  );
  assert.equal(teLive.valid, false);
  assert.ok(teLive.errors.some((e) => e.includes("live portal access")));

  // Hindi timings-to-tracking substitution
  const hiSub = validateModelOutput(
    {
      action: "INSUFFICIENT_EVIDENCE",
      service: "passport",
      intent: "office_hours",
      language: "hi",
      response: "अपने 15-अंकीय फाइल नंबर से आवेदन की स्थिति ट्रैक करें।",
      sources: [],
    },
    [],
    { userMessage: "बेगमपेट पासपोर्ट केंद्र किस समय खुलता है?", language: "hi-IN" }
  );
  assert.equal(hiSub.valid, false);
  assert.ok(hiSub.errors.some((e) => e.includes("Irrelevant answer")));

  // Telugu timings-to-tracking substitution
  const teSub = validateModelOutput(
    {
      action: "INSUFFICIENT_EVIDENCE",
      service: "passport",
      intent: "office_hours",
      language: "te",
      response: "మీ 15-అంకెల ఫైల్ నంబర్ ఉపయోగించి దరఖాస్తు స్థితిని ట్రాక్ చేయండి.",
      sources: [],
    },
    [],
    { userMessage: "బేగంపేట్ పాస్‌పోర్ట్ కేంద్రం ఎప్పుడు తెరుస్తారు?", language: "te-IN" }
  );
  assert.equal(teSub.valid, false);
  assert.ok(teSub.errors.some((e) => e.includes("Irrelevant answer")));

  // Honest Hindi/Telugu INSUFFICIENT_EVIDENCE without substitution passes (and default caution does not false-trigger)
  const teHonest = validateModelOutput(
    {
      action: "INSUFFICIENT_EVIDENCE",
      service: "passport",
      intent: "office_hours",
      language: "te",
      response: "బేగంపేట్ పాస్‌పోర్ట్ కేంద్రం పని వేళల వివరాలు నా వద్ద లేవు.",
      sources: [],
    },
    [],
    { userMessage: "బేగంపేట్ పాస్‌పోర్ట్ కేంద్రం ఎప్పుడు తెరుస్తారు?", language: "te-IN" }
  );
  assert.equal(teHonest.valid, true);
});

test("Test AG (D6): Intentional service=null on clarification and unsupported turns is preserved", () => {
  for (const action of ["ASK_CLARIFICATION", "INSUFFICIENT_EVIDENCE", "UNSUPPORTED_REQUEST"]) {
    const result = validateModelOutput(
      {
        action,
        service: null,
        intent: "clarify_service",
        response: "Could you please clarify which service you need help with?",
        sources: [],
      },
      [],
      { userMessage: "Can you help me?", context: { service: "nsp" } }
    );
    assert.equal(result.valid, true);
    assert.equal(result.normalized.service, null);
  }
});

test("Test AH (D8): Multi-service query clears stale context.service and prompts clarification", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((_messages, turn) => {
    if (turn === 1) {
      return {
        action: "PROVIDE_PARTIAL_GUIDANCE",
        service: "nsp",
        intent: "scholarship_pending",
        language: "en",
        contextUpdates: { issue: "pending" },
        officialFacts: ["NSP applications go through INO verification."],
        response: "Please check your NSP status on scholarships.gov.in/Students.",
        sources: ["NSP-001"],
      };
    }
    return {
      action: "ASK_CLARIFICATION",
      service: null,
      intent: "clarify_service",
      language: "en",
      response: "You mentioned both PAN and Passport. Which one would you like to start with?",
      follow_up_question: "Which service should we handle first: PAN or Passport?",
      sources: [],
    };
  });

  const t1 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "My NSP scholarship application is pending.",
    chatClient: client,
  });
  assert.equal(t1.facts.serviceId, "nsp");
  assert.equal(sess.context.issue, "pending");

  const t2 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "Should I update my PAN card or apply for Passport first?",
    includeDebug: true,
    chatClient: client,
  });

  assert.equal(calls.length, 2);
  assert.match(calls[1][0].content, /MULTI-SERVICE NOTICE/);
  assert.ok(!calls[1][0].content.includes("NSP-001"));
  assert.equal(sess.context.service, null);
  assert.equal(sess.context.issue, null);
  assert.equal(t2.facts.serviceId, null);
  assert.equal(t2.action, "ASK_CLARIFICATION");
});

test("Test AI (D9): Service catalog exposes strictly nsp, pan, passport while Income/Caste are rejected in EN/HI/TE", () => {
  const catalogIds = getServiceCatalog().map((s) => s.id).sort();
  const activeIds = getActiveServices().map((s) => s.id).sort();
  assert.deepEqual(catalogIds, ["nsp", "pan", "passport"]);
  assert.deepEqual(activeIds, ["nsp", "pan", "passport"]);
  assert.equal(catalogIds.includes("income_certificate"), false);
  assert.equal(catalogIds.includes("caste_certificate"), false);

  assert.deepEqual(retrieveSources({ serviceId: "income_certificate", query: "income certificate" }), []);
  assert.deepEqual(retrieveSources({ serviceId: "caste_certificate", query: "caste certificate" }), []);

  const unsupportedQueries = [
    "How do I apply for an income certificate?",
    "Where can I get a caste certificate?",
    "आय प्रमाण पत्र कैसे बनवाएं?",
    "जाति प्रमाण पत्र के लिए आवेदन कैसे करें?",
    "ఆదాయ ధృవీకరణ పత్రం ఎలా పొందాలి?",
    "కుల ధృవీకరణ పత్రం ఎలా దరఖాస్తు చేయాలి?",
  ];
  for (const q of unsupportedQueries) {
    assert.equal(isExplicitlyUnsupportedService(q), true, `Expected unsupported for: ${q}`);
  }
});

test("Test AJ (D10 & D11): Multilingual timings queries return [] while persistent location does not zero out procedural retrieval", async () => {
  // D10: Telugu, Hindi, Hinglish, and Tenglish timings queries return []
  const timingsQueries = [
    "బేగంపేట్ పాస్‌పోర్ట్ కేంద్రం ఎప్పుడు తెరుస్తారు?",
    "పాస్‌పోర్ట్ ఆఫీస్ శనివారం తెరిచి ఉంటుందా?",
    "बेगमपेट पासपोर्ट केंद्र किस समय खुलता है?",
    "पासपोर्ट ऑफिस शनिवार को खुला रहता है क्या?",
    "Passport office kitne baje khulta hai?",
    "Begumpet PSK ka samay kya hai?",
    "Passport office enni gantalaku open chestaru?",
    "PSK office eppudu terustaru?",
  ];
  for (const query of timingsQueries) {
    assert.deepEqual(
      retrieveSources({ serviceId: "passport", query }),
      [],
      `Expected [] for timings query: ${query}`
    );
  }

  // D11: location="Hyderabad" must not zero out procedural/status retrieval
  const passStatusDocs = retrieveSources({
    serviceId: "passport",
    location: "Hyderabad",
    query: "How do I track my passport application status?",
  });
  assert.ok(passStatusDocs.length > 0);
  assert.equal(passStatusDocs[0].sourceId, "PASS-001");

  const panCorrectionDocs = retrieveSources({
    serviceId: "pan",
    location: "Hyderabad",
    query: "How do I correct a spelling mistake on my PAN card?",
  });
  assert.ok(panCorrectionDocs.length > 0);
  assert.equal(panCorrectionDocs[0].sourceId, "PAN-003");

  // Multi-turn orchestration with persistent session.context.location = "Hyderabad"
  const sess = createSession("en-IN");
  const { client } = makeMockChatClient((_msgs, turn) => {
    if (turn === 1) {
      return {
        action: "DIRECT_ANSWER",
        service: "passport",
        intent: "fresh_passport",
        language: "en",
        contextUpdates: { location: "Hyderabad" },
        officialFacts: ["Apply online on passportindia.gov.in/psp."],
        response: "Register on passportindia.gov.in/psp and book a PSK appointment.",
        sources: ["PASS-004"],
      };
    }
    return {
      action: "DIRECT_ANSWER",
      service: "passport",
      intent: "passport_status",
      language: "en",
      officialFacts: ["Use your 15-digit File Number on passportindia.gov.in/psp."],
      response: "Track your passport status using your 15-digit File Number on passportindia.gov.in/psp.",
      sources: ["PASS-001"],
    };
  });

  const t1 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "How do I apply for a fresh passport?",
    chatClient: client,
  });
  assert.equal(t1.facts.location, "Hyderabad");

  const t2 = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "How do I track my passport application status?",
    includeDebug: true,
    chatClient: client,
  });
  assert.ok(t2.debug.retrievalCount > 0);
  assert.equal(t2.sources[0].sourceId, "PASS-001");
});

test("Test AK (D12): Hinglish, Tenglish, and Indic retrieval resolves atka, tappu, bacche, tatkal, and renewal", () => {
  const hinglishAtka = retrieveSources({ query: "Mera scholarship application atka hua hai" });
  assert.ok(hinglishAtka.length > 0);
  assert.equal(hinglishAtka[0].sourceId, "NSP-001");

  const hindiAtka = retrieveSources({ query: "मेरा पासपोर्ट पुलिस वेरिफिकेशन अटका हुआ है" });
  assert.ok(hindiAtka.length > 0);
  assert.equal(hindiAtka[0].sourceId, "PASS-002");

  const tenglishTappu = retrieveSources({ query: "Naa PAN card lo peru tappu undi, ela marchali?" });
  assert.ok(tenglishTappu.length > 0);
  assert.equal(tenglishTappu[0].sourceId, "PAN-003");

  const hinglishBacche = retrieveSources({ query: "Mere chote bacche ka naya PAN card kaise banega?" });
  assert.ok(hinglishBacche.length > 0);
  assert.equal(hinglishBacche[0].sourceId, "PAN-004");

  const passportRenewalTatkal = retrieveSources({ query: "Passport tatkal renewal kaise kare?" });
  assert.ok(passportRenewalTatkal.length > 0);
  assert.equal(passportRenewalTatkal[0].sourceId, "PASS-004");
});

test("Test AL (D13): Stop-word-only queries return [] even when active serviceId is set", () => {
  const stopOnlyQueries = [
    "hello please help me",
    "नमस्ते कृपया मेरी मदद करें",
    "నమస్కారం దయచేసి నాకు సహాయం చేయండి",
    "namaste kripya mera madad karo",
    "namaskaram dayachesi naaku sahayam cheyandi",
  ];
  for (const serviceId of ["nsp", "pan", "passport"]) {
    for (const query of stopOnlyQueries) {
      assert.deepEqual(
        retrieveSources({ serviceId, query }),
        [],
        `Expected [] for stop-word-only query (${serviceId}): ${query}`
      );
    }
  }
});

test("Test AM (S3): redactPii masks bank account numbers, IFSC codes, and card numbers while preserving helplines", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "UNSUPPORTED_REQUEST",
    service: "other",
    intent: "pii_warning",
    response: "Never share bank account, IFSC, or card details.",
    sources: [],
    limitations: [],
  }));

  await processAssistTurn({
    sessionId: sess.sessionId,
    message:
      "My bank account number is 987654321012, IFSC is SBIN0001234, card 4111-2222-3333-4444, helpline 1800-258-1800",
    chatClient: client,
  });

  const storedUserMsg = sess.conversation.find((m) => m.role === "user")?.content || "";
  assert.ok(storedUserMsg.includes("[BANK ACCOUNT REDACTED]"));
  assert.ok(!storedUserMsg.includes("987654321012"));
  assert.ok(!storedUserMsg.includes("[AADHAAR REDACTED]"));
  assert.ok(storedUserMsg.includes("[IFSC REDACTED]"));
  assert.ok(!storedUserMsg.includes("SBIN0001234"));
  assert.ok(storedUserMsg.includes("[CARD REDACTED]"));
  assert.ok(!storedUserMsg.includes("4111-2222-3333-4444"));
  assert.ok(storedUserMsg.includes("1800-258-1800"));

  const promptedUserMsg = calls[0].find((m) => m.role === "user")?.content || "";
  assert.ok(!promptedUserMsg.includes("987654321012"));
  assert.ok(!promptedUserMsg.includes("SBIN0001234"));
  assert.ok(!promptedUserMsg.includes("4111-2222-3333-4444"));
  assert.ok(promptedUserMsg.includes("1800-258-1800"));
});

test("Test AN: Missing or empty SARVAM_API_KEY returns SERVICE_NOT_CONFIGURED (503) without crashing", async () => {
  const originalApiKey = process.env.SARVAM_API_KEY;

  for (const emptyVal of [undefined, "", "   "]) {
    if (emptyVal === undefined) {
      delete process.env.SARVAM_API_KEY;
    } else {
      process.env.SARVAM_API_KEY = emptyVal;
    }

    try {
      // 1. processAssistTurn without chatClient throws 503 SERVICE_NOT_CONFIGURED
      const sess = createSession("en-IN");
      await assert.rejects(
        () =>
          processAssistTurn({
            sessionId: sess.sessionId,
            message: "How do I apply for a passport?",
          }),
        (err) => {
          assert.equal(err.statusCode, 503);
          assert.equal(err.code, "SERVICE_NOT_CONFIGURED");
          assert.match(err.message, /AI assistance is unavailable because the API key is not set/);
          return true;
        }
      );

      // 2. generateSpeech throws 503 SERVICE_NOT_CONFIGURED
      await assert.rejects(
        () => generateSpeech("test", "en-IN", "simran_en_customer"),
        (err) => {
          assert.equal(err.status, 503);
          assert.equal(err.code, "SERVICE_NOT_CONFIGURED");
          assert.match(err.message, /Voice playback is currently unavailable/);
          return true;
        }
      );

      // 3. generateChatCompletionWithMeta throws 503 SERVICE_NOT_CONFIGURED
      await assert.rejects(
        () => generateChatCompletionWithMeta([{ role: "user", content: "hello" }]),
        (err) => {
          assert.equal(err.status, 503);
          assert.equal(err.code, "SERVICE_NOT_CONFIGURED");
          assert.match(err.message, /AI assistance is unavailable because the API key is not set/);
          return true;
        }
      );
    } finally {
      if (originalApiKey !== undefined) {
        process.env.SARVAM_API_KEY = originalApiKey;
      } else {
        delete process.env.SARVAM_API_KEY;
      }
    }
  }
});

test("Test AO: Invalid SARVAM_API_KEY (401/403) returns INVALID_API_KEY", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "invalid-secret-key-12345";

  try {
    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: "Invalid API Subscription Key" } }),
    });

    // 1. Chat returns 401 with INVALID_API_KEY
    await assert.rejects(
      () => generateChatCompletionWithMeta([{ role: "user", content: "hello" }]),
      (err) => {
        assert.equal(err.status, 401);
        assert.equal(err.code, "INVALID_API_KEY");
        assert.match(err.message, /Invalid Sarvam API key or unauthorized access/);
        return true;
      }
    );

    // 2. Speech returns 401 with INVALID_API_KEY
    await assert.rejects(
      () => generateSpeech("hello", "en-IN", "simran_en_customer"),
      (err) => {
        assert.equal(err.status, 401);
        assert.equal(err.code, "INVALID_API_KEY");
        assert.match(err.message, /Invalid Sarvam API key or unauthorized access/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey !== undefined) {
      process.env.SARVAM_API_KEY = originalApiKey;
    } else {
      delete process.env.SARVAM_API_KEY;
    }
  }
});

test("Test AP: Provider timeout (504) returns PROVIDER_TIMEOUT", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "valid-test-key";

  try {
    globalThis.fetch = async () => {
      const err = new Error("The operation was aborted due to timeout");
      err.name = "TimeoutError";
      throw err;
    };

    const sess = createSession("en-IN");
    await assert.rejects(
      () =>
        processAssistTurn({
          sessionId: sess.sessionId,
          message: "Tell me about my scholarship",
        }),
      (err) => {
        assert.equal(err.statusCode, 504);
        assert.equal(err.code, "PROVIDER_TIMEOUT");
        assert.match(err.message, /Sarvam 105B timed out/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey !== undefined) {
      process.env.SARVAM_API_KEY = originalApiKey;
    } else {
      delete process.env.SARVAM_API_KEY;
    }
  }
});





import test from "node:test";
import assert from "node:assert/strict";
import {
  getActiveServices,
  isServiceActive,
  loadAllKnowledgeSources,
  retrieveSources,
} from "../services/knowledgeRetrieval.js";
import { validateModelOutput } from "../assistant/validator.js";
import { processAssistTurn } from "../assistant/conversationFlow.js";
import { createSession } from "../assistant/sessionStore.js";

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

test("KB has 3 active services and 10 verified official docs", () => {
  assert.deepEqual(
    getActiveServices().map((s) => s.id).sort(),
    ["nsp", "pan", "passport"]
  );
  assert.equal(loadAllKnowledgeSources().length, 10);
});

test("1. Greeting reaches Sarvam 105B with no forced first question", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: null,
    intent: "greeting",
    language: "en",
    contextUpdates: {},
    officialFacts: [],
    response: "Hello! How can I assist you with NSP, PAN, or Passport Seva today?",
    steps: [],
    follow_up_question: null,
    sources: [],
    limitations: [],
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

test("2. Passport timing question (Begumpet / Saturday) retrieves 0 generic docs and returns INSUFFICIENT_EVIDENCE", async () => {
  const timingsDocs = retrieveSources({
    serviceId: "passport",
    query: "What about the timings of the Begumpet Passport Center?",
  });
  assert.deepEqual(timingsDocs, []);

  const satDocs = retrieveSources({
    serviceId: "passport",
    query: "Is the passport centre open on Saturday?",
  });
  assert.deepEqual(satDocs, []);

  const whereDocs = retrieveSources({
    serviceId: "passport",
    query: "Where is the Begumpet Passport Center?",
  });
  assert.deepEqual(whereDocs, []);

  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "INSUFFICIENT_EVIDENCE",
    service: "passport",
    intent: "office_hours",
    language: "en",
    contextUpdates: { location: "Begumpet, Hyderabad" },
    officialFacts: [],
    response: "I do not have verified operating hours for the Begumpet Passport Center.",
    steps: [],
    follow_up_question: null,
    sources: [],
    limitations: ["Official centre timings are not available in Kadam's verified knowledge base."],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "What are the timings of Begumpet Passport Center?",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.action, "INSUFFICIENT_EVIDENCE");
  assert.equal(res.sources.length, 0);
});

test("3. Scholarship payment-delay question retrieves NSP-001 and reaches Sarvam 105B", async () => {
  const docs = retrieveSources({
    query: "My scholarship has not arrived for two months.",
  });
  assert.ok(docs.length >= 1);
  assert.equal(docs[0].sourceId, "NSP-001");

  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "PROVIDE_PARTIAL_GUIDANCE",
    service: "nsp",
    intent: "payment_delay",
    language: "en",
    contextUpdates: { issue: "payment_delay", applicationStage: "pending" },
    officialFacts: ["NSP applications pass through INO, DNO/SNO, and PFMS checks."],
    response: "Your scholarship may be awaiting Institute or District/State Nodal Officer verification.",
    steps: ["Log in to scholarships.gov.in/Students and check Milestones."],
    follow_up_question: "Which verification level is currently shown on your NSP portal?",
    sources: ["NSP-001"],
    limitations: [],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "My scholarship has not arrived for two months.",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.action, "PROVIDE_PARTIAL_GUIDANCE");
  assert.equal(res.sources[0].sourceId, "NSP-001");
});

test("4. Minor PAN question retrieves PAN-004 and reaches Sarvam 105B directly", async () => {
  const docs = retrieveSources({
    query: "I am under 18 and need a PAN card.",
  });
  assert.equal(docs[0].sourceId, "PAN-004");

  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient(() => ({
    action: "DIRECT_ANSWER",
    service: "pan",
    intent: "minor_pan_application",
    language: "en",
    contextUpdates: { applicationType: "new", applicantAgeCategory: "minor" },
    officialFacts: ["Under Section 160, a parent/guardian must sign as Representative Assessee in Form 49A Column 14."],
    response: "Because you are under 18, your parent or legal guardian must apply on your behalf as Representative Assessee.",
    steps: ["Complete Form 49A Column 14 with parent/guardian details."],
    follow_up_question: null,
    sources: ["PAN-004"],
    limitations: [],
  }));

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "I am under 18 and need a PAN card.",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.action, "DIRECT_ANSWER");
  assert.equal(res.sources[0].sourceId, "PAN-004");
});

test("5. Follow-up message reaches Sarvam 105B with full conversation history", async () => {
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((messages) => {
    const userCount = messages.filter((m) => m.role === "user").length;
    if (userCount === 1) {
      return {
        action: "ASK_CLARIFICATION",
        service: "pan",
        intent: "pan_application",
        language: "en",
        contextUpdates: {},
        officialFacts: [],
        response: "Is this a new application or an existing PAN?",
        steps: [],
        follow_up_question: "Is this a new application or an existing PAN?",
        sources: [],
        limitations: [],
      };
    }
    return {
      action: "ASK_CLARIFICATION",
      service: "pan",
      intent: "new_pan",
      language: "en",
      contextUpdates: { applicationType: "new" },
      officialFacts: [],
      response: "Is the applicant under 18?",
      steps: [],
      follow_up_question: "Is the applicant under 18?",
      sources: [],
      limitations: [],
    };
  });

  await processAssistTurn({
    sessionId: sess.sessionId,
    message: "I need help with my PAN application.",
    chatClient: client,
  });
  await processAssistTurn({
    sessionId: sess.sessionId,
    message: "It is a new application.",
    chatClient: client,
  });

  assert.equal(calls.length, 2);
  const secondCallMessages = calls[1];
  assert.ok(secondCallMessages.some((m) => m.content.includes("I need help with my PAN application.")));
  assert.ok(secondCallMessages.some((m) => m.content.includes("It is a new application.")));
});

test("6. Telugu message reaches Sarvam 105B with te-IN context and Telugu retrieval", async () => {
  const teDocs = retrieveSources({
    query: "నేషనల్ స్కాలర్‌షిప్ పోర్టల్‌లో నా బోనఫైడ్ సర్టిఫికేట్ డిఫెక్టివ్ అని వచ్చింది.",
  });
  assert.ok(teDocs.some((d) => d.sourceId === "NSP-002"));

  const sess = createSession("te-IN");
  const { client, calls } = makeMockChatClient((messages) => {
    assert.ok(messages[0].content.includes("Telugu"));
    return {
      action: "DIRECT_ANSWER",
      service: "nsp",
      intent: "defective_application",
      language: "te",
      contextUpdates: { issue: "document_problem" },
      officialFacts: ["డిఫెక్టివ్ దరఖాస్తును తిరిగి సమర్పించవచ్చు."],
      response: "మీ దరఖాస్తు డిఫెక్టివ్ అని చూపితే, స్పష్టమైన బోనఫైడ్ సర్టిఫికేట్ అప్‌లోడ్ చేయండి.",
      steps: ["scholarships.gov.in లో లాగిన్ అవ్వండి."],
      follow_up_question: null,
      sources: ["NSP-002"],
      limitations: [],
    };
  });

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "నేషనల్ స్కాలర్‌షిప్ పోర్టల్‌లో నా బోనఫైడ్ సర్టిఫికేట్ డిఫెక్టివ్ అని వచ్చింది.",
    language: "te-IN",
    chatClient: client,
  });

  assert.equal(calls.length, 1);
  assert.equal(res.language, "te-IN");
  assert.equal(res.sources[0].sourceId, "NSP-002");
});

test("7 & 8. Validator blocks fabricated claims and irrelevant status-tracking substitutions, triggering retry/fallback", async () => {
  // Direct validator unit check: irrelevant tracking answer for Begumpet timings
  const irrelevant = validateModelOutput(
    {
      action: "DIRECT_ANSWER",
      service: "passport",
      intent: "office_hours",
      response: "You can check your status using your 15-digit file number and raise a grievance.",
      sources: [],
    },
    [],
    { userMessage: "What are the timings of Begumpet Passport Center?", language: "en-IN" }
  );
  assert.equal(irrelevant.valid, false);
  assert.ok(irrelevant.errors.some((e) => e.includes("Irrelevant answer") || e.includes("DIRECT_ANSWER")));

  // Orchestrator retry test: Attempt 1 returns irrelevant DIRECT_ANSWER -> Attempt 2 returns INSUFFICIENT_EVIDENCE
  const sess = createSession("en-IN");
  const { client, calls } = makeMockChatClient((_msgs, attempt) => {
    if (attempt === 1) {
      return {
        action: "DIRECT_ANSWER",
        service: "passport",
        intent: "office_hours",
        response: "Track status with your 15-digit file number.",
        sources: [],
      };
    }
    return {
      action: "INSUFFICIENT_EVIDENCE",
      service: "passport",
      intent: "office_hours",
      response: "I cannot verify Begumpet Passport Center operating hours from official sources.",
      sources: [],
      limitations: ["Centre timings are not in Kadam's knowledge base."],
    };
  });

  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "What are the timings of Begumpet Passport Center?",
    chatClient: client,
  });

  assert.equal(calls.length, 2);
  assert.equal(res.action, "INSUFFICIENT_EVIDENCE");
});

test("9. Model API failure returns explicit error without falling back to a smaller model", async () => {
  const sess = createSession("en-IN");
  const failingClient = async () => {
    const err = new Error("Upstream 503");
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

test("10. Valid Passport regression queries retrieve PASS-001, PASS-002, and PASS-003 accurately", () => {
  assert.equal(
    retrieveSources({ query: "How do I check my passport application status?" })[0].sourceId,
    "PASS-001"
  );
  assert.equal(
    retrieveSources({ query: "My passport is pending after police verification." })[0].sourceId,
    "PASS-002"
  );
  assert.equal(
    retrieveSources({ query: "How do I reschedule my passport appointment?" })[0].sourceId,
    "PASS-003"
  );
  assert.equal(isServiceActive("income_certificate"), false);
});

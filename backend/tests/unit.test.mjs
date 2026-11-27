import test from "node:test";
import assert from "node:assert/strict";
import {
  getActiveServices,
  isServiceActive,
  loadAllKnowledgeSources,
  retrieveSources,
} from "../services/knowledgeRetrieval.js";
import { validateIntakeOutput } from "../assistant/intake.js";
import { validateGuidanceOutput } from "../assistant/responseGenerator.js";
import {
  containsSensitiveCredentialAttempt,
  processAssistTurn,
} from "../assistant/conversationFlow.js";
import { createSession, getSession } from "../assistant/sessionStore.js";

test("knowledge base has 3 active services and 9 verified documents", () => {
  const active = getActiveServices().map((s) => s.id).sort();
  assert.deepEqual(active, ["nsp", "pan", "passport"]);

  const docs = loadAllKnowledgeSources();
  assert.equal(docs.length, 9);
  for (const doc of docs) {
    assert.ok(doc.sourceId);
    assert.ok(doc.officialUrl.startsWith("https://"));
    assert.ok(doc.content.length > 50);
  }
});

test("retrieval handles central services even when state jurisdiction is passed", () => {
  const nspDocs = retrieveSources({
    serviceId: "nsp",
    jurisdiction: "state",
    issueType: "application_returned",
    query: "defective bonafide certificate",
  });
  assert.ok(nspDocs.length >= 1);
  assert.equal(nspDocs[0].sourceId, "NSP-002");

  const panPending = retrieveSources({
    serviceId: "pan",
    issueType: "pending",
    query: "coupon number status",
  });
  assert.ok(panPending.length >= 1);
  assert.equal(panPending[0].sourceId, "PAN-001");
});

test("retrieval returns empty array for planned or unsupported services", () => {
  assert.equal(isServiceActive("income_certificate"), false);
  assert.deepEqual(
    retrieveSources({
      serviceId: "income_certificate",
      jurisdiction: "state",
      issueType: "application_rejection",
      query: "rejected",
    }),
    []
  );
  assert.deepEqual(
    retrieveSources({ serviceId: "other", query: "ration card" }),
    []
  );
});

test("validateIntakeOutput enforces strict allowlists and preserves confirmed facts", () => {
  const catalog = getActiveServices();
  const validated = validateIntakeOutput(
    {
      serviceId: "hacked_service",
      jurisdiction: "mars",
      issueType: "invented_issue",
      applicationStage: "approved_secretly",
      noticeText: "  Name mismatch  ",
      requestsLiveStatus: false,
      readyForRetrieval: true,
    },
    catalog,
    {
      serviceId: "pan",
      jurisdiction: "central",
      issueType: "document_problem",
      applicationStage: null,
      noticeText: null,
    }
  );

  assert.equal(validated.facts.serviceId, "pan");
  assert.equal(validated.facts.jurisdiction, "central");
  assert.equal(validated.facts.issueType, "document_problem");
  assert.equal(validated.facts.applicationStage, null);
  assert.equal(validated.facts.noticeText, "Name mismatch");
});

test("validateGuidanceOutput strips fake sourceIds and downgrades uncited guidance", () => {
  const stripped = validateGuidanceOutput(
    {
      status: "guidance",
      answer: "Follow official steps.",
      steps: ["Step 1"],
      cautions: [],
      sourceIds: ["NSP-002", "FAKE-999"],
    },
    [{ sourceId: "NSP-002" }],
    "en-IN"
  );
  assert.equal(stripped.status, "guidance");
  assert.deepEqual(stripped.sourceIds, ["NSP-002"]);
  assert.ok(stripped.cautions.length >= 1);

  const uncited = validateGuidanceOutput(
    {
      status: "guidance",
      answer: "Made up advice",
      steps: ["Fake step"],
      cautions: [],
      sourceIds: ["FAKE-ONLY"],
    },
    [{ sourceId: "NSP-002" }],
    "en-IN"
  );
  assert.equal(uncited.status, "unsupported");
  assert.deepEqual(uncited.sourceIds, []);
  assert.deepEqual(uncited.steps, []);
});

test("PII guard detects OTP/Aadhaar credential attempts without false positives", async () => {
  assert.equal(containsSensitiveCredentialAttempt("Can I give you my Aadhaar OTP?"), true);
  assert.equal(containsSensitiveCredentialAttempt("My Aadhaar number is 1234 5678 9012"), true);
  assert.equal(
    containsSensitiveCredentialAttempt("My PAN name does not match my Aadhaar card."),
    false
  );

  const sess = createSession("en-IN");
  assert.ok(getSession(sess.sessionId));
  const res = await processAssistTurn({
    sessionId: sess.sessionId,
    message: "Can I give you my Aadhaar OTP?",
    language: "en-IN",
  });
  assert.equal(res.guidance.status, "unsupported");
  assert.match(res.reply, /do NOT share Aadhaar numbers, OTPs/i);
});

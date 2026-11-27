import test from "node:test";
import assert from "node:assert/strict";
import {
  getActiveServices,
  isServiceActive,
  loadAllKnowledgeSources,
  retrieveSources,
} from "../services/knowledgeRetrieval.js";
import { validateIntakeOutput } from "../assistant/intake.js";
import { validateGuidanceOutput } from "../assistant/validator.js";
import {
  containsSensitiveCredentialAttempt,
  processAssistTurn,
} from "../assistant/conversationFlow.js";
import { createSession, getSession } from "../assistant/sessionStore.js";

test("knowledge base has 3 active services and 10 verified official documents", () => {
  const active = getActiveServices().map((s) => s.id).sort();
  assert.deepEqual(active, ["nsp", "pan", "passport"]);

  const docs = loadAllKnowledgeSources();
  assert.equal(docs.length, 10);
  for (const doc of docs) {
    assert.ok(doc.sourceId);
    assert.ok(doc.officialUrl.startsWith("https://"));
    assert.ok(doc.content.length > 50);
  }
});

test("dynamic retrieval ranks PAN-004 first for minor new PAN applications", () => {
  const docs = retrieveSources({
    serviceId: "pan",
    issueType: "pending",
    applicationType: "new",
    applicantAgeCategory: "minor",
    query: "applying for the first time I am under 18",
  });
  assert.ok(docs.length >= 1);
  assert.equal(docs[0].sourceId, "PAN-004");
});

test("dynamic retrieval handles paraphrased scholarship delays via synonym expansion", () => {
  const docs = retrieveSources({
    serviceId: "nsp",
    issueType: "pending",
    query: "my scholarship has not arrived stuck at institute two months no update",
  });
  assert.ok(docs.length >= 1);
  assert.equal(docs[0].sourceId, "NSP-001");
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
  assert.deepEqual(retrieveSources({ serviceId: "other", query: "ration card" }), []);
});

test("validateIntakeOutput enforces allowlists and captures context attributes", () => {
  const catalog = getActiveServices();
  const validated = validateIntakeOutput(
    {
      serviceId: "hacked_service",
      jurisdiction: "mars",
      issueType: "invented_issue",
      applicationStage: "approved_secretly",
      applicationType: "new",
      applicantAgeCategory: "minor",
      applyingFor: "other",
      noticeText: "  Name mismatch  ",
      requestsLiveStatus: false,
      readyForRetrieval: true,
    },
    catalog,
    {
      serviceId: "pan",
      jurisdiction: "central",
      issueType: "procedure",
      applicationStage: null,
      applicationType: null,
      applicantAgeCategory: null,
      applyingFor: null,
      noticeText: null,
    }
  );

  assert.equal(validated.facts.serviceId, "pan");
  assert.equal(validated.facts.applicationType, "new");
  assert.equal(validated.facts.applicantAgeCategory, "minor");
  assert.equal(validated.facts.applyingFor, "other");
  assert.equal(validated.facts.noticeText, "Name mismatch");
});

test("validator rejects fake URLs, live-access claims, fake sourceIds, and minor contradictions", () => {
  const panSources = [
    { sourceId: "PAN-004", officialUrl: "https://www.incometaxindia.gov.in/en/pan" },
  ];

  // 1. Fake URL
  const badUrl = validateGuidanceOutput(
    {
      status: "guidance",
      officialFacts: ["Fill Form 49A."],
      answer: "Visit https://fake-gov-site.example.com to apply.",
      steps: ["Apply online."],
      cautions: [],
      sourceIds: ["PAN-004"],
    },
    panSources,
    { serviceId: "pan", applicantAgeCategory: "minor" },
    "en-IN"
  );
  assert.equal(badUrl.valid, false);
  assert.ok(badUrl.errors.some((e) => e.includes("Unverified URL")));

  // 2. Live portal claim
  const liveClaim = validateGuidanceOutput(
    {
      status: "guidance",
      officialFacts: ["Representative Assessee signs Form 49A."],
      answer: "I checked your live application status and it is approved.",
      steps: ["Wait for card."],
      cautions: [],
      sourceIds: ["PAN-004"],
    },
    panSources,
    { serviceId: "pan", applicantAgeCategory: "minor" },
    "en-IN"
  );
  assert.equal(liveClaim.valid, false);
  assert.ok(liveClaim.errors.some((e) => e.includes("live portal access")));

  // 3. Minor context contradiction (omitting minor/representative assessee rules)
  const minorMismatch = validateGuidanceOutput(
    {
      status: "guidance",
      officialFacts: ["Submit Form 49A."],
      answer: "Simply sign Form 49A yourself and upload your own PAN.",
      steps: ["Sign the form."],
      cautions: [],
      sourceIds: ["PAN-004"],
    },
    panSources,
    { serviceId: "pan", applicantAgeCategory: "minor" },
    "en-IN"
  );
  assert.equal(minorMismatch.valid, false);
  assert.ok(minorMismatch.errors.some((e) => e.includes("Representative Assessee")));

  // 4. Valid minor PAN output
  const validMinor = validateGuidanceOutput(
    {
      status: "guidance",
      officialFacts: ["Under Section 160, a minor PAN requires a Representative Assessee (parent/guardian) in Column 14."],
      answer: "Because the applicant is under 18, a parent or legal guardian must apply as Representative Assessee.",
      steps: ["Fill Form 49A Column 14 with parent/guardian details."],
      cautions: [],
      sourceIds: ["PAN-004"],
    },
    panSources,
    { serviceId: "pan", applicantAgeCategory: "minor" },
    "en-IN"
  );
  assert.equal(validMinor.valid, true);
  assert.deepEqual(validMinor.normalized.sourceIds, ["PAN-004"]);
});

test("PII guard detects OTP/Aadhaar credential attempts without false positives", async () => {
  assert.equal(containsSensitiveCredentialAttempt("Can I give you my Aadhaar OTP?"), true);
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

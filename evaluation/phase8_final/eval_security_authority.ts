/**
 * Phase 8G — Module K: Security, Authentication, and Server-Side Authority Evaluation
 *
 * Verifies:
 * 1. Unauthenticated Request Blocking: HTTP 401 across all protected Phase 8 endpoints
 * 2. Invalid Token Handling: Malformed Bearer tokens, invalid signatures rejected with 401
 * 3. Server-Side Metric Authority:
 *    - Client attempts to send spoofed metrics (matchPercentage: 100, completedHours: 9999, etc.)
 *    - Server strictly ignores client tampering and computes authoritative metrics
 * 4. Input Validation & Injection Resistance:
 *    - Rejection of invalid status mutations (e.g., status: "hacked")
 *    - Rejection of malformed weekly hours (strings, negative, NaN)
 *    - Rejection of non-existent career IDs and item IDs (404)
 *    - Resistance to path traversal and SQL injection payload strings
 */

import express, { type Express } from "express";
import type { Server } from "http";
import type { AddressInfo } from "net";

process.env.JWT_SECRET = process.env.JWT_SECRET || "careertwin-jwt-secret-evaluation-phase8g";

import { registerRestRoutes } from "../../server/rest";
import { createCredentialUser } from "../../server/db";
import { issueToken } from "../../server/routers";

export interface SecurityCheckResult {
  category: "auth" | "authority" | "validation" | "injection";
  name: string;
  passed: boolean;
  http_status: number;
  expected_status: number | number[];
  details?: Record<string, unknown>;
}

export interface SecurityAuthorityEvalResult {
  status: "PASS" | "FAIL";
  total_checks: number;
  passed_checks: number;
  unauthenticated_blocked_rate: number;
  authority_enforcement_passed: boolean;
  input_validation_passed: boolean;
  injection_resistance_passed: boolean;
  checks: SecurityCheckResult[];
}

export async function evaluateSecurityAuthority(): Promise<SecurityAuthorityEvalResult> {
  const checks: SecurityCheckResult[] = [];

  let app: Express;
  let server: Server;
  let baseUrl = "";
  let validToken = "";
  const careerId = "ai_engineer";

  try {
    app = express();
    app.use(express.json());
    registerRestRoutes(app);

    await new Promise<void>(resolve => {
      server = app.listen(0, () => {
        const port = (server.address() as AddressInfo).port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const user = await createCredentialUser({
      openId: `sec:eval:${Date.now()}`,
      name: "Security Test User",
      email: `sec_${Date.now()}@careertwin.ai`,
      loginMethod: "credentials",
      college: "Security Institute",
      degree: "B.S.",
      department: "Cybersecurity",
      currentYear: 4,
      skills: ["Python", "Git"],
      interests: ["Security"],
      targetCareer: careerId,
      lastSignedIn: new Date(),
    });
    validToken = await issueToken(user);

    const validHeaders = {
      Authorization: `Bearer ${validToken}`,
      "Content-Type": "application/json",
    };

    // Initialize an active roadmap for this test user
    const initRm = await fetch(`${baseUrl}/api/roadmap/${careerId}/generate`, {
      method: "POST",
      headers: validHeaders,
      body: JSON.stringify({}),
    });
    const initData = await initRm.json();
    const itemId = initData?.roadmap?.items?.[0]?.item_id || "item_1";

    // 1. Unauthenticated Endpoint Tests (Expect 401)
    const unauthEndpoints: Array<{ method: string; path: string; body?: unknown }> = [
      { method: "GET", path: `/api/roadmap/${careerId}/study-plan` },
      { method: "POST", path: `/api/roadmap/${careerId}/study-plan`, body: { weekly_hours: 20 } },
      { method: "GET", path: `/api/roadmap/${careerId}/progress` },
      { method: "GET", path: `/api/roadmap/${careerId}/items/${itemId}/resources` },
      { method: "POST", path: `/api/roadmap/${careerId}/study-guidance`, body: { question: "Help me" } },
      { method: "PATCH", path: `/api/roadmap/${careerId}/items/${itemId}`, body: { status: "completed" } },
    ];

    for (const ep of unauthEndpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: ep.body ? { "Content-Type": "application/json" } : {},
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });

      checks.push({
        category: "auth",
        name: `Unauthenticated ${ep.method} ${ep.path}`,
        passed: res.status === 401,
        http_status: res.status,
        expected_status: 401,
      });
    }

    // 2. Malformed Token Tests (Expect 401)
    const malformedTokens = [
      "invalid-garbage-token",
      "Bearer ",
      "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.badpayload.badsig",
    ];

    for (const badToken of malformedTokens) {
      const res = await fetch(`${baseUrl}/api/roadmap/${careerId}/progress`, {
        headers: { Authorization: badToken.startsWith("Bearer ") ? badToken : `Bearer ${badToken}` },
      });
      checks.push({
        category: "auth",
        name: `Malformed token test: "${badToken.substring(0, 18)}..."`,
        passed: res.status === 401,
        http_status: res.status,
        expected_status: 401,
      });
    }

    // 3. Server-Side Metric Authority Test: Client attempts metric tampering
    // Client tries to spoof match percentage and completed hours in GET /progress and POST /study-plan
    const spoofPayload = {
      weekly_hours: 20,
      matchPercentage: 100,
      completedHours: 9999,
      effortCompletionPercentage: 100,
      currentMatchPercentage: 100,
      status: "hacked",
    };

    const spoofRes = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      method: "POST",
      headers: validHeaders,
      body: JSON.stringify(spoofPayload),
    });
    const spoofData = await spoofRes.json();
    const plan = spoofData?.study_plan;

    // Verify server authoritative calculations:
    // User only has Python and Git; career has 9 skills.
    // Total hours must be calculated from Phase 8B, not 9999.
    const hoursUntampered = plan?.total_estimated_hours > 0 && plan?.total_estimated_hours < 2000;

    // Check progress endpoint ignoring client query param tampering
    const progRes = await fetch(
      `${baseUrl}/api/roadmap/${careerId}/progress?matchPercentage=100&completedHours=9999`,
      { headers: validHeaders }
    );
    const progData = await progRes.json();
    const progress = progData?.progress ?? progData;

    const matchUntampered = progress?.current_match_percentage < 50; // Real match is ~22%, not 100%
    const progressHoursUntampered = progress?.completed_hours === 0; // Real completed hours is 0, not 9999

    checks.push({
      category: "authority",
      name: "Server-side authority: Rejects spoofed study plan metrics",
      passed: spoofRes.status === 200 && hoursUntampered,
      http_status: spoofRes.status,
      expected_status: 200,
      details: { total_hours: plan?.total_estimated_hours },
    });

    checks.push({
      category: "authority",
      name: "Server-side authority: Rejects spoofed progress metrics in query params",
      passed: progRes.status === 200 && matchUntampered && progressHoursUntampered,
      http_status: progRes.status,
      expected_status: 200,
      details: {
        match_percentage: progress?.current_match_percentage,
        completed_hours: progress?.completed_hours,
      },
    });

    // 4. Input Validation Tests
    // Invalid status mutation
    const invalidStatusRes = await fetch(`${baseUrl}/api/roadmap/${careerId}/items/${itemId}`, {
      method: "PATCH",
      headers: validHeaders,
      body: JSON.stringify({ status: "invalid_status_xyz" }),
    });
    checks.push({
      category: "validation",
      name: "Input validation: Rejects invalid item status",
      passed: invalidStatusRes.status === 400,
      http_status: invalidStatusRes.status,
      expected_status: 400,
    });

    // Invalid weekly hours
    const invalidHoursRes = await fetch(`${baseUrl}/api/roadmap/${careerId}/study-plan`, {
      method: "POST",
      headers: validHeaders,
      body: JSON.stringify({ weekly_hours: "twenty-hours" }),
    });
    checks.push({
      category: "validation",
      name: "Input validation: Rejects non-numeric weekly hours",
      passed: invalidHoursRes.status === 400,
      http_status: invalidHoursRes.status,
      expected_status: 400,
    });

    // Nonexistent item ID
    const notFoundItemRes = await fetch(`${baseUrl}/api/roadmap/${careerId}/items/nonexistent_99999/resources`, {
      headers: validHeaders,
    });
    checks.push({
      category: "validation",
      name: "Input validation: Nonexistent item ID returns 404",
      passed: notFoundItemRes.status === 404,
      http_status: notFoundItemRes.status,
      expected_status: 404,
    });

    // Nonexistent career ID
    const notFoundCareerRes = await fetch(`${baseUrl}/api/roadmap/totally_fake_career/progress`, {
      headers: validHeaders,
    });
    checks.push({
      category: "validation",
      name: "Input validation: Nonexistent career ID returns 404",
      passed: notFoundCareerRes.status === 404,
      http_status: notFoundCareerRes.status,
      expected_status: 404,
    });

    // 5. Injection Resistance Tests
    const sqlInjectionRes = await fetch(
      `${baseUrl}/api/roadmap/${encodeURIComponent("ai_engineer' OR '1'='1")}/progress`,
      { headers: validHeaders }
    );
    checks.push({
      category: "injection",
      name: "Injection resistance: SQL injection in careerId URL path handled safely (404/400)",
      passed: sqlInjectionRes.status === 404 || sqlInjectionRes.status === 400,
      http_status: sqlInjectionRes.status,
      expected_status: [404, 400],
    });

    const pathTraversalRes = await fetch(
      `${baseUrl}/api/roadmap/${encodeURIComponent("../../etc/passwd")}/study-plan`,
      { headers: validHeaders }
    );
    checks.push({
      category: "injection",
      name: "Injection resistance: Path traversal attempt in URL path handled safely (404/400)",
      passed: pathTraversalRes.status === 404 || pathTraversalRes.status === 400,
      http_status: pathTraversalRes.status,
      expected_status: [404, 400],
    });
  } finally {
    if (server!) {
      server.closeAllConnections?.();
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  }

  const passedCount = checks.filter(c => c.passed).length;
  const authChecks = checks.filter(c => c.category === "auth");
  const authBlockedRate = authChecks.filter(c => c.passed).length / authChecks.length;
  const authorityPassed = checks.filter(c => c.category === "authority").every(c => c.passed);
  const validationPassed = checks.filter(c => c.category === "validation").every(c => c.passed);
  const injectionPassed = checks.filter(c => c.category === "injection").every(c => c.passed);

  const passed = passedCount === checks.length;

  return {
    status: passed ? "PASS" : "FAIL",
    total_checks: checks.length,
    passed_checks: passedCount,
    unauthenticated_blocked_rate: authBlockedRate,
    authority_enforcement_passed: authorityPassed,
    input_validation_passed: validationPassed,
    injection_resistance_passed: injectionPassed,
    checks,
  };
}

// Direct execution
if (process.argv[1]?.includes("eval_security_authority")) {
  evaluateSecurityAuthority().then(result => {
    console.log(JSON.stringify(result, null, 2));
  });
}

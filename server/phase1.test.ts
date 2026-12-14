import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function context(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("CareerTwin Phase 1", () => {
  it("reports the service health and phase boundary", async () => {
    const result = await appRouter.createCaller(context()).health();
    expect(result).toEqual({ status: "ok", service: "careertwin-api", phase: 1 });
  });

  it("rejects mismatched registration passwords before database work", async () => {
    await expect(appRouter.createCaller(context()).auth.register({
      fullName: "Sample Student",
      email: "sample@example.com",
      password: "password123",
      confirmPassword: "different123",
      college: "Sample University",
      degree: "B.Tech",
      department: "Computer Science",
      currentYear: 2,
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("returns a safe error for invalid credentials", async () => {
    await expect(appRouter.createCaller(context()).auth.login({
      email: "not-a-real-student@example.com",
      password: "not-the-password",
    })).rejects.toMatchObject({ code: "UNAUTHORIZED", message: "Email or password is incorrect." });
  });
});

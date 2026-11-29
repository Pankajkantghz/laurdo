import { describe, expect, it, vi } from "vitest";
import { clearSessionCookie, sessionToken, setSessionCookie } from "../src/api/middlewares/session";
import type { Request, Response } from "express";

describe("session cookies", () => {
  it("sets an HttpOnly SameSite cookie without exposing the token in JSON", () => {
    const cookie = vi.fn();
    setSessionCookie({ cookie } as unknown as Response, "signed-token");
    const [name, value, options] = cookie.mock.calls[0];
    expect(name).toContain("laurdo_session");
    expect(value).toBe("signed-token");
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    const clearCookie = vi.fn();
    clearSessionCookie({ clearCookie } as unknown as Response);
    expect(clearCookie.mock.calls[0][0]).toBe(name);
  });
  it("rejects ambiguous duplicate session cookies", () => {
    const req = { headers: { cookie: "laurdo_session=one; laurdo_session=two" } } as Request;
    expect(sessionToken(req)).toBeUndefined();
  });
});

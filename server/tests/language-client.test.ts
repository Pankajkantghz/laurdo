import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../client/src/lib/data-sync", () => ({ publishDataChange: vi.fn() }));
vi.mock("../../client/src/lib/notifications", () => ({ notify: { error: vi.fn() } }));

import { ApiClient } from "../../client/src/lib/api";
import { publishDataChange } from "../../client/src/lib/data-sync";

describe("language preference updates", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

  it("saves the preference without triggering a workout data refresh", async () => {
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify(
      url.endsWith("/auth/csrf") ? { csrfToken: "test-token" } : { data: {} },
    ), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const api = new ApiClient("https://example.test");

    await api.request("/auth/me/language", { method: "PATCH", body: JSON.stringify({ language: "es" }) });
    expect(publishDataChange).not.toHaveBeenCalled();
    await api.request("/workouts/1", { method: "PATCH", body: "{}" });
    expect(publishDataChange).toHaveBeenCalledOnce();
  });
});

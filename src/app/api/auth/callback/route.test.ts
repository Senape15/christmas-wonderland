import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("next/server", () => ({
  NextResponse: { redirect: vi.fn((url: URL) => ({ url: url.toString() })) },
}));

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { GET } from "./route";

const exchangeCodeForSession = vi.fn(async () => ({ error: null }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(createClient).mockResolvedValue({
    auth: { exchangeCodeForSession },
  } as never);
});

describe("GET /api/auth/callback", () => {
  it("rifiuta una richiesta senza codice", async () => {
    await GET({ url: "http://localhost:3000/api/auth/callback" } as never);

    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(NextResponse.redirect).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/login" })
    );
  });

  it("torna al login se lo scambio del codice fallisce", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({
      error: { message: "code scaduto" },
    } as never);

    await GET({
      url: "http://localhost:3000/api/auth/callback?code=scaduto",
    } as never);

    expect(NextResponse.redirect).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/login" })
    );
  });

  it("entra nella dashboard se il codice è valido", async () => {
    await GET({
      url: "http://localhost:3000/api/auth/callback?code=valido",
    } as never);

    expect(exchangeCodeForSession).toHaveBeenCalledWith("valido");
    expect(NextResponse.redirect).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/dashboard" })
    );
  });
});

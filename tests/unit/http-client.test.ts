import { describe, expect, it } from "vitest";
import { readApiErrorMessage, readJsonSafe } from "@/lib/http-client";

describe("Safe client JSON parsing helpers", () => {
  it("parses valid JSON responses without throwing", async () => {
    const res = new Response(JSON.stringify({ ok: true, count: 3 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

    await expect(
      readJsonSafe<{ ok: boolean; count: number }>(res),
    ).resolves.toEqual({ ok: true, count: 3 });
  });

  it("returns null and fallback message on HTML/non-JSON error responses", async () => {
    const htmlRes = new Response("<html><body>502 Bad Gateway</body></html>", {
      status: 502,
      headers: { "Content-Type": "text/html" },
    });
    const htmlResForMsg = htmlRes.clone();

    await expect(readJsonSafe(htmlRes)).resolves.toBeNull();
    await expect(
      readApiErrorMessage(htmlResForMsg, "Gagal terhubung ke server."),
    ).resolves.toBe("Gagal terhubung ke server.");
  });

  it("extracts server error message when present and falls back when empty", async () => {
    const errRes = new Response(
      JSON.stringify({ error: { message: "  Data desain tidak valid.  " } }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      },
    );
    const blankRes = new Response(
      JSON.stringify({ error: { message: "   " } }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      },
    );

    await expect(readApiErrorMessage(errRes, "Fallback")).resolves.toBe(
      "Data desain tidak valid.",
    );
    await expect(readApiErrorMessage(blankRes, "Fallback")).resolves.toBe(
      "Fallback",
    );
  });
});

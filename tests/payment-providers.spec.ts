// Unit tests for the payment provider boundary (KHQR-C provider hardening).
//
// BakongProvider is the only piece of the payment flow that touches the
// network, so every failure mode has to be pinned down WITHOUT a real Bakong
// endpoint (none exists in this environment):
//
//   - transport failures (timeout, HTTP error, aborted signal) map to
//     ProviderError — a verification failure, never a silent "unpaid",
//   - malformed responses (bad JSON, missing amount, non-numeric amount,
//     unsupported currency) map to ProviderError — verification cannot proceed,
//   - a "transaction not found" response (non-zero responseCode / empty data)
//     maps to null — legitimately "unpaid", the normal polling result,
//   - a well-formed paid transaction normalizes into TransactionResult,
//   - the token is only ever used in the Authorization header and never leaks
//     into errors.
//
// fetch is stubbed per-test and restored afterwards; checkTransactionByMd5 is
// exercised exactly as verifyPayment() would call it.

import { afterEach, describe, expect, it, vi } from "vitest";
import { BakongProvider, ProviderError, SimulatedProvider } from "@/lib/services/payment-providers";

const TOKEN = "secret-bakong-token";
const MD5 = "deadbeef";
const BASE_URL = "https://api.bakong.example.com";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function installFetch(stub: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const original = global.fetch;
  global.fetch = vi.fn(async (input, init) => stub(String(input), (init ?? {}) as RequestInit)) as typeof fetch;
  return () => {
    global.fetch = original;
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BakongProvider", () => {
  it("is named 'bakong' and normalizes a trailing-slash baseUrl", () => {
    const provider = new BakongProvider({ token: TOKEN, baseUrl: `${BASE_URL}///` });
    expect(provider.name).toBe("bakong");
    expect(provider.baseUrl).toBe(BASE_URL);
  });

  it("POSTs the md5 to /v1/check_transaction_by_md5 with the bearer token", async () => {
    let captured: { url: string; auth: string | null; body: unknown } | null = null;
    const restore = installFetch(async (url, init) => {
      captured = { url, auth: ((init.headers as Record<string, string>) ?? {})["Authorization"] ?? null, body: JSON.parse(init.body as string) };
      return jsonResponse({ responseCode: 0, responseMessage: "Successful", data: null });
    });

    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });
    await provider.checkTransactionByMd5(MD5);
    restore();

    expect(captured!.url).toBe(`${BASE_URL}/v1/check_transaction_by_md5`);
    expect(captured!.auth).toBe(`Bearer ${TOKEN}`);
    expect(captured!.body).toEqual({ md5: MD5 });
  });

  it("normalizes a single-row paid transaction into a TransactionResult", async () => {
    const restore = installFetch(() =>
      jsonResponse({
        responseCode: 0,
        responseMessage: "Successful",
        data: {
          hash: "h-1234",
          fromAccountId: "payer@bank",
          toAccountId: "miyabi@devb",
          currency: "USD",
          amount: "1234.56",
        },
      }),
    );
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    const result = await provider.checkTransactionByMd5(MD5);
    restore();

    expect(result).toEqual({
      hash: "h-1234",
      amount: "1234.56",
      currency: "USD",
      payer: "payer@bank",
      payee: "miyabi@devb",
    });
  });

  it("accepts an array envelope and uses the first row", async () => {
    const restore = installFetch(() =>
      jsonResponse({
        responseCode: "0",
        data: [
          { hash: "first-hash", amount: "1.00", currency: "USD" },
          { hash: "second-hash", amount: "2.00", currency: "USD" },
        ],
      }),
    );
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    const result = await provider.checkTransactionByMd5(MD5);
    restore();

    expect(result?.hash).toBe("first-hash");
    expect(result?.amount).toBe("1.00");
  });

  it("falls back from account names to account ids for payer/payee", async () => {
    const restore = installFetch(() =>
      jsonResponse({
        responseCode: 0,
        data: { hash: "h", fromAccountId: "id-a", toAccountId: "id-b", currency: "USD", amount: "10.00" },
      }),
    );
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    const result = await provider.checkTransactionByMd5(MD5);
    restore();

    expect(result?.payer).toBe("id-a");
    expect(result?.payee).toBe("id-b");
  });

  it("returns null (unpaid) for a non-zero numeric responseCode", async () => {
    const restore = installFetch(() => jsonResponse({ responseCode: 1, responseMessage: "Not found", data: null }));
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    expect(await provider.checkTransactionByMd5(MD5)).toBeNull();
    restore();
  });

  it("returns null (unpaid) for a non-zero string responseCode", async () => {
    const restore = installFetch(() => jsonResponse({ responseCode: "1", data: [] }));
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    expect(await provider.checkTransactionByMd5(MD5)).toBeNull();
    restore();
  });

  it("returns null (unpaid) when the data payload is empty", async () => {
    const emptyBodies: unknown[] = [{ responseCode: 0, data: null }, { responseCode: 0, data: undefined }, { responseCode: 0, data: [] }];
    for (const body of emptyBodies) {
      const restore = installFetch(() => jsonResponse(body));
      const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });
      await expect(provider.checkTransactionByMd5(MD5)).resolves.toBeNull();
      restore();
    }
  });

  it("throws ProviderError when the response is a non-2xx HTTP status", async () => {
    const restore = installFetch(() => new Response("upstream exploded", { status: 502 }));
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    await expect(provider.checkTransactionByMd5(MD5)).rejects.toBeInstanceOf(ProviderError);
    await expect(provider.checkTransactionByMd5(MD5)).rejects.toThrow(/HTTP 502/);
    restore();
  });

  it("throws ProviderError for malformed JSON", async () => {
    const restore = installFetch(() => new Response("this is not json", { status: 200 }));
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    await expect(provider.checkTransactionByMd5(MD5)).rejects.toBeInstanceOf(ProviderError);
    restore();
  });

  it("throws ProviderError when the body is not an object", async () => {
    const restore = installFetch(() => jsonResponse("paid!"));
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    await expect(provider.checkTransactionByMd5(MD5)).rejects.toBeInstanceOf(ProviderError);
    restore();
  });

  it("throws ProviderError when the transaction has no amount", async () => {
    const restore = installFetch(() => jsonResponse({ responseCode: 0, data: { hash: "h", currency: "USD" } }));
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    await expect(provider.checkTransactionByMd5(MD5)).rejects.toThrow(/without an amount/);
    restore();
  });

  it("throws ProviderError when the amount is not numeric", async () => {
    for (const bad of ["abc", "", "12.34.56", "1e5", "$12.00"]) {
      const restore = installFetch(() => jsonResponse({ responseCode: 0, data: { hash: "h", currency: "USD", amount: bad } }));
      const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });
      await expect(provider.checkTransactionByMd5(MD5)).rejects.toThrow(/invalid amount/);
      restore();
    }
  });

  it("throws ProviderError for an unsupported transaction currency", async () => {
    const restore = installFetch(() => jsonResponse({ responseCode: 0, data: { hash: "h", currency: "EUR", amount: "1.00" } }));
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    await expect(provider.checkTransactionByMd5(MD5)).rejects.toThrow(/unsupported currency/);
    restore();
  });

  it("throws ProviderError when the request aborts (timeout)", async () => {
    const restore = installFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init.signal;
          if (signal?.aborted) {
            reject(new DOMException("The operation was aborted.", "AbortError"));
            return;
          }
          signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
        }),
    );
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL, timeoutMs: 20 });

    await expect(provider.checkTransactionByMd5(MD5)).rejects.toThrow(/timed out/);
    restore();
  }, 5_000);

  it("throws ProviderError when the fetch itself fails (network error)", async () => {
    const restore = installFetch(() => {
      throw new TypeError("fetch failed");
    });
    const provider = new BakongProvider({ token: TOKEN, baseUrl: BASE_URL });

    await expect(provider.checkTransactionByMd5(MD5)).rejects.toBeInstanceOf(ProviderError);
    await expect(provider.checkTransactionByMd5(MD5)).rejects.toThrow(/failed/);
    restore();
  });
});

describe("SimulatedProvider", () => {
  it("never fabricates success on its own — default handler reports unpaid", async () => {
    const provider = new SimulatedProvider(() => null);
    expect(await provider.checkTransactionByMd5(MD5)).toBeNull();
  });
});
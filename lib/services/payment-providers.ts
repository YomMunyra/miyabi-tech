// Payment verification providers (KHQR-C).
//
// The verification boundary: `verifyPayment()` never talks to Bakong directly.
// It asks a `PaymentProvider` to check a stored QR md5 and compare the result
// against the order's frozen payment intent. The real `BakongProvider` hits
// the Bakong Open API; `SimulatedProvider` exists so tests and a local/dev
// `PAYMENT_MODE="simulated"` can exercise the verification flow without
// network access. Provider credentials never leave the server and never appear
// in error messages.

export type TransactionCurrency = "USD" | "KHR";

// Normalized result of a provider lookup, carrying exactly what verification
// needs. Payer/payee are informational identifiers returned by Bakong (the
// payer's and payee's Bakong account IDs) — stored on the Payment at verify
// time for auditability.
export type TransactionResult = {
  hash: string | null;
  amount: string;
  currency: TransactionCurrency;
  payer: string | null;
  payee: string | null;
};

export interface PaymentProvider {
  readonly name: string;
  // Returns the transaction for the given QR md5, or null when the provider
  // reports the transaction is not found / not yet paid. Throws ProviderError
  // when the lookup itself failed (timeout, network, non-2xx, malformed body) —
  // that is a verification failure, never an unpaid result.
  checkTransactionByMd5(md5: string): Promise<TransactionResult | null>;
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderError";
  }
}

// Deterministic, network-free provider for tests and for `PAYMENT_MODE=
// "simulated"`. The handler maps a query md5 to a transaction result (or null
// = unpaid). It is always injected by callers; it never fabricates success on
// its own (the default dev handler reports "unpaid" for everything).
export class SimulatedProvider implements PaymentProvider {
  readonly name = "simulated";

  constructor(
    private readonly handler: (md5: string) => Promise<TransactionResult | null> | TransactionResult | null,
  ) {}

  async checkTransactionByMd5(md5: string): Promise<TransactionResult | null> {
    return this.handler(md5);
  }
}

// Real Bakong Open API provider — `POST /v1/check_transaction_by_md5`.
//
// Credentials are injected from environment configuration at construction; the
// token is only ever used in the Authorization header and is never included in
// errors. A found transaction is returned as a normalized TransactionResult.
// Non-success response codes (`responseCode !== 0`), empty data, and any
// transport/parse failure map to either null (not found / unpaid) or a
// ProviderError (lookup failed) — never to a fabricated result.
export class BakongProvider implements PaymentProvider {
  readonly name = "bakong";
  readonly baseUrl: string;
  readonly timeoutMs: number;

  constructor(
    private readonly config: {
      token: string;
      baseUrl: string;
      timeoutMs?: number;
    },
  ) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.timeoutMs = config.timeoutMs ?? 10_000;
  }

  async checkTransactionByMd5(md5: string): Promise<TransactionResult | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/check_transaction_by_md5`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ md5 }),
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        throw new ProviderError(`Bakong API responded with HTTP ${response.status}.`);
      }

      const body: unknown = await response.json();
      const transaction = parseBakongTransaction(body);
      return transaction;
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new ProviderError("Bakong API request timed out.");
      }
      throw new ProviderError("Bakong API request failed.");
    } finally {
      clearTimeout(timer);
    }
  }
}

// Extracts a single transaction from a check_transaction_by_md5 envelope.
//
// Envelope shape (see Bakong Open API docs): { responseCode, responseMessage,
// data: { hash, fromAccountId, toAccountId, currency, amount, ... } }. Some
// endpoints return data as an array; the first successful row is used. A
// non-zero responseCode, an empty/missing data, or a row missing a required
// field produces a safe result: null when it simply means "not found", a
// ProviderError when the response is malformed and cannot be verified.
function parseBakongTransaction(body: unknown): TransactionResult | null {
  if (typeof body !== "object" || body === null) {
    throw new ProviderError("Bakong API returned an unexpected response.");
  }

  const envelope = body as Record<string, unknown>;
  if (typeof envelope.responseCode === "number" && envelope.responseCode !== 0) {
    return null;
  }
  if (typeof envelope.responseCode === "string" && envelope.responseCode !== "0") {
    return null;
  }

  let row: Record<string, unknown> | null = null;
  if (Array.isArray(envelope.data)) {
    row = (envelope.data as unknown[]).find((entry) => typeof entry === "object" && entry !== null) as Record<string, unknown> | null;
  } else if (typeof envelope.data === "object" && envelope.data !== null) {
    row = envelope.data as Record<string, unknown>;
  }
  if (!row) return null;

  const amount = row.amount;
  if (amount === null || amount === undefined) {
    throw new ProviderError("Bakong API returned a transaction without an amount.");
  }
  const amountString = String(amount);
  if (!/^[0-9]+(?:\.[0-9]+)?$/.test(amountString)) {
    throw new ProviderError("Bakong API returned a transaction with an invalid amount.");
  }
  const currency = String(row.currency ?? "").trim().toUpperCase();
  if (currency !== "USD" && currency !== "KHR") {
    throw new ProviderError("Bakong API returned a transaction with an unsupported currency.");
  }
  const hash = typeof row.hash === "string" && row.hash.length > 0 ? row.hash : null;

  return {
    hash,
    amount: amountString,
    currency,
    payer: (row.fromAccountName as string) || (row.fromAccountId as string) || null,
    payee: (row.toAccountName as string) || (row.toAccountId as string) || null,
  };
}
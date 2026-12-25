import { AppError } from "@elements/app";
import { createHmac, timingSafeEqual } from "node:crypto";
import config from "#config";

/*
 * How the store is paid through Stripe: Stripe Checkout in one-time payment
 * mode, with one line item for each line of the order, a shipping line and
 * a tax line, for a guest or a signed-in buyer. The orders package knows
 * nothing about Stripe. It calls three hooks, and setup/packages.ts passes
 * the three functions at the end of this file when the store has a Stripe
 * key: startPayment, confirmPayment and refundPayment.
 *
 * This file moves into @elements/billing-stripe as its order checkout.
 * Today that package's checkout sells one subscription price to a signed-in
 * user, so the store calls Stripe's API itself, with fetch, the way
 * billing-stripe does.
 *
 * With no STRIPE_SECRET_KEY, or with PAYMENT=test in the environment, the
 * store passes no payment hook, and the orders package pays with its own
 * test payment: on a development machine its test payment page records the
 * payment with no card, so a fresh clone places an order end to end with no
 * account anywhere, and on a deploy machine checkout refuses and no order
 * is paid. Nothing in this file is called then.
 */

const API = "https://api.stripe.com";
const API_VERSION = "2024-06-20";

/** Stripe's standard rate for a card payment: 2.9% and 30 cents. */
const STANDARD_FEE_RATE = 0.029;
const STANDARD_FEE_FIXED_CENTS = 30;

/** The vendor of every payment this file confirms, as an order stores it. */
export const STRIPE_VENDOR = "stripe";

/** One thing the buyer pays for. */
export interface PaymentLine {
  name: string;

  /** Under the name on Stripe's page, such as "5.5 qt / Moss". "" for none. */
  description: string;
  unitCents: number;
  quantity: number;
}

/** An order as the payment sees it. */
export interface PaymentOrder {
  id: string;
  number: number;

  /** The order's own secret, which opens its confirmation page. */
  token: string;
  email: string;
  currency: string;
  lines: PaymentLine[];
  shippingName: string;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
}

/** Where the payment page sends the buyer afterwards. */
export interface PaymentUrls {
  successUrl: string;
  cancelUrl: string;
}

/** What a payment vendor says about a payment. */
export interface PaymentResult {
  paid: boolean;
  vendorId: string;
  vendor: string;
  amountCents: number;
  feeCents: number;
  paidAt: Date;

  /** The order the payment was for, as the vendor recorded it. */
  orderId: string;

  /** The currency the vendor charged in, in capital letters, such as "USD". "" when the vendor named none. */
  currency: string;
}

/** What a payment vendor says about a refund. */
export interface PaymentRefund {
  vendorId: string;
  amountCents: number;
  feeRefundedCents: number;
}

/** A message a buyer or a merchant can read when the payment vendor refuses. */
export class PaymentError extends AppError {
  readonly safe = true;
  readonly statusCode = 502;
}

/**
 * Whether the store is paid through Stripe: it has a Stripe key, and was
 * not told to keep the test payment with PAYMENT=test. setup/packages.ts
 * passes the payment hooks only then.
 */
export function usesStripe(): boolean {
  return config.payment.mode !== "test" && config.payment.stripeSecretKey.trim() !== "";
}

/** What Stripe keeps of a card payment at its standard rate. */
export function standardFeeCents(amountCents: number): number {
  return Math.round(amountCents * STANDARD_FEE_RATE) + STANDARD_FEE_FIXED_CENTS;
}

/** The success address with the payment's reference added, as "&reference=...", which is the name the orders package reads. */
export function withReference(successUrl: string, reference: string): string {
  const joiner = successUrl.includes("?") ? "&" : "?";

  return `${successUrl}${joiner}reference=${reference}`;
}

function lineParams(params: Record<string, string>, at: number, line: PaymentLine, currency: string): void {
  const key = `line_items[${at}]`;

  params[`${key}[quantity]`] = String(line.quantity);
  params[`${key}[price_data][currency]`] = currency.toLowerCase();
  params[`${key}[price_data][unit_amount]`] = String(line.unitCents);
  params[`${key}[price_data][product_data][name]`] = line.name;

  if (line.description !== "") {
    params[`${key}[price_data][product_data][description]`] = line.description;
  }
}

/**
 * The form fields of a Stripe Checkout Session for an order. Prices are sent
 * inline, so the store's variants are not copied into Stripe as products.
 * Shipping and tax are lines of their own, because the store has already
 * worked them out and Stripe must charge exactly the order's total.
 */
export function checkoutSessionParams(order: PaymentOrder, urls: PaymentUrls): Record<string, string> {
  const params: Record<string, string> = {
    "mode": "payment",
    "client_reference_id": order.id,
    "customer_email": order.email,
    "success_url": withReference(urls.successUrl, "{CHECKOUT_SESSION_ID}"),
    "cancel_url": urls.cancelUrl,
    "metadata[orderId]": order.id,
    "metadata[orderNumber]": String(order.number),
    "payment_intent_data[metadata][orderId]": order.id,
    "payment_intent_data[description]": `${config.store.name} order #${order.number}`,
  };

  const lines = [...order.lines];

  if (order.shippingCents > 0) {
    lines.push({ name: `Shipping: ${order.shippingName}`, description: "", unitCents: order.shippingCents, quantity: 1 });
  }

  if (order.taxCents > 0) {
    lines.push({ name: "Sales tax", description: "", unitCents: order.taxCents, quantity: 1 });
  }

  lines.forEach((line, at) => lineParams(params, at, line, order.currency));

  return params;
}

function encode(params: Record<string, string>): string {
  return Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
}

/* One call to Stripe's API. A refusal is thrown with Stripe's own message. */
async function stripe<T>(method: "GET" | "POST", path: string, params: Record<string, string> = {}): Promise<T> {
  const encoded = encode(params);
  const isGet = method === "GET";
  const url = isGet && encoded !== "" ? `${API}${path}?${encoded}` : `${API}${path}`;

  const headers: Record<string, string> = {
    "Authorization": `Bearer ${config.payment.stripeSecretKey}`,
    "Stripe-Version": API_VERSION,
  };

  if (!isGet) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
  }

  const response = await fetch(url, { method, headers, body: isGet ? undefined : encoded });
  const body = await response.json() as T & { error?: { message?: string } };

  if (!response.ok) {
    throw new PaymentError(`Stripe refused the request: ${body.error?.message ?? response.statusText}`);
  }

  return body;
}

/** The parts of a Stripe Checkout Session the store reads. */
export interface StripeSession {
  id: string;
  url?: string | null;
  payment_status: string;
  amount_total: number | null;

  /** The currency the session charged in, in lower case, such as "usd". */
  currency?: string | null;
  client_reference_id: string | null;
  created: number;
  payment_intent?: string | StripePaymentIntent | null;
}

interface StripePaymentIntent {
  id: string;
  latest_charge?: string | StripeCharge | null;
}

interface StripeCharge {
  id: string;
  balance_transaction?: string | { fee: number } | null;
}

/* The fee on a session's charge. Stripe may not have settled the charge when
   the buyer returns, and then the fee is its standard rate, which is what a
   sandbox account charges. */
function feeOf(session: StripeSession): number {
  const intent = session.payment_intent;
  const charge = typeof intent === "object" && intent ? intent.latest_charge : null;
  const settled = typeof charge === "object" && charge ? charge.balance_transaction : null;

  if (typeof settled === "object" && settled) {
    return settled.fee;
  }

  return standardFeeCents(session.amount_total ?? 0);
}

/** What a Stripe Checkout Session says about its payment. */
export function resultOfSession(session: StripeSession): PaymentResult {
  return {
    paid: session.payment_status === "paid",
    vendorId: session.id,
    vendor: STRIPE_VENDOR,
    amountCents: session.amount_total ?? 0,
    feeCents: session.payment_status === "paid" ? feeOf(session) : 0,
    paidAt: new Date(session.created * 1000),
    orderId: session.client_reference_id ?? "",
    currency: typeof session.currency === "string" ? session.currency.toUpperCase() : "",
  };
}

/**
 * What a Stripe Checkout Session says about the payment of one order. The
 * order is paid only when Stripe says the session is paid, the session was
 * made for this order, and it took the order's stored total in the order's
 * currency. A paid session for another order, another amount or another
 * currency pays nothing here. The answer carries the session's own order,
 * amount and currency, and the orders package compares the three with the
 * stored order again before it records a payment.
 */
export function resultForOrder(session: StripeSession, order: PaymentOrder): PaymentResult {
  const result = resultOfSession(session);
  const sameOrder = result.orderId === order.id;
  const sameAmount = session.amount_total === order.totalCents;
  const sameCurrency = typeof session.currency === "string" && session.currency.toLowerCase() === order.currency.toLowerCase();

  return { ...result, paid: result.paid && sameOrder && sameAmount && sameCurrency };
}

/**
 * Starts the payment of an order and returns the address to send the buyer
 * to: a new Stripe Checkout Session.
 *
 * @server
 */
export async function startPayment(order: PaymentOrder, urls: PaymentUrls): Promise<{ url: string }> {
  const session = await stripe<StripeSession>("POST", "/v1/checkout/sessions", checkoutSessionParams(order, urls));

  if (!session.url) {
    throw new PaymentError("Stripe returned a checkout session with no address.");
  }

  return { url: session.url };
}

/**
 * Asks Stripe whether a payment went through. The reference is the id of a
 * Checkout Session, and the session pays the order only when it was made
 * for this order and took the order's stored total in its currency
 * (resultForOrder). Any other reference is one Stripe does not know, and
 * Stripe's refusal is thrown, so nothing is paid.
 *
 * @server
 */
export async function confirmPayment(reference: string, order: PaymentOrder): Promise<PaymentResult> {
  const session = await stripe<StripeSession>("GET", `/v1/checkout/sessions/${encodeURIComponent(reference)}`, {
    "expand[0]": "payment_intent.latest_charge.balance_transaction",
  });

  return resultForOrder(session, order);
}

/**
 * Sends money back to the buyer through Stripe. The reference is the id of
 * the Checkout Session the payment was recorded with.
 *
 * @server
 */
export async function refundPayment(reference: string, amountCents: number): Promise<PaymentRefund> {
  const session = await stripe<StripeSession>("GET", `/v1/checkout/sessions/${encodeURIComponent(reference)}`);
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;

  if (!intent) {
    throw new PaymentError("Stripe has no payment for this order to refund.");
  }

  const refund = await stripe<{ id: string; amount: number }>("POST", "/v1/refunds", {
    payment_intent: intent,
    amount: String(amountCents),
  });

  // Stripe keeps its fee when a payment is refunded.
  return { vendorId: refund.id, amountCents: refund.amount, feeRefundedCents: 0 };
}

/* Stripe signs a webhook with HMAC-SHA256 over "<seconds>.<body>". A
   signature older than five minutes is refused, so a recorded request
   cannot be sent again later. */
const TOLERANCE_SECONDS = 300;

/**
 * True for a webhook secret that is set: not missing, not empty and not
 * only spaces. The webhook route does not exist without one.
 */
export function hasWebhookSecret(secret: string | undefined | null): secret is string {
  return typeof secret === "string" && secret.trim() !== "";
}

/**
 * True when a webhook's Stripe-Signature header was made with the secret.
 * With no secret set it is false before any signature is computed.
 *
 * @server
 */
export function verifyWebhook(
  payload: Buffer | string,
  header: string | undefined,
  secret: string | undefined | null,
  now: Date = new Date(),
): boolean {
  if (!header || !hasWebhookSecret(secret)) {
    return false;
  }

  let seconds = "";
  const signatures: string[] = [];

  for (const part of header.split(",")) {
    const at = part.indexOf("=");
    const name = part.slice(0, at).trim();
    const value = part.slice(at + 1).trim();

    if (name === "t") {
      seconds = value;
    }

    if (name === "v1") {
      signatures.push(value);
    }
  }

  const sentAt = Number(seconds);

  if (seconds === "" || !Number.isFinite(sentAt)) {
    return false;
  }

  if (Math.abs(now.getTime() / 1000 - sentAt) > TOLERANCE_SECONDS) {
    return false;
  }

  const expected = createHmac("sha256", secret).update(`${seconds}.`).update(payload).digest();

  return signatures.some((signature) => {
    const given = Buffer.from(signature, "hex");

    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

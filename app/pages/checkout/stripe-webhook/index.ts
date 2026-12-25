import { NotFoundError, Request, Response } from "@elements/app";
import * as storeOrders from "@elements/store-orders";
import config from "#config";
import { confirmPayment, hasWebhookSecret, usesStripe, verifyWebhook } from "#app/shared/payment";
import type { StripeSession } from "#app/shared/payment";
import { paymentOrderOf } from "#app/shared/wiring";

/** The part of a Stripe event the store reads. */
interface StripeEvent {
  type: string;
  data: { object: StripeSession };
}

/* The events that say a Checkout Session was paid. */
const PAID_EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];

/*
 * Stripe posts here when a Checkout Session is paid, which records the
 * order as paid even when the shopper closes the tab before coming back.
 * The request is trusted by its signature, not by a session. The session
 * is read from Stripe again rather than taken from the body, so the fee is
 * the settled one, and recording the same payment twice changes nothing.
 * A local demo has no public address for Stripe to reach, so there the
 * return page does the same work. With no STRIPE_WEBHOOK_SECRET, or one
 * that is only spaces, and in a store that is not paid through Stripe, the
 * route does not exist. The payment is recorded only when the session is
 * paid and is for this order, its stored total and its currency
 * (resultForOrder in app/shared/payment.ts).
 */
export default async function route(req: Request, res: Response) {
  const secret: string = config.payment.stripeWebhookSecret;

  if (!usesStripe() || !hasWebhookSecret(secret) || req.method !== "POST") {
    throw new NotFoundError();
  }

  const body = req.bytes();
  const signature = req.headers["stripe-signature"];

  if (!verifyWebhook(body, typeof signature === "string" ? signature : undefined, secret)) {
    res.status(400).send("invalid signature");

    return;
  }

  const event = JSON.parse(body.toString("utf8")) as StripeEvent;
  const orderId = event.data.object.client_reference_id;

  if (!PAID_EVENTS.includes(event.type) || !orderId) {
    res.status(200).send("ignored");

    return;
  }

  const order = storeOrders.findOrder(orderId);
  const paid = await confirmPayment(event.data.object.id, paymentOrderOf(order));

  if (paid.paid) {
    storeOrders.recordPayment(order.id, paid);
  }

  res.status(200).send("ok");
}

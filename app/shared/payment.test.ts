import { Request, Response, test, equal, assert } from "@elements/app";
import { createHmac } from "node:crypto";
import config from "#config";
import * as storeCart from "@elements/store-cart";
import * as storeCatalog from "@elements/store-catalog";
import { ProductStatus } from "@elements/store-catalog/models";
import * as storeInventory from "@elements/store-inventory";
import * as storeOrders from "@elements/store-orders";
import { PaymentMode, PaymentStatus } from "@elements/store-orders/models";
import type { Order } from "@elements/store-orders/models";
import loadReturn from "@elements/store-orders/pages/checkout-return";
import loadTestPayment from "@elements/store-orders/pages/test-payment";
import { ensureRates } from "#app/demo/data";
import { orderHooks } from "../../setup/packages";
import { ensureBooks } from "./books/seed";
import {
  PaymentOrder,
  StripeSession,
  checkoutSessionParams,
  hasWebhookSecret,
  resultForOrder,
  resultOfSession,
  standardFeeCents,
  verifyWebhook,
  withReference,
} from "./payment";
import { paymentHooks } from "./wiring";

const ORDER: PaymentOrder = {
  id: "0199aaaa-0000-7000-8000-000000000001",
  number: 1042,
  token: "tok_abc",
  email: "nora@fernside.test",
  currency: "USD",
  lines: [
    { name: "Round Dutch Oven", description: "5.5 qt / Moss", unitCents: 32000, quantity: 1 },
    { name: "Tea Towels, Set of 2", description: "Flax", unitCents: 3200, quantity: 2 },
  ],
  shippingName: "Standard",
  shippingCents: 900,
  taxCents: 2784,
  totalCents: 42084,
};

const RESPONSE = {} as unknown as Response;

/* A request with the params and the query a page's load function reads. */
function request(params: Record<string, string>, query: Record<string, string> = {}): Request {
  return { params, query, headers: {} } as unknown as Request;
}

/*
 * Runs a call as a deploy machine, which Elements marks in the environment,
 * or as a development machine, and puts the mark back as it was. So a test
 * asserts both on any machine.
 */
async function onMachine(deploy: boolean, call: () => Promise<void>): Promise<void> {
  const before = process.env.ELEMENTS_DEPLOY_MACHINE;

  if (deploy) {
    process.env.ELEMENTS_DEPLOY_MACHINE = "1";
  } else {
    delete process.env.ELEMENTS_DEPLOY_MACHINE;
  }

  try {
    await call();
  } finally {
    if (before === undefined) {
      delete process.env.ELEMENTS_DEPLOY_MACHINE;
    } else {
      process.env.ELEMENTS_DEPLOY_MACHINE = before;
    }
  }
}

/*
 * Runs a call in a store that has a Stripe key, or in one that has none:
 * the orders package is given the hooks setup/packages.ts gives it for that
 * store, and the store's own hooks afterwards. So a test asserts both on
 * any machine, with a Stripe key in its environment or with none.
 */
async function inStore(stripe: boolean, call: () => Promise<void>): Promise<void> {
  storeOrders.configure(config.storeOrders, orderHooks(stripe));

  try {
    await call();
  } finally {
    storeOrders.configure(config.storeOrders, orderHooks());
  }
}

/* The addresses Stripe was asked for while a call ran. */
let asked: string[] = [];

/*
 * Runs a call with Stripe's API answering every request with one recorded
 * Checkout Session, or refusing every request when the session is null. No
 * request leaves the machine.
 */
async function withStripeAnswering(session: StripeSession | null, call: () => Promise<void>): Promise<void> {
  const real = globalThis.fetch;

  asked = [];

  globalThis.fetch = (async (url: unknown) => {
    asked.push(String(url));

    return {
      ok: session !== null,
      statusText: "Not Found",
      json: async () => session ?? { error: { message: "No such checkout.session" } },
    };
  }) as unknown as typeof fetch;

  try {
    await call();
  } finally {
    globalThis.fetch = real;
  }
}

/* The name of the error a call throws, or "" when it throws none. */
async function thrownBy(call: () => Promise<unknown>): Promise<string> {
  try {
    await call();
  } catch (error) {
    return (error as Error).name || (error as Error).constructor.name;
  }

  return "";
}

/* The variant of the last order placePendingOrder placed. */
let variantId = "";

/* Puts a $40 trivet on sale with five on the shelf. */
function stockTrivet(): void {
  ensureBooks();
  ensureRates();

  const product = storeCatalog.saveProduct({
    title: "Payment Test Trivet",
    handle: "payment-test-trivet",
    status: ProductStatus.Active,
    priceCents: 4000,
    sku: "PAYMENT-TEST-TRIVET",
  });

  variantId = storeCatalog.listVariants(product.id)[0].id;
  storeInventory.receive(variantId, 5);
}

/*
 * Places an order for one trivet through the orders package, as a guest
 * does at checkout. The order is in the database and is not paid. Five
 * trivets are on the shelf, and the order holds one.
 */
function placePendingOrder(cartToken: string | null = null): Order {
  if (cartToken === null) {
    stockTrivet();
  }

  const rate = storeOrders.listShippingRates().find((each) => each.name === "Standard");

  return storeOrders.placeOrder({
    userId: null,
    email: "buyer@example.test",
    shipping: {
      name: "Sam Buyer",
      line1: "12 Alder Street",
      city: "Oakland",
      region: "CA",
      postalCode: "94609",
      country: "US",
    },
    shippingRateId: rate?.id as string,
    lines: [
      {
        variantId,
        title: "Payment Test Trivet",
        variantTitle: "",
        sku: "PAYMENT-TEST-TRIVET",
        unitPriceCents: 4000,
        quantity: 1,
      },
    ],
    cartToken,
  });
}

/* A Checkout Session as Stripe records one that was paid for an order. */
function paidSessionFor(order: Order): StripeSession {
  return {
    id: "cs_test_recorded",
    payment_status: "paid",
    amount_total: order.totalCents,
    currency: order.currency.toLowerCase(),
    client_reference_id: order.id,
    created: 1798000000,
    payment_intent: "pi_recorded",
  };
}

/* The stored order's payment status, how much of it is paid, and how many trivets are on hand. */
function stateOf(order: Order): { status: PaymentStatus; paidAt: Date | null; onHand: number; available: number } {
  const stored = storeOrders.findOrder(order.id);

  return {
    status: stored.paymentStatus,
    paidAt: stored.paidAt,
    onHand: storeInventory.onHand([variantId])[variantId],
    available: storeInventory.available([variantId])[variantId],
  };
}

/* An order that is placed and not paid: one trivet of the five is held. */
const UNPAID = { status: PaymentStatus.Pending, paidAt: null, onHand: 5, available: 4 };

/* The references a person might put in the return page's address to get an order marked paid. */
function guesses(order: Order): string[] {
  return [`test_${order.id}`, `test_${order.token}`, order.id, order.token, "test", "paid", "cs_test_recorded"];
}

const URLS = {
  successUrl: "http://localhost:4200/checkout/return?order=tok_abc",
  cancelUrl: "http://localhost:4200/checkout?canceled=tok_abc",
};

/* The amounts of every line item of a session's form fields, in cents. */
function chargedCents(params: Record<string, string>): number {
  let total = 0;

  for (let at = 0; `line_items[${at}][quantity]` in params; at += 1) {
    const quantity = Number(params[`line_items[${at}][quantity]`]);
    const unit = Number(params[`line_items[${at}][price_data][unit_amount]`]);

    total += quantity * unit;
  }

  return total;
}

test("payment", () => {
  test("a checkout session charges the order's lines, shipping and tax, which come to its total", () => {
    const params = checkoutSessionParams(ORDER, URLS);

    equal(params["mode"], "payment");
    equal(params["client_reference_id"], ORDER.id);
    equal(params["customer_email"], "nora@fernside.test");
    equal(params["line_items[0][price_data][product_data][name]"], "Round Dutch Oven");
    equal(params["line_items[0][price_data][product_data][description]"], "5.5 qt / Moss");
    equal(params["line_items[0][price_data][unit_amount]"], "32000");
    equal(params["line_items[1][quantity]"], "2");
    equal(params["line_items[2][price_data][product_data][name]"], "Shipping: Standard");
    equal(params["line_items[3][price_data][product_data][name]"], "Sales tax");
    equal(params["line_items[3][price_data][currency]"], "usd");
    equal(chargedCents(params), ORDER.totalCents);
  });

  test("an order with no shipping charge and no tax has only its own lines", () => {
    const params = checkoutSessionParams({ ...ORDER, shippingCents: 0, taxCents: 0, totalCents: 38400 }, URLS);

    equal("line_items[2][quantity]" in params, false);
    equal(chargedCents(params), 38400);
  });

  test("the success address asks stripe to add the session's id", () => {
    const params = checkoutSessionParams(ORDER, URLS);

    equal(params["success_url"], `${URLS.successUrl}&reference={CHECKOUT_SESSION_ID}`);
    equal(withReference("http://x/return", "abc"), "http://x/return?reference=abc");
  });

  test("a paid session becomes a paid result with the fee stripe took", () => {
    const session: StripeSession = {
      id: "cs_test_1",
      payment_status: "paid",
      amount_total: 42084,
      currency: "usd",
      client_reference_id: ORDER.id,
      created: 1798000000,
      payment_intent: { id: "pi_1", latest_charge: { id: "ch_1", balance_transaction: { fee: 1250 } } },
    };

    const result = resultOfSession(session);

    equal(result.paid, true);
    equal(result.vendor, "stripe");
    equal(result.vendorId, "cs_test_1");
    equal(result.amountCents, 42084);
    equal(result.feeCents, 1250);
    equal(result.orderId, ORDER.id);
    equal(result.currency, "USD");
  });

  test("a paid session stripe has not settled yet takes the standard rate as its fee", () => {
    const result = resultOfSession({
      id: "cs_test_2",
      payment_status: "paid",
      amount_total: 10000,
      client_reference_id: ORDER.id,
      created: 1798000000,
      payment_intent: "pi_2",
    });

    equal(result.feeCents, 320);
    equal(standardFeeCents(10000), 320);
    equal(result.currency, "");
  });

  test("an unpaid session is not paid and has no fee", () => {
    const result = resultOfSession({
      id: "cs_test_3",
      payment_status: "unpaid",
      amount_total: 10000,
      client_reference_id: ORDER.id,
      created: 1798000000,
    });

    equal(result.paid, false);
    equal(result.feeCents, 0);
  });

  test("a paid session pays an order only when it took the order's stored total in the order's currency", () => {
    // A session as Stripe records one that was paid for this order.
    const session: StripeSession = {
      id: "cs_test_4",
      payment_status: "paid",
      amount_total: 42084,
      currency: "usd",
      client_reference_id: ORDER.id,
      created: 1798000000,
      payment_intent: "pi_4",
    };

    equal(resultForOrder(session, ORDER).paid, true);

    // The same paid session, recorded with another amount: one dollar, one cent more, and none.
    equal(resultForOrder({ ...session, amount_total: 100 }, ORDER).paid, false);
    equal(resultForOrder({ ...session, amount_total: 42085 }, ORDER).paid, false);
    equal(resultForOrder({ ...session, amount_total: null }, ORDER).paid, false);

    // The order's total in another currency, and in none.
    equal(resultForOrder({ ...session, currency: "jpy" }, ORDER).paid, false);
    equal(resultForOrder({ ...session, currency: null }, ORDER).paid, false);
    equal(resultForOrder({ ...session, currency: undefined }, ORDER).paid, false);

    // Another order's session, and a session that is not paid.
    equal(resultForOrder({ ...session, client_reference_id: "0199aaaa-0000-7000-8000-000000000002" }, ORDER).paid, false);
    equal(resultForOrder({ ...session, payment_status: "unpaid" }, ORDER).paid, false);

    // The answer still carries what Stripe took, for the merchant to read
    // and for the orders package to compare with the order again.
    equal(resultForOrder({ ...session, amount_total: 100 }, ORDER).amountCents, 100);
    equal(resultForOrder({ ...session, currency: "jpy" }, ORDER).currency, "JPY");
  });

  test("the store passes the three payment hooks with a Stripe key, and none without one", () => {
    equal(Object.keys(paymentHooks(true)).sort(), ["confirmPayment", "refundPayment", "startPayment"]);
    equal(Object.keys(paymentHooks(false)), []);

    const without = orderHooks(false);

    equal(without.startPayment, undefined);
    equal(without.confirmPayment, undefined);
    equal(without.refundPayment, undefined);
    equal(typeof without.onPaid, "function");
    equal(typeof orderHooks(true).confirmPayment, "function");
  });

  /*
   * The tests below place an order in the database and pay it, or try to,
   * through the orders package. Whether the store has a Stripe key and
   * whether the machine is a deploy machine are both arguments, so each
   * test asserts the same on any machine.
   */

  test("on a deploy machine with no Stripe key, no path marks an order paid", async () => {
    const order = placePendingOrder();
    const none = PaymentMode.None;

    // The package's functions, told the mode, with the hooks the store has
    // on this machine, whichever they are.
    equal(await thrownBy(async () => storeOrders.beginPayment(order.id, none)), "NoPaymentProviderError");
    equal(await thrownBy(async () => storeOrders.recordTestPayment(order.token, none)), "NoPaymentProviderError");

    for (const reference of guesses(order)) {
      equal(storeOrders.confirmReturn(order.token, reference, none).paymentStatus, PaymentStatus.Pending, reference);
    }

    equal(stateOf(order), UNPAID);

    // The store as it is set up with no Stripe key, on a machine marked as
    // a deploy machine: the package works the mode out itself.
    await inStore(false, async () => {
      await onMachine(true, async () => {
        await withStripeAnswering(paidSessionFor(order), async () => {
          equal(storeOrders.testPaymentOpen(), false);
          equal(await thrownBy(async () => storeOrders.beginPayment(order.id)), "NoPaymentProviderError");
          equal(await thrownBy(async () => storeOrders.recordTestPayment(order.token)), "NoPaymentProviderError");

          // The test payment page is a 404, and the page a payment returns
          // to confirms nothing, whatever reference its address carries.
          const page = await thrownBy(async () => loadTestPayment(request({ token: order.token }), RESPONSE));

          equal(page, "NotFoundError");

          for (const reference of guesses(order)) {
            equal(storeOrders.confirmReturn(order.token, reference).paymentStatus, PaymentStatus.Pending, reference);
            equal(loadReturn(request({}, { order: order.token, reference }), RESPONSE).confirmed, false, reference);
          }

          // Stripe was never asked: a recorded paid session pays nothing here.
          equal(asked, []);
        });
      });
    });

    equal(stateOf(order), UNPAID);
  });

  test("with a Stripe key, a paid session for another amount, another currency or another order pays nothing", async () => {
    const order = placePendingOrder();
    const session = paidSessionFor(order);

    const others: [string, StripeSession][] = [
      ["one dollar", { ...session, amount_total: 100 }],
      ["one cent short", { ...session, amount_total: order.totalCents - 1 }],
      ["one cent over", { ...session, amount_total: order.totalCents + 1 }],
      ["no amount", { ...session, amount_total: null }],
      ["another currency", { ...session, currency: "jpy" }],
      ["no currency", { ...session, currency: null }],
      ["another order", { ...session, client_reference_id: "0199aaaa-0000-7000-8000-000000000002" }],
      ["no order", { ...session, client_reference_id: null }],
      ["not paid", { ...session, payment_status: "unpaid" }],
    ];

    await inStore(true, async () => {
      for (const deploy of [false, true]) {
        await onMachine(deploy, async () => {
          for (const [name, other] of others) {
            await withStripeAnswering(other, async () => {
              equal(storeOrders.confirmReturn(order.token, other.id).paymentStatus, PaymentStatus.Pending, name);
              equal(loadReturn(request({}, { order: order.token, reference: other.id }), RESPONSE).confirmed, false, name);
              equal(asked.length, 2, name);
            });
          }

          // A reference Stripe does not know, such as a test payment's.
          await withStripeAnswering(null, async () => {
            for (const reference of guesses(order)) {
              await thrownBy(async () => storeOrders.confirmReturn(order.token, reference));
              equal(loadReturn(request({}, { order: order.token, reference }), RESPONSE).confirmed, false, reference);
            }
          });

          // The test payment is closed in a store with a Stripe key.
          equal(storeOrders.testPaymentOpen(), false);
          equal(await thrownBy(async () => storeOrders.recordTestPayment(order.token)), "ForbiddenError");
          equal(await thrownBy(async () => loadTestPayment(request({ token: order.token }), RESPONSE)), "NotFoundError");
          equal(stateOf(order), UNPAID);
        });
      }
    });
  });

  test("with a Stripe key, the order's own paid session pays it once, with Stripe as its vendor", async () => {
    const order = placePendingOrder();
    const session = paidSessionFor(order);

    await inStore(true, async () => {
      await withStripeAnswering(session, async () => {
        const paid = storeOrders.confirmReturn(order.token, session.id);

        equal(paid.paymentStatus, PaymentStatus.Paid);
        equal(paid.paidCents, order.totalCents);
        equal(paid.vendor, "stripe");
        equal(paid.vendorId, session.id);
        equal(paid.processorFeeCents, standardFeeCents(order.totalCents));

        // The return page, opened again, finds the order paid and asks Stripe nothing more.
        equal(loadReturn(request({}, { order: order.token, reference: session.id }), RESPONSE).confirmed, true);
        equal(asked.length, 1);
      });
    });

    // The trivet the order held is sold.
    equal(stateOf(order).onHand, 4);
    equal(stateOf(order).available, 4);
  });

  test("on a development machine with no Stripe key, the test payment pays the order", async () => {
    const order = placePendingOrder();

    await inStore(false, async () => {
      await onMachine(false, async () => {
        equal(storeOrders.testPaymentOpen(), true);

        // Checkout is given no address of a vendor, so it opens the test payment page.
        equal(storeOrders.beginPayment(order.id), { url: null, token: order.token });

        const page = loadTestPayment(request({ token: order.token }), RESPONSE);

        equal(page.number, order.number);
        equal(page.totalCents, order.totalCents);
        equal(page.paid, false);

        // No address pays the order: only the page's Pay button does.
        for (const reference of guesses(order)) {
          equal(loadReturn(request({}, { order: order.token, reference }), RESPONSE).confirmed, false, reference);
        }

        equal(stateOf(order), UNPAID);

        // Pay, which is the package's rpc function checkoutPayTest, records
        // the payment through recordTestPayment.
        const paid = storeOrders.recordTestPayment(order.token);

        equal(paid.paymentStatus, PaymentStatus.Paid);
        equal(paid.paidCents, order.totalCents);
        equal(paid.vendor, "test");

        // A second press records nothing more, and the page Pay leads to finds the order paid.
        storeOrders.recordTestPayment(order.token);

        equal(loadReturn(request({}, { order: order.token }), RESPONSE).confirmed, true);
        equal(loadTestPayment(request({ token: order.token }), RESPONSE).paid, true);
      });
    });

    equal(stateOf(order).onHand, 4);
    equal(stateOf(order).available, 4);
  });

  test("a paid order marks the cart it was placed from ordered, and opening a page marks nothing", async () => {
    stockTrivet();

    const cart = storeCart.addLine(null, variantId, 1);
    const order = placePendingOrder(cart.token);

    // The order is placed and not paid: the cart still holds its line.
    equal(storeCart.readCart(cart.token).lines.map((line) => line.variantId), [variantId]);

    await inStore(false, async () => {
      await onMachine(false, async () => {
        // Opening the pages of an unpaid order changes no cart.
        loadTestPayment(request({ token: order.token }), RESPONSE);
        loadReturn(request({}, { order: order.token }), RESPONSE);

        equal(storeCart.readCart(cart.token).lines.length, 1);

        storeOrders.recordTestPayment(order.token);
      });
    });

    // The payment was recorded, so the shopper's next read is an empty cart.
    equal(storeCart.readCart(cart.token).lines, []);
    equal(storeCart.readCart(cart.token).id, null);
  });

  test("a webhook is accepted with the secret's signature and refused with another or an old one", () => {
    const secret = "whsec_test";
    const body = '{"type":"checkout.session.completed"}';
    const now = new Date("2026-12-22T12:00:00Z");
    const seconds = String(now.getTime() / 1000);
    const signature = createHmac("sha256", secret).update(`${seconds}.`).update(body).digest("hex");
    const header = `t=${seconds},v1=${signature}`;

    assert(verifyWebhook(body, header, secret, now));
    equal(verifyWebhook(body, header, "whsec_other", now), false);
    equal(verifyWebhook(`${body} `, header, secret, now), false);
    equal(verifyWebhook(body, header, secret, new Date("2026-12-22T12:10:00Z")), false);
    equal(verifyWebhook(body, undefined, secret, now), false);
  });

  test("a webhook is refused when the secret is missing, empty or only spaces, even with that secret's signature", () => {
    const body = '{"type":"checkout.session.completed"}';
    const now = new Date("2026-12-22T12:00:00Z");
    const seconds = String(now.getTime() / 1000);

    for (const secret of ["", "   ", "\t\n"]) {
      const signature = createHmac("sha256", secret).update(`${seconds}.`).update(body).digest("hex");

      equal(hasWebhookSecret(secret), false);
      equal(verifyWebhook(body, `t=${seconds},v1=${signature}`, secret, now), false);
    }

    equal(hasWebhookSecret(undefined), false);
    equal(hasWebhookSecret(null), false);
    equal(verifyWebhook(body, `t=${seconds},v1=00`, undefined, now), false);
    equal(hasWebhookSecret("whsec_test"), true);
  });
});

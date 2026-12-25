import { Request, Response, test, equal, throws } from "@elements/app";
import { randomUUID } from "node:crypto";
import * as auth from "@elements/auth";
import * as authPassword from "@elements/auth-password";
import * as storeCatalog from "@elements/store-catalog";
import { ProductStatus } from "@elements/store-catalog/models";
import * as storeInventory from "@elements/store-inventory";
import * as storeOrders from "@elements/store-orders";
import type { Order } from "@elements/store-orders/models";
import loadOrder from "@elements/store-orders/pages/account-order";
import loadOrders from "@elements/store-orders/pages/account-orders";
import loadCheckout from "@elements/store-orders/pages/checkout";
import loadConfirmation from "@elements/store-orders/pages/confirmation";
import { demoPaymentOf, ensureRates } from "#app/demo/data";
import { ensureBooks } from "#app/shared/books/seed";
import { loadAccount } from "./home/account";

/*
 * Whose orders an account shows. Signing up proves nothing about who owns
 * an email address, so an account shows the orders placed while signed in
 * to it and no others. An order placed as a guest is opened with the link
 * in its confirmation email, by the guest and by nobody else.
 */

const ADDRESS = {
  name: "Gale Guest",
  line1: "48 Juniper Lane",
  city: "Oakland",
  region: "CA",
  postalCode: "94609",
  country: "US",
};

const RESPONSE = {} as unknown as Response;

/* An email address no other test has used. */
function freshEmail(): string {
  return `guest-${randomUUID()}@example.test`;
}

/* A request with the params a load function reads, and no cookie. */
function request(params: Record<string, string> = {}): Request {
  return { params, query: {}, headers: {} } as unknown as Request;
}

/* A product with one variant at $40 and five on the shelf. Returns the variant's id. */
function stockedVariant(): string {
  ensureBooks();
  ensureRates();

  const product = storeCatalog.saveProduct({
    title: "Test Trivet",
    // A handle and a SKU no other test file writes: both are unique columns.
    handle: "guest-orders-test-trivet",
    status: ProductStatus.Active,
    priceCents: 4000,
    sku: "GUEST-ORDERS-TEST-TRIVET",
  });

  const variantId = storeCatalog.listVariants(product.id)[0].id;

  storeInventory.receive(variantId, 5);

  return variantId;
}

/* A paid order of one trivet, placed by a guest or by a user. */
function paidOrder(variantId: string, email: string, userId: string | null): Order {
  const rate = storeOrders.listShippingRates().find((each) => each.name === "Standard");

  const order = storeOrders.placeOrder({
    userId,
    email,
    shipping: ADDRESS,
    shippingRateId: rate?.id as string,
    lines: [
      {
        variantId,
        title: "Test Trivet",
        variantTitle: "",
        sku: "GUEST-ORDERS-TEST-TRIVET",
        unitPriceCents: 4000,
        quantity: 1,
      },
    ],
  });

  return storeOrders.recordPayment(order.id, demoPaymentOf(order), undefined, { notify: false });
}

/* Signs up with an email address, as the sign-up page does, and signs in. */
function signUpWith(email: string): string {
  const user = authPassword.signUp({ email, name: "New Account", password: "a long enough password" });

  auth.signIn(user.id);

  return user.id;
}

test("guest orders and accounts", () => {
  test("an account made with a guest's email address shows none of the guest's orders", () => {
    const email = freshEmail();
    const order = paidOrder(stockedVariant(), email, null);

    signUpWith(email.toUpperCase());

    const account = loadAccount();

    equal(account.orderCount, 0);
    equal(account.orders, []);

    const list = loadOrders(request(), RESPONSE);

    equal(list.total, 0);
    equal(list.orders, []);

    const error = throws(() => loadOrder(request({ number: String(order.number) }), RESPONSE)) as Error & {
      statusCode?: number;
    };

    equal(error.statusCode, 404);
    equal(storeOrders.findOrder(order.id).userId, null);
  });

  test("the checkout of that account starts with an empty address, not the guest's", () => {
    const email = freshEmail();

    paidOrder(stockedVariant(), email, null);
    signUpWith(email);
    loadAccount();

    const form =loadCheckout(request(), RESPONSE).form;

    equal(form.email, email);
    equal(form.name, "");
    equal(form.line1, "");
    equal(form.city, "");
    equal(form.postalCode, "");
  });

  test("the guest's link still opens the order, signed out and signed in to that account", () => {
    const email = freshEmail();
    const order = paidOrder(stockedVariant(), email, null);

    auth.signOut();

    equal(loadConfirmation(request({ token: order.token }), RESPONSE).order.number, order.number);

    signUpWith(email);
    loadAccount();

    equal(loadConfirmation(request({ token: order.token }), RESPONSE).order.number, order.number);
  });

  test("a signed-in shopper's order list and order page hold only their own orders", () => {
    const variantId = stockedVariant();
    const otherId = signUpWith(freshEmail());
    const others = paidOrder(variantId, freshEmail(), otherId);
    const guests = paidOrder(variantId, freshEmail(), null);

    auth.signOut();

    const email = freshEmail();
    const userId = signUpWith(email);
    const own = paidOrder(variantId, email, userId);

    // The shopper holds no role: only the action for one's own orders is theirs.
    equal(auth.requireUser().roles, []);

    const list = loadOrders(request(), RESPONSE);

    equal(list.total, 1);
    equal(list.orders.map((each) => each.number), [own.number]);
    equal(loadAccount().orders.map((each) => each.number), [own.number]);
    equal(loadOrder(request({ number: String(own.number) }), RESPONSE).order.number, own.number);

    // Another account's order and a guest's order are not found by their numbers.
    for (const order of [others, guests]) {
      const error = throws(() => loadOrder(request({ number: String(order.number) }), RESPONSE)) as Error & {
        statusCode?: number;
      };

      equal(error.statusCode, 404, `order ${order.number}`);
    }

    // Nothing the two pages were sent carries another order's number, email or token.
    const sent = JSON.stringify([list, loadAccount(), loadOrder(request({ number: String(own.number) }), RESPONSE)]);

    for (const order of [others, guests]) {
      equal(sent.includes(order.token), false);
      equal(sent.includes(order.email), false);
      equal(sent.includes(`"number":${order.number}`), false);
    }

    // Signed out, both pages refuse.
    auth.signOut();

    equal((throws(() => loadOrders(request(), RESPONSE)) as Error & { statusCode?: number }).statusCode, 401);

    const refused = throws(() => loadOrder(request({ number: String(own.number) }), RESPONSE)) as Error & {
      statusCode?: number;
    };

    equal(refused.statusCode, 401);
  });

  test("an account shows the orders placed while signed in to it", () => {
    const email = freshEmail();

    const variantId = stockedVariant();

    paidOrder(variantId, email, null);

    const userId = signUpWith(email);
    const own = paidOrder(variantId, email, userId);
    const account = loadAccount();

    equal(account.orderCount, 1);
    equal(account.orders.map((each) => each.number), [own.number]);
    equal(loadOrders(request(), RESPONSE).orders.map((each) => each.number), [own.number]);
    equal(loadOrder(request({ number: String(own.number) }), RESPONSE).order.number, own.number);
    equal(loadCheckout(request(), RESPONSE).form.line1, ADDRESS.line1);
  });
});

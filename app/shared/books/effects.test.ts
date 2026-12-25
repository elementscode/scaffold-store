import { Request, Response, test, assert, equal, throws } from "@elements/app";
import { randomUUID } from "node:crypto";
import { equationDifferenceCents, equityCents, netEffect } from "@elements/accounting-ledger";
import { AccountingLedgerAction } from "@elements/accounting-ledger/models";
import * as auth from "@elements/auth";
import * as storeCatalog from "@elements/store-catalog";
import { ProductStatus } from "@elements/store-catalog/models";
import * as storeInventory from "@elements/store-inventory";
import * as storeOrders from "@elements/store-orders";
import type { Order } from "@elements/store-orders/models";
import { demoPaymentOf, ensureRates } from "#app/demo/data";
import loadEquation from "@elements/accounting-ledger/pages/equation";
import { loadToday } from "#app/pages/today/today";
import { mayLedger } from "#app/shared/guard";
import { standardFeeCents } from "#app/shared/payment";
import { BooksPanel } from "#app/shared/templates/books-panel";
import { booksOf, orderRecords } from "./effects";
import { ensureBooks } from "./seed";

/*
 * What an order did to the books, as the staff order page reads it: the
 * sale and each refund, for a person who may read the ledger and for
 * nobody else.
 */

const ADDRESS = {
  name: "Sam Buyer",
  line1: "12 Alder Street",
  city: "Oakland",
  region: "CA",
  postalCode: "94609",
  country: "US",
};

/* A user no other test has made, with the roles given, signed in. */
function signInWith(roles: string[]): void {
  const user = auth.createUser({ email: `books-${randomUUID()}@example.test`, name: "Test", roles });

  auth.signIn(user.id);
}

/* A paid order of two trivets at $40 with standard shipping to California. */
function paidOrder(): Order {
  ensureBooks();
  ensureRates();

  const product = storeCatalog.saveProduct({
    title: "Test Trivet",
    // A handle and a SKU no other test file writes: both are unique columns.
    handle: "books-test-trivet",
    status: ProductStatus.Active,
    priceCents: 4000,
    sku: "BOOKS-TEST-TRIVET",
  });

  const variantId = storeCatalog.listVariants(product.id)[0].id;
  const rate = storeOrders.listShippingRates().find((each) => each.name === "Standard");

  storeInventory.receive(variantId, 5);

  const order = storeOrders.placeOrder({
    userId: null,
    email: "buyer@example.test",
    shipping: ADDRESS,
    shippingRateId: rate?.id as string,
    lines: [
      {
        variantId,
        title: "Test Trivet",
        variantTitle: "",
        sku: "BOOKS-TEST-TRIVET",
        unitPriceCents: 4000,
        quantity: 2,
      },
    ],
  });

  return storeOrders.recordPayment(order.id, demoPaymentOf(order), undefined, { notify: false });
}

test("the books of an order", () => {
  test("only a signed-in owner may read the ledger", () => {
    equal(mayLedger(AccountingLedgerAction.Read), false);

    signInWith(["staff"]);
    equal(mayLedger(AccountingLedgerAction.Read), false);

    signInWith(["owner"]);
    equal(mayLedger(AccountingLedgerAction.Read), false);

    signInWith(["staff", "owner"]);
    equal(mayLedger(AccountingLedgerAction.Read), true);
    equal(mayLedger(AccountingLedgerAction.Close), true);
  });

  test("a paid order is one effect: the processor holds the total less its fee, the tax is owed, and the rest is equity", () => {
    signInWith(["staff", "owner"]);

    const order = paidOrder();
    const feeCents = standardFeeCents(order.totalCents);
    const books = booksOf(orderRecords(order)) ?? [];

    equal(books.length, 1);
    equal(books[0].memo, `Order #${order.number}`);
    equal(books[0].change.assetsCents, order.totalCents - feeCents);
    equal(books[0].change.liabilitiesCents, order.taxCents);
    equal(equityCents(books[0].change), order.subtotalCents + order.shippingCents - feeCents);
    equal(equationDifferenceCents(books[0].change), 0);
  });

  test("a refund of one unit is a second effect, and the two net to what the store kept", () => {
    signInWith(["staff", "owner"]);

    const paid = paidOrder();

    storeOrders.refund(paid.id, {
      lines: [{ lineId: paid.lines[0].id, quantity: 1 }],
      reason: "Arrived chipped",
      restock: true,
    });

    const order = storeOrders.findOrder(paid.id);
    const books = booksOf(orderRecords(order)) ?? [];
    const net = netEffect(books);

    equal(orderRecords(order).map((record) => record.source), ["store.order", "store.refund"]);
    equal(books.length, 2);
    equal(books[1].memo, `Refund, order #${order.number}`);

    // One at $40 and its 7.25% tax go back to the customer.
    equal(books[1].change.assetsCents, -4290);
    equal(books[1].change.liabilitiesCents, -290);
    equal(net.liabilitiesCents, order.taxCents - 290);
    equal(equationDifferenceCents(net), 0);

    const back = { href: `/b/orders/${order.number}`, text: `Order #${order.number}` };
    const panel = new BooksPanel({ effects: books, back }).toHtml();

    assert(panel.includes("Books"), "the panel has no title");
    assert(panel.includes("Net change"), "two transactions have no net line");
    assert(panel.includes(`/b/books/equation?at=${books[0].reference}`), "the panel does not link to the equation page");
    assert(panel.includes(`/b/books/transactions/${books[0].reference}`), "the panel does not link to the transaction's page");
  });

  test("an order nothing was posted for has an empty list, and the panel says so in one line", () => {
    signInWith(["staff", "owner"]);
    ensureBooks();

    const books = booksOf([{ source: "store.order", sourceId: "no-such-order" }]);

    equal(books, []);
    assert(
      new BooksPanel({ effects: books, back: { href: "/b/orders/1", text: "Order #1" } }).toHtml().includes("Nothing has been posted for this record yet."),
      "the empty panel has no line",
    );
  });

  test("staff without the owner role get no books, and the panel draws nothing", () => {
    signInWith(["staff", "owner"]);

    const order = paidOrder();

    signInWith(["staff"]);

    equal(booksOf(orderRecords(order)), null);
    equal(new BooksPanel({ effects: null, back: { href: "/b/orders/1", text: "Order #1" } }).toHtml().includes("Books"), false);
    equal(loadToday().equation, null);
  });

  test("the Today page of an owner has the equation of today, in balance", () => {
    signInWith(["staff", "owner"]);
    paidOrder();

    const equation = loadToday().equation;

    assert(equation !== null, "an owner has no equation");
    equal(equationDifferenceCents(equation ?? { assetsCents: 1, liabilitiesCents: 0, capitalCents: 0, revenueCents: 0, expensesCents: 0 }), 0);
  });

  test("the equation page refuses staff without the owner role", () => {
    const request = { params: {}, query: {} } as unknown as Request;
    const response = {} as unknown as Response;

    signInWith(["staff"]);

    const error = throws(() => loadEquation(request, response)) as Error & { statusCode?: number };

    equal(error.statusCode, 403);

    signInWith(["staff", "owner"]);
    ensureBooks();

    equal(loadEquation(request, response).title, "Equation");
  });
});

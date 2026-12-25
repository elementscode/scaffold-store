import { test, equal, throws } from "@elements/app";
import * as accountingLedger from "@elements/accounting-ledger";
import * as storeCatalog from "@elements/store-catalog";
import { ProductStatus } from "@elements/store-catalog/models";
import * as storeInventory from "@elements/store-inventory";
import * as storeOrders from "@elements/store-orders";
import { PaymentStatus } from "@elements/store-orders/models";
import type { Order } from "@elements/store-orders/models";
import { demoPaymentOf, ensureRates } from "#app/demo/data";
import { CODES } from "./books/chart";
import { ensureBooks } from "./books/seed";
import { standardFeeCents } from "./payment";

/*
 * The hooks in setup/packages.ts, checked end to end: an order that is
 * placed, paid and refunded through the orders package moves stock in the
 * inventory package and posts to the accountingLedger.
 */

const ADDRESS = {
  name: "Sam Buyer",
  line1: "12 Alder Street",
  city: "Oakland",
  region: "CA",
  postalCode: "94609",
  country: "US",
};

/* A product with one variant at $40 and some on the shelf. Returns the variant's id. */
function stockedVariant(onHand: number): string {
  ensureBooks();
  ensureRates();

  const product = storeCatalog.saveProduct({
    title: "Test Trivet",
    // A handle and a SKU no other test file writes: both are unique columns.
    handle: "order-flow-test-trivet",
    status: ProductStatus.Active,
    priceCents: 4000,
    sku: "ORDER-FLOW-TEST-TRIVET",
  });

  const variantId = storeCatalog.listVariants(product.id)[0].id;

  storeInventory.receive(variantId, onHand);

  start.balances = balances();
  start.orders = storeOrders.listOrders({}).total;

  return variantId;
}

function place(variantId: string, quantity: number): Order {
  const rate = storeOrders.listShippingRates().find((each) => each.name === "Standard");

  return storeOrders.placeOrder({
    userId: null,
    email: "buyer@example.test",
    shipping: ADDRESS,
    shippingRateId: rate?.id as string,
    lines: [
      {
        variantId,
        title: "Test Trivet",
        variantTitle: "",
        sku: "ORDER-FLOW-TEST-TRIVET",
        unitPriceCents: 4000,
        quantity,
      },
    ],
  });
}

function pay(order: Order): Order {
  return storeOrders.recordPayment(order.id, demoPaymentOf(order), undefined, { notify: false });
}

/* In development the test database holds the demo's history, and a deploy's
   holds none. Each test measures from where the books and the order count
   stood when it began, so it reads the same in both. */
const start = { balances: new Map<string, number>(), orders: 0 };

function balances(): Map<string, number> {
  return new Map(accountingLedger.accountBalances().map((each) => [each.account.code, each.cents]));
}

/* How far an account's balance has moved since the test began. */
function balanceOf(code: string): number {
  return (balances().get(code) ?? 0) - (start.balances.get(code) ?? 0);
}

/* How many orders the test has added. */
function ordersAdded(): number {
  return storeOrders.listOrders({}).total - start.orders;
}

test("order flow", () => {
  test("a placed order holds its units, and they are still on hand", () => {
    const variantId = stockedVariant(5);

    place(variantId, 2);

    equal(storeInventory.available([variantId])[variantId], 3);
    equal(storeInventory.onHand([variantId])[variantId], 5);
  });

  test("an order for more than the shelf holds is refused and nothing is written", () => {
    const variantId = stockedVariant(1);

    throws(() => {
      place(variantId, 2);
    });

    equal(storeInventory.available([variantId])[variantId], 1);
    equal(ordersAdded(), 0);
  });

  test("a paid order sells its units and posts sales, shipping, tax, the fee and the clearing balance", () => {
    const variantId = stockedVariant(5);
    const order = pay(place(variantId, 2));

    // Two at $40, $9 shipping, and California's 7.25% on the goods.
    equal(order.subtotalCents, 8000);
    equal(order.shippingCents, 900);
    equal(order.taxCents, 580);
    equal(order.paymentStatus, PaymentStatus.Paid);

    equal(storeInventory.onHand([variantId])[variantId], 3);
    equal(storeInventory.available([variantId])[variantId], 3);

    const feeCents = standardFeeCents(order.totalCents);

    equal(balanceOf(CODES.sales), 8000);
    equal(balanceOf(CODES.shippingIncome), 900);
    equal(balanceOf(CODES.salesTaxPayable), 580);
    equal(balanceOf(CODES.processingFees), feeCents);
    equal(balanceOf(CODES.processorClearing), order.totalCents - feeCents);
  });

  test("recording the same payment twice sells and posts once", () => {
    const variantId = stockedVariant(5);
    const order = place(variantId, 1);

    pay(order);
    pay(order);

    equal(storeInventory.onHand([variantId])[variantId], 4);
    equal(balanceOf(CODES.sales), 4000);
  });

  test("a refund of one unit with restock puts it back and reverses its sale and its tax", () => {
    const variantId = stockedVariant(5);
    const order = pay(place(variantId, 2));

    const refund = storeOrders.refund(order.id, {
      lines: [{ lineId: order.lines[0].id, quantity: 1 }],
      reason: "Arrived chipped",
      restock: true,
    });

    // One at $40 and its 7.25% tax.
    equal(refund.amountCents, 4290);
    equal(storeInventory.onHand([variantId])[variantId], 4);
    equal(balanceOf(CODES.refunds), -4000);
    equal(balanceOf(CODES.salesTaxPayable), 290);
    equal(storeOrders.findOrder(order.id).paymentStatus, PaymentStatus.PartiallyRefunded);
  });

  test("a refund without restock leaves the shelf as it is", () => {
    const variantId = stockedVariant(5);
    const order = pay(place(variantId, 1));

    storeOrders.refund(order.id, { reason: "Lost in the mail", restock: false });

    equal(storeInventory.onHand([variantId])[variantId], 4);
    equal(storeOrders.findOrder(order.id).paymentStatus, PaymentStatus.Refunded);
    equal(balanceOf(CODES.processorClearing), -standardFeeCents(order.totalCents));
  });

  test("a canceled order lets go of the units it held", () => {
    const variantId = stockedVariant(5);
    const order = place(variantId, 2);

    storeOrders.cancelOrder(order.id);

    equal(storeInventory.available([variantId])[variantId], 5);
  });
});

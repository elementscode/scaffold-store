import { test, assert, equal } from "@elements/app";
import { PRODUCTS } from "./catalog";
import { MONTHS, NO_CHARGE_OVER_CENTS, buildDemoPlan, planVariants } from "./plan";
import type { DemoPlan, PlanOrder } from "./plan";
import { DEMO_CUSTOMER_EMAIL } from "./users";

const LAST_DAY = "2026-12-22";

/* What each month's orders come to, oldest first, in cents. */
function monthTotals(plan: DemoPlan): number[] {
  const totals = new Map<string, number>();

  for (const order of plan.orders) {
    const month = order.placedAt.toISOString().slice(0, 7);

    totals.set(month, (totals.get(month) ?? 0) + order.subtotalCents);
  }

  return [...totals.keys()].sort().map((month) => totals.get(month) ?? 0);
}

function unitsOf(orders: PlanOrder[]): Map<string, number> {
  const units = new Map<string, number>();

  for (const order of orders) {
    for (const line of order.lines) {
      units.set(line.variantKey, (units.get(line.variantKey) ?? 0) + line.quantity);
    }
  }

  return units;
}

test("demo plan", () => {
  test("the same last day gives the same history", () => {
    const first = buildDemoPlan(LAST_DAY);
    const second = buildDemoPlan(LAST_DAY);

    equal(first.orders.length, second.orders.length);
    equal(JSON.stringify(first.orders[100]), JSON.stringify(second.orders[100]));
    equal(JSON.stringify(first.receipts.slice(0, 50)), JSON.stringify(second.receipts.slice(0, 50)));
  });

  test("the history is fourteen months and ends on the last day", () => {
    const plan = buildDemoPlan(LAST_DAY);
    const last = plan.orders[plan.orders.length - 1];

    equal(plan.startDay, "2025-11-01");
    equal(monthTotals(plan).length, MONTHS);
    equal(last.placedAt.toISOString().slice(0, 10), LAST_DAY);
  });

  test("the last two months sell between $180,000 and $260,000 each, and the year grows", () => {
    const totals = monthTotals(buildDemoPlan(LAST_DAY));
    const november = totals[MONTHS - 2];
    const december = totals[MONTHS - 1];

    assert(november >= 18000000 && november <= 26000000, `november sold ${november}`);
    assert(december >= 18000000 && december <= 26000000, `december sold ${december}`);
    assert(totals[MONTHS - 2] > totals[2] * 2, "november is more than twice the january before it");

    // From the dip after the first holidays, every month sells more than the one before.
    for (let at = 3; at < MONTHS - 1; at += 1) {
      assert(totals[at] > totals[at - 1], `month ${at} sold less than the month before`);
    }
  });

  test("the first holiday season is a peak with a dip after it", () => {
    const totals = monthTotals(buildDemoPlan(LAST_DAY));

    assert(totals[1] > totals[0], "december 2025 beats november 2025");
    assert(totals[2] < totals[1], "january 2026 is below december 2025");
  });

  test("an average order is between $150 and $280", () => {
    const plan = buildDemoPlan(LAST_DAY);
    const sold = plan.orders.reduce((sum, order) => sum + order.subtotalCents, 0);
    const average = sold / plan.orders.length;

    assert(average > 15000 && average < 28000, `the average order is ${average}`);
  });

  test("an order's subtotal is its lines at the plan's prices", () => {
    const plan = buildDemoPlan(LAST_DAY);
    const prices = new Map(plan.variants.map((variant) => [variant.key, variant.priceCents]));

    for (const order of plan.orders.slice(0, 300)) {
      const lines = order.lines.reduce((sum, line) => sum + (prices.get(line.variantKey) ?? 0) * line.quantity, 0);

      equal(order.subtotalCents, lines);
    }
  });

  test("standard shipping is charged under $150 and not from $150", () => {
    const plan = buildDemoPlan(LAST_DAY);

    for (const order of plan.orders) {
      if (order.shippingRate === "Standard") {
        assert(order.subtotalCents < NO_CHARGE_OVER_CENTS, "a standard order is under the limit");
      }

      if (order.shippingRate === "Standard, orders over $150") {
        assert(order.subtotalCents >= NO_CHARGE_OVER_CENTS, "a no charge order is at or over the limit");
      }
    }
  });

  test("every variant receives at least what it sells, so no shelf goes below zero", () => {
    const plan = buildDemoPlan(LAST_DAY);
    const sold = unitsOf(plan.orders);
    const received = new Map<string, number>();

    for (const receipt of plan.receipts) {
      received.set(receipt.variantKey, (received.get(receipt.variantKey) ?? 0) + receipt.quantity);
    }

    for (const variant of plan.variants) {
      assert((received.get(variant.key) ?? 0) >= (sold.get(variant.key) ?? 0), `${variant.key} sells more than it receives`);
    }
  });

  test("some shelves end low and some orders wait to ship", () => {
    const plan = buildDemoPlan(LAST_DAY);
    const sold = unitsOf(plan.orders);
    const received = new Map<string, number>();

    for (const receipt of plan.receipts) {
      received.set(receipt.variantKey, (received.get(receipt.variantKey) ?? 0) + receipt.quantity);
    }

    const low = plan.variants.filter((variant) => {
      return (received.get(variant.key) ?? 0) - (sold.get(variant.key) ?? 0) < 5;
    });

    const waiting = plan.orders.filter((order) => !order.shippedAt);

    assert(low.length >= 5, `${low.length} variants are low`);
    assert(waiting.length >= 5, `${waiting.length} orders wait to ship`);
  });

  test("customers return, a few orders are refunded, and the demo customer has a history", () => {
    const plan = buildDemoPlan(LAST_DAY);
    const emails = new Set(plan.orders.map((order) => order.customer.email));
    const refunds = plan.orders.filter((order) => order.refund);
    const demo = plan.orders.filter((order) => order.customer.email === DEMO_CUSTOMER_EMAIL);

    assert(emails.size < plan.orders.length * 0.8, "at least a fifth of the orders are from a returning customer");
    assert(refunds.length > 50 && refunds.length < plan.orders.length * 0.04, `${refunds.length} refunds`);
    equal(demo.length, 6);

    for (const order of refunds) {
      assert(order.refund && order.shippedAt && order.refund.at > order.shippedAt, "a refund follows the shipment");
    }
  });

  test("every product has a price for every size and color it lists", () => {
    const variants = planVariants();

    for (const product of PRODUCTS) {
      const own = variants.filter((variant) => variant.handle === product.handle);

      equal(own.length, product.sizes.length * Math.max(product.colors.length, 1));
      assert(own.every((variant) => variant.priceCents > 0), `${product.handle} has a variant with no price`);
    }
  });
});

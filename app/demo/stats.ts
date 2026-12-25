/*
 * Prints the numbers of the demo's plan without writing anything:
 *
 *   DEMO_LAST_DAY=2026-12-22 elements run app/demo/stats.ts
 */
import { localDay } from "#app/shared/day";
import { buildDemoPlan } from "./plan";

function main(): void {
  const plan = buildDemoPlan(process.env.DEMO_LAST_DAY ?? localDay());
  const months = new Map<string, { orders: number; cents: number }>();

  for (const order of plan.orders) {
    const month = order.placedAt.toISOString().slice(0, 7);
    const sums = months.get(month) ?? { orders: 0, cents: 0 };

    sums.orders += 1;
    sums.cents += order.subtotalCents;
    months.set(month, sums);
  }

  for (const [month, sums] of months) {
    const dollars = Math.round(sums.cents / 100);
    const average = Math.round(sums.cents / sums.orders / 100);

    console.log(month, sums.orders, "orders", dollars, "dollars", average, "average");
  }

  const emails = new Set(plan.orders.map((order) => order.customer.email));
  const waiting = plan.orders.filter((order) => !order.shippedAt).length;
  const refunds = plan.orders.filter((order) => order.refund).length;
  const abandoned = plan.abandoned.reduce((sum, day) => sum + day.carts, 0);

  console.log(plan.orders.length, "orders", emails.size, "customers", waiting, "waiting to ship", refunds, "refunds");
  console.log(plan.variants.length, "variants", plan.receipts.length, "receipts", abandoned, "abandoned carts");
  process.exit(0);
}

main();

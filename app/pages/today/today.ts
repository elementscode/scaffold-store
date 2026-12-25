import { EquationAmounts, equationTotals } from "@elements/accounting-ledger";
import { AccountingLedgerAction } from "@elements/accounting-ledger/models";
import * as metricsStore from "@elements/metrics-store";
import { MetricsRange } from "@elements/metrics-store/models";
import type { OrdersPoint, ProductTotal, RevenuePoint } from "@elements/metrics-store/models";
import * as storeOrders from "@elements/store-orders";
import { FulfillmentStatus, PaymentStatus } from "@elements/store-orders/models";
import { mayLedger } from "#app/shared/guard";
import { orderFacts } from "#app/shared/wiring";

/* What the Today page shows: what the store took today and this month,
   what is waiting on a person, and the last thirty days. */

/** One thing that needs a person, with the page that deals with it. */
export interface Need {
  id: string;
  label: string;
  detail: string;
  href: string;
}

export interface TodayData {
  /** Today, "2026-12-23". */
  day: string;
  revenueTodayCents: number;
  ordersToday: number;
  revenueMonthCents: number;

  /** What the month before took through the same day of the month. */
  revenueLastMonthCents: number;
  toFulfill: number;
  lowStock: number;
  revenue: RevenuePoint[];
  orders: OrdersPoint[];
  topProducts: ProductTotal[];
  needs: Need[];

  /**
   * The accounting equation at the end of today: the balance of assets,
   * liabilities and each part of equity in the books. Null for a person
   * who may not read the ledger.
   */
  equation: EquationAmounts | null;
}

/* How many low stock variants and waiting orders the list names before it says how many more there are. */
const NAMED = 4;

/* "Dec 3" for "2026-12-03". */
function shortDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/* The same day of the month before, or that month's last day when it is shorter: "2026-11-30" for "2026-12-31". */
function monthBefore(day: string): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  const last = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();
  const date = Math.min(Number(day.slice(8, 10)), last);

  return new Date(Date.UTC(year, month - 2, date, 12)).toISOString().slice(0, 10);
}

/* What the paid orders of a range of days came to, less what was refunded. */
function revenueOf(fromDay: string, toDay: string): number {
  return orderFacts(fromDay, toDay).reduce((sum, order) => sum + order.totalCents - order.refundedCents, 0);
}

function ordersWord(count: number): string {
  return count === 1 ? "1 order" : `${count} orders`;
}

/* How long ago an order was placed, in the words of the list: "3 hours" or "2 days". */
function waited(placedAt: Date, now: Date): string {
  const hours = Math.max(Math.round((now.getTime() - placedAt.getTime()) / 3600000), 1);

  if (hours < 48) {
    return hours === 1 ? "1 hour" : `${hours} hours`;
  }

  return `${Math.round(hours / 24)} days`;
}

/* The paid orders nothing has shipped from, and the ones that shipped in part. */
function fulfillmentNeeds(now: Date): { needs: Need[]; count: number } {
  const waiting = storeOrders.listOrders({
    payment: PaymentStatus.Paid,
    fulfillment: FulfillmentStatus.Unfulfilled,
    limit: NAMED,
  });

  const partial = storeOrders.listOrders({ fulfillment: FulfillmentStatus.Partial, limit: 1 });
  const needs: Need[] = [];

  if (waiting.total > 0) {
    needs.push({
      id: "waiting",
      label: `${ordersWord(waiting.total)} to ship`,
      detail: "Paid and nothing has shipped yet",
      href: "/b/orders?payment=paid&fulfillment=unfulfilled",
    });
  }

  for (const order of waiting.orders) {
    needs.push({
      id: order.id,
      label: `Order #${order.number}, ${order.customerName}`,
      detail: `${order.units} ${order.units === 1 ? "unit" : "units"}, placed ${waited(order.placedAt, now)} ago`,
      href: `/b/orders/${order.number}`,
    });
  }

  if (partial.total > 0) {
    needs.push({
      id: "partial",
      label: `${ordersWord(partial.total)} shipped in part`,
      detail: "Some units are still to ship",
      href: "/b/orders?fulfillment=partial",
    });
  }

  return { needs, count: waiting.total + partial.total };
}

/**
 * Loads the Today page for a day.
 *
 * @server
 */
export function loadToday(day: string = metricsStore.today(), now: Date = new Date()): TodayData {
  const summary = metricsStore.storeSummary(MetricsRange.Days30, day);
  const monthStart = `${day.slice(0, 7)}-01`;
  const lastMonthDay = monthBefore(day);
  const todayTotal = summary.days.find((each) => each.day === day);
  const fulfillment = fulfillmentNeeds(now);
  const soldOut = summary.lowStock.filter((stock) => stock.available <= 0);

  const stockNeeds: Need[] = summary.lowStock.slice(0, NAMED).map((stock) => {
    const name = stock.variantTitle === "" ? stock.productTitle : `${stock.productTitle}, ${stock.variantTitle}`;

    return {
      id: stock.variantId,
      label: name,
      detail: stock.available <= 0 ? "Sold out" : `${stock.available} left`,
      href: `/b/inventory?low=1&q=${encodeURIComponent(stock.sku)}`,
    };
  });

  if (summary.lowStock.length > NAMED) {
    stockNeeds.push({
      id: "low",
      label: `${summary.lowStock.length} variants are low`,
      detail: `${soldOut.length} of them sold out`,
      href: "/b/inventory?low=1",
    });
  }

  return {
    day,
    revenueTodayCents: todayTotal?.cents ?? 0,
    ordersToday: todayTotal?.orders ?? 0,
    revenueMonthCents: revenueOf(monthStart, day),
    revenueLastMonthCents: revenueOf(`${lastMonthDay.slice(0, 7)}-01`, lastMonthDay),
    toFulfill: fulfillment.count,
    lowStock: summary.lowStock.length,
    revenue: summary.days.map((each) => ({ label: shortDay(each.day), day: each.day, cents: each.cents })),
    orders: summary.days.map((each) => ({ label: shortDay(each.day), day: each.day, orders: each.orders })),
    topProducts: summary.topByRevenue.slice(0, 6),
    needs: [...fulfillment.needs, ...stockNeeds],
    equation: mayLedger(AccountingLedgerAction.Read) ? equationTotals(day) : null,
  };
}

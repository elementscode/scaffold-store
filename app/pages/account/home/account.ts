import * as auth from "@elements/auth";
import * as storeOrders from "@elements/store-orders";
import { formatDay, formatMoney, fulfillmentName, paymentName } from "@elements/store-orders/models";
import { isStaff } from "#app/shared/routes";
import type { AccountData } from "./template";

/* How many of the newest orders the page shows before the link to all of them. */
const RECENT = 3;

/**
 * What a customer's own page shows: who they are signed in as and their
 * newest orders. An account's orders are the ones placed while signed in to
 * it. An order placed as a guest stays the guest's, and is opened with the
 * link in its confirmation email.
 *
 * @server
 */
export function loadAccount(): AccountData {
  const user = auth.requireUser();
  const newest = storeOrders.listOrders({ userId: user.id, limit: RECENT });

  return {
    name: user.name || user.email,
    email: user.email,
    staff: isStaff(user.roles),
    orderCount: newest.total,
    orders: newest.orders.map((order) => {
      return {
        id: order.id,
        number: order.number,
        placed: formatDay(order.placedAt),
        total: formatMoney(order.totalCents, order.currency),
        payment: paymentName(order.paymentStatus),
        fulfillment: fulfillmentName(order.fulfillmentStatus),
      };
    }),
  };
}

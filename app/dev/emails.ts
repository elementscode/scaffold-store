import { NotFoundError, Request } from "@elements/app";
import * as communityIssues from "@elements/community-issues";
import { IssueStatus } from "@elements/community-issues/models";
import * as email from "@elements/email";
import * as storeOrders from "@elements/store-orders";
import { FulfillmentStatus } from "@elements/store-orders/models";
import type { Order } from "@elements/store-orders/models";
import OrderConfirmationEmail from "#app/emails/order-confirmation";
import OrderShippedEmail from "#app/emails/order-shipped";
import RequestReceivedEmail from "#app/emails/request-received";
import RequestStatusChangedEmail from "#app/emails/request-status-changed";
import ResetEmail from "#app/emails/reset";
import { orderUrl, requestUrl, resetUrl } from "#app/shared/urls";

/*
 * Each email of the store as a page, at /dev/emails/<name>, so it can be
 * looked at before one is sent. index.ts routes them on a local machine
 * only. The order and the support request are the newest rows of the
 * database, read the way the sending code reads them, and the reset link is
 * a sample, because a real one would be a working link.
 */

/* The newest order that has shipped, which has everything both order emails show. */
function shippedOrder(): Order {
  const newest = storeOrders.listOrders({ fulfillment: FulfillmentStatus.Fulfilled, limit: 1 }).orders[0];

  if (!newest) {
    throw new NotFoundError();
  }

  return storeOrders.findOrder(newest.id);
}

/* The newest support request, read as staff read it. */
function newestRequest() {
  const viewer = { userId: null, staff: true };
  const newest = communityIssues.listIssues({ limit: 1 }, viewer)[0];

  if (!newest) {
    throw new NotFoundError();
  }

  return communityIssues.findIssue(newest.number, viewer);
}

export function reset(req: Request) {
  return new ResetEmail({
    layout: email.layoutData(),
    data: {
      to: "nora@fernside.test",
      name: "Nora Whitfield",
      subject: "Reset your password",
      token: "sample",
      minutes: 60,
      userId: "00000000-0000-4000-8000-000000000000",
      resetId: "00000000-0000-4000-8000-000000000000",
    },
    url: resetUrl("sample"),
  });
}

export function orderConfirmation(req: Request) {
  const order = shippedOrder();

  return new OrderConfirmationEmail({
    layout: email.layoutData(),
    data: storeOrders.orderConfirmationData(order),
    orderUrl: orderUrl(order.token),
  });
}

export function orderShipped(req: Request) {
  const order = shippedOrder();

  return new OrderShippedEmail({
    layout: email.layoutData(),
    data: storeOrders.orderShippedData(order, order.fulfillments[0]),
    orderUrl: orderUrl(order.token),
  });
}

export function requestReceived(req: Request) {
  const request = newestRequest();

  return new RequestReceivedEmail({
    layout: email.layoutData(),
    data: communityIssues.issueReceivedData(request, requestUrl(request)),
  });
}

export function requestStatusChanged(req: Request) {
  const request = newestRequest();

  return new RequestStatusChangedEmail({
    layout: email.layoutData(),
    data: communityIssues.issueStatusChangedData(request, IssueStatus.Open, requestUrl(request)),
  });
}

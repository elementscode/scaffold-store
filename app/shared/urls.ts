import { getAppUrl } from "@elements/app";
import * as communityIssues from "@elements/community-issues";
import type { Issue } from "@elements/community-issues/models";
import type { PaymentUrls } from "@elements/store-orders/models";

/*
 * Every full address the scaffold hands to something outside a page: a link
 * in an email, and the addresses a payment page returns to. A page's own
 * links are paths, written in its wrapper template. These leave the browser
 * the scaffold is open in, so each starts with the app's own address, which
 * Elements knows (getAppUrl), followed by a route of app/routes.ts.
 */

/**
 * An order's confirmation page, which anyone who has the order's token can
 * open: app.route("/order/:token", orderConfirmation). Both order emails
 * link to it, so a guest reads their order with no account.
 *
 * @server
 */
export function orderUrl(token: string): string {
  return `${getAppUrl()}/order/${token}`;
}

/**
 * Where a payment page sends the shopper back for an order. A paid shopper
 * returns to /checkout/return, which reads the order's token from `order`,
 * and one who backs out returns to /checkout, which reads it from
 * `canceled`. Both names are the orders package's.
 *
 * @server
 */
export function paymentUrls(order: { token: string }): PaymentUrls {
  return {
    successUrl: `${getAppUrl()}/checkout/return?order=${order.token}`,
    cancelUrl: `${getAppUrl()}/checkout?canceled=${order.token}`,
  };
}

/**
 * The page where a person follows their support request:
 * app.route("/help/:number", helpRequest). A guest's request carries a key
 * in the query, which opens the request with no account.
 *
 * @server
 */
export function requestUrl(issue: Issue): string {
  return `${getAppUrl()}/help/${issue.number}${communityIssues.trackingQuery(issue)}`;
}

/**
 * The page that sets a new password, for the token of a reset:
 * app.route("/password/reset/:token", reset).
 *
 * @server
 */
export function resetUrl(token: string): string {
  return `${getAppUrl()}/password/reset/${token}`;
}

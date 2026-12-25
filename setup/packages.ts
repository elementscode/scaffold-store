import config from "#config";
import * as accountingLedger from "@elements/accounting-ledger";
import * as auth from "@elements/auth";
import * as authPassword from "@elements/auth-password";
import type { AuthPasswordOptions } from "@elements/auth-password";
import * as communityIssues from "@elements/community-issues";
import type { IssuesOptions } from "@elements/community-issues";
import * as email from "@elements/email";
import * as metricsStore from "@elements/metrics-store";
import * as storeCart from "@elements/store-cart";
import * as storeCatalog from "@elements/store-catalog";
import * as storeInventory from "@elements/store-inventory";
import * as storeOrders from "@elements/store-orders";
import type { StoreOrdersHooks } from "@elements/store-orders";
import OrderConfirmationEmail from "#app/emails/order-confirmation";
import OrderShippedEmail from "#app/emails/order-shipped";
import ResetEmail from "#app/emails/reset";
import { SendRequestEmailJob } from "#app/jobs/send-request-email";
import { authorizeAuth, authorizeEmail, authorizeLedger } from "#app/shared/guard";
import { usesStripe } from "#app/shared/payment";
import {
  authorizeCart,
  authorizeCatalog,
  authorizeInventory,
  authorizeMetrics,
  authorizeOrders,
  authorizeSupport,
} from "#app/shared/store-guard";
import { supportAssignees, supportPerson } from "#app/shared/support";
import { orderUrl, paymentUrls, requestUrl, resetUrl } from "#app/shared/urls";
import {
  cartFacts,
  cartLines,
  cartLinesOfToken,
  cartToken,
  currentUserEmail,
  currentUserId,
  describeVariants,
  findVariants,
  holdStock,
  lineFacts,
  orderCanceled,
  orderFacts,
  orderPaid,
  orderRefunded,
  paymentHooks,
  resolveLines,
  stockFacts,
} from "#app/shared/wiring";

/*
 * Every package the app installs is set up here, with one configure call
 * each, and connected to the others through hooks. The web server, the job
 * worker and tests all load the setup folder, so a job reports to the same
 * hooks a request does. The functions that connect two packages are in
 * app/shared/wiring.ts, and who may do what is in app/shared/guard.ts and
 * app/shared/store-guard.ts. No package is told where a page is: app/routes.ts
 * routes the pages, each wrapper template passes its page the links, and
 * the full addresses an email or a payment page needs are built in
 * app/shared/urls.ts.
 */

// auth offers two more hooks, onSignIn and onSignOut, which the store has
// no use for: signing in or out changes nothing but the session.
auth.configure({
  authorize: authorizeAuth,
});

// Every email goes through the email package, which checks the
// suppression list, records the message and hands it to Elements. Each
// email is a template in app/emails: the words are the feature package's
// and the frame around them is the email package's layout. onBounced and
// onComplained are not passed: the package suppresses the address itself,
// and the store does nothing more with a bounce.
email.configure(config.mail, {
  authorize: authorizeEmail,
});

// config.jsoc types its values generally (a string is a string), and a
// package types its options precisely, so a call whose options have a
// literal type casts. The package checks the value when the app starts.
// afterPassword is for a second sign-in step and onSignUp for a new
// account's own rows. The store has neither.
authPassword.configure(config.authPassword as AuthPasswordOptions, {
  // The reset email is transactional, and the reset's id keeps a second
  // run of the job from mailing twice. The package hands over the reset's
  // token, and the link to the reset page is the store's own.
  onResetRequested: (data) => {
    email.send({
      to: data.to,
      subject: data.subject,
      body: new ResetEmail({ layout: email.layoutData(), data, url: resetUrl(data.token) }),
      kind: "transactional",
      userId: data.userId,
      idempotencyKey: `password-reset:${data.resetId}`,
    });
  },
});

// The ledger's classify hook names the account of an imported bank row.
// The store imports none: every entry is posted by an order, a refund or a
// payout, so the hook is not passed.
accountingLedger.configure({}, {
  authorize: authorizeLedger,
});

// The catalog shows what can be bought, and asks inventory how many.
storeCatalog.configure(config.storeCatalog, {
  authorize: authorizeCatalog,
  availability: (variantIds) => storeInventory.available(variantIds),
});

// Inventory counts variants by id, and asks the catalog what they are called
// and which ones there are, so its page lists a variant that has never had
// a unit on the shelf, at zero.
storeInventory.configure(config.storeInventory, {
  authorize: authorizeInventory,
  describeVariants,
  findVariants,
  listVariants: () => storeCatalog.allVariants().map((variant) => variant.variantId),
  currentUserId,
});

// The cart stores a variant and a quantity. What a line is called, what it
// costs and how many can be bought are read each time the cart is, so a
// price change shows in every cart.
storeCart.configure(config.storeCart, {
  authorize: authorizeCart,
  resolveLines,
  currentUserId,
});

/**
 * The hooks of the orders package. An order is placed from the cart, holds
 * its stock, and reports each step: a paid order sells its stock, posts to
 * the ledger and finishes its cart, and a refund posts the sale's entry in
 * reverse and puts the units back. The two emails are sent after the
 * payment or the shipment is committed. onFulfilled is not passed: a
 * shipment changes no stock and no books, because both moved when the
 * order was paid.
 *
 * The payment hooks are passed only when the store has a Stripe key
 * (paymentHooks in app/shared/wiring.ts). With no key the package's own
 * test payment pays an order on a development machine, and on a deploy
 * machine checkout refuses and no order is paid. `stripe` is the store's
 * own answer: a test passes each of the two.
 *
 * @server
 */
export function orderHooks(stripe: boolean = usesStripe()): StoreOrdersHooks {
  return {
    authorize: authorizeOrders,
    currentUserId,
    currentUserEmail,
    cartLines,
    cartToken,
    cartLinesOfToken,
    paymentUrls,
    ...paymentHooks(stripe),
    onPlaced: holdStock,
    onPaid: orderPaid,
    onRefunded: orderRefunded,
    onCanceled: orderCanceled,
    onConfirmationEmail: (data) => {
      email.send({
        to: data.to,
        subject: data.subject,
        body: new OrderConfirmationEmail({ layout: email.layoutData(), data, orderUrl: orderUrl(data.token) }),
        kind: "transactional",
        userId: data.userId ?? undefined,
        idempotencyKey: `store-order-confirmation:${data.orderId}`,
      });
    },
    onShippedEmail: (data) => {
      email.send({
        to: data.to,
        subject: data.subject,
        body: new OrderShippedEmail({ layout: email.layoutData(), data, orderUrl: orderUrl(data.token) }),
        kind: "transactional",
        userId: data.userId ?? undefined,
        idempotencyKey: `store-order-shipped:${data.fulfillmentId}`,
      });
    },
  };
}

storeOrders.configure(config.storeOrders, orderHooks());

// The store's metrics have no table. Every number is worked out from the
// orders, the carts and the stock.
metricsStore.configure(config.metricsStore, {
  authorize: authorizeMetrics,
  orders: orderFacts,
  lines: lineFacts,
  carts: cartFacts,
  stock: stockFacts,
});

// Customer support. A shopper files a request, and the store's people
// answer it. The package reports a new request and a change of status
// inside its own transaction, so each hook schedules the job that sends
// the email once the request is committed. onCommented and onClosed are
// not passed: a reply is read on the request's page, and a close is a
// change of status, which onStatusChanged already reports. trackingUrl is
// the link a guest follows their request with, which the package's JSON
// answer to a new request carries.
communityIssues.configure(config.communityIssues as IssuesOptions, {
  authorize: authorizeSupport,
  trackingUrl: requestUrl,
  currentUserId,
  user: supportPerson,
  assignees: supportAssignees,
  onOpened: (issue) => {
    new SendRequestEmailJob({
      kind: "received",
      number: issue.number,
      from: null,
      key: `support-received:${issue.id}`,
    }).schedule();
  },
  onStatusChanged: (issue, from) => {
    new SendRequestEmailJob({
      kind: "statusChanged",
      number: issue.number,
      from,
      key: `support-status:${issue.id}:${issue.updatedAt.getTime()}`,
    }).schedule();
  },
});

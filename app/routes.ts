import { Request, Response } from "@elements/app";
import * as auth from "@elements/auth";
import { router as emailRouter } from "@elements/email/router";
import { router as catalogRouter } from "@elements/store-catalog/router";
import * as emails from "#app/dev/emails";
import home from "#app/pages/home";
import collection from "#app/pages/shop/collection";
import product from "#app/pages/shop/product";
import search from "#app/pages/shop/search";
import cart from "#app/pages/cart";
import checkout from "#app/pages/checkout/form";
import checkoutReturn from "#app/pages/checkout/return";
import testPayment from "#app/pages/checkout/test-payment";
import stripeWebhook from "#app/pages/checkout/stripe-webhook";
import orderConfirmation from "#app/pages/order";
import accountHome from "#app/pages/account/home";
import accountOrders from "#app/pages/account/orders";
import accountOrder from "#app/pages/account/order";
import continueSignIn from "#app/pages/sign-in/continue";
import signIn from "#app/pages/sign-in";
import signUp from "#app/pages/sign-up";
import signOut from "#app/pages/sign-out";
import forgot from "#app/pages/forgot-password";
import reset from "#app/pages/reset-password";
import today from "#app/pages/today";
import help from "#app/pages/help/home";
import helpMine from "#app/pages/help/mine";
import helpNew from "#app/pages/help/new";
import helpRequest from "#app/pages/help/request";
import supportLabels from "#app/pages/b/support/labels";
import supportList from "#app/pages/b/support/list";
import supportRequest from "#app/pages/b/support/request";
import orders from "#app/pages/b/orders";
import order from "#app/pages/b/order";
import customers from "#app/pages/b/customers";
import products from "#app/pages/b/products";
import productEditor from "#app/pages/b/product-editor";
import collections from "#app/pages/b/collections";
import inventory from "#app/pages/b/inventory";
import metrics from "#app/pages/b/metrics";
import shippingRates from "#app/pages/b/shipping-rates";
import taxRates from "#app/pages/b/tax-rates";
import booksCheck from "#app/pages/books/check";
import journal from "#app/pages/books/journal";
import equation from "#app/pages/books/equation";
import transaction from "#app/pages/books/transaction";
import accounts from "#app/pages/books/accounts";
import account from "#app/pages/books/account";
import statements from "#app/pages/books/statements";
import compare from "#app/pages/books/compare";
import users from "#app/pages/users";
import emailMessages from "#app/pages/email/messages";
import emailSuppressions from "#app/pages/email/suppressions";
import emailUnsubscribe from "#app/pages/email/unsubscribe";
import { requireStaff } from "#app/shared/guard";
import { PUBLIC, isBusiness, isPublic, routeTest } from "#app/shared/routes";

/*
 * Every route of the app, and the middleware in front of them. index.ts
 * mounts both on the app, and app/routes.test.ts reads the same list, so a
 * route cannot be added without the test seeing it.
 */

/** What a route answers with: a page's route function, or a package's router. */
type RouteHandler =
  | ((req: Request, res: Response) => unknown)
  | { handle(req: Request, res: Response): unknown; mount?: boolean };

/** One route: its path, what answers it, and its method when it takes only one. */
export interface Route {
  path: string;
  handler: RouteHandler;
  method?: string;
}

/** The app or a router: what the routes and the middleware are mounted on. */
export interface Mountable {
  use(fn: (req: Request, res: Response, next: () => Promise<void>) => Promise<void> | void): unknown;
  route(config: { path: string; handler: any; method?: string }): unknown;
}

export const ROUTES: Route[] = [
  // The storefront. A product's page and a photo's address are written by
  // many files, so app/shared/links.ts has a function for each, and the two
  // routes here must agree with it.
  { path: "/", handler: home },
  { path: "/collections/:handle", handler: collection },
  { path: "/products/:handle", handler: product },
  { path: "/search", handler: search },
  { path: "/photos/*", handler: catalogRouter },
  { path: "/cart", handler: cart },

  // Checkout. The orders package's test payment page stands in for Stripe
  // when the store has no Stripe key, and Stripe posts paid sessions to the
  // webhook.
  { path: "/checkout", handler: checkout },
  { path: "/checkout/return", handler: checkoutReturn },
  { path: "/checkout/test/:token", handler: testPayment },
  { path: "/checkout/stripe/webhook", handler: stripeWebhook },
  { path: "/order/:token", handler: orderConfirmation },

  // A customer's account, and sign in, sign up and a forgotten password.
  // Signing out is a POST from the form of a "Sign out" button, which a
  // link or an image on another site cannot send, so a GET is a 404.
  { path: "/account", handler: accountHome },
  { path: "/account/orders", handler: accountOrders },
  { path: "/account/orders/:number", handler: accountOrder },
  { path: "/signin", handler: signIn },
  { path: "/signup", handler: signUp },
  { path: "/signout", handler: signOut, method: "post" },
  { path: "/signin/continue", handler: continueSignIn },
  { path: "/password/forgot", handler: forgot },
  { path: "/password/reset/:token", handler: reset },

  // Help. A shopper files a support request and follows it, signed in or
  // not. The fixed paths are routed before the one that takes a number.
  { path: "/help", handler: help },
  { path: "/help/new", handler: helpNew },
  { path: "/help/mine", handler: helpMine },
  { path: "/help/:number", handler: helpRequest },

  // A reader of an email opens its unsubscribe link, and Amazon SNS posts
  // delivery, bounce and complaint notifications to the webhook.
  { path: "/email/unsubscribe/:token", handler: emailUnsubscribe },
  { path: "/email/hooks/*", handler: emailRouter },

  // The merchant's application.
  { path: "/b", handler: today },
  { path: "/b/orders", handler: orders },
  { path: "/b/orders/:number", handler: order },
  { path: "/b/customers", handler: customers },
  { path: "/b/support", handler: supportList },
  { path: "/b/support/labels", handler: supportLabels },
  { path: "/b/support/:number", handler: supportRequest },
  { path: "/b/products", handler: products },
  { path: "/b/products/:id", handler: productEditor },
  { path: "/b/collections", handler: collections },
  { path: "/b/inventory", handler: inventory },
  { path: "/b/metrics", handler: metrics },
  { path: "/b/settings/shipping", handler: shippingRates },
  { path: "/b/settings/tax", handler: taxRates },
  { path: "/b/users", handler: users },
  { path: "/b/email/messages", handler: emailMessages },
  { path: "/b/email/suppressions", handler: emailSuppressions },
  { path: "/b/books/journal", handler: journal },
  { path: "/b/books/equation", handler: equation },
  { path: "/b/books/transactions/:reference", handler: transaction },
  { path: "/b/books/accounts", handler: accounts },
  { path: "/b/books/accounts/:code", handler: account },
  { path: "/b/books/statements", handler: statements },
  { path: "/b/books/statements/compare", handler: compare },
  { path: "/b/books/check", handler: booksCheck },
];

/**
 * Each email as a page, to look at before one is sent. index.ts routes
 * them on a development machine only.
 */
export const DEV_ROUTES: Route[] = [
  { path: "/dev/emails/reset", handler: emails.reset },
  { path: "/dev/emails/order/confirmation", handler: emails.orderConfirmation },
  { path: "/dev/emails/order/shipped", handler: emails.orderShipped },
  { path: "/dev/emails/request/received", handler: emails.requestReceived },
  { path: "/dev/emails/request/status", handler: emails.requestStatusChanged },
];

/* The routes that are not in the PUBLIC list, each with the test of whether the router answers a path with it. */
const GUARDED = [...ROUTES, ...DEV_ROUTES]
  .filter((route) => !PUBLIC.includes(route.path))
  .map((route) => ({ path: route.path, answers: routeTest(route.path) }));

/**
 * Who may open what. A route in the PUBLIC list of app/shared/routes.ts is
 * open to anyone. Every other route needs a signed-in user, and a person
 * who is not signed in is sent to sign in. The merchant's application under
 * /b also needs the staff role, so a customer who opens it gets the 403
 * page. An address no route answers goes on to the router, which answers
 * it with the 404 page, signed in or not.
 *
 * The path is req.parsedUrl.pathname, the address the router matches, so
 * the check and the router read one address however the request wrote it.
 * This is the redirect to the sign-in page and not the only check: every
 * route that is not public checks its own role in its first line, and each
 * package page checks its own action through the tables in
 * app/shared/guard.ts and app/shared/store-guard.ts.
 *
 * @server
 */
export function gate(req: Request, res: Response, next: () => Promise<void>): Promise<void> | void {
  const path = req.parsedUrl.pathname;

  if (isPublic(path)) {
    return next();
  }

  const guarded = GUARDED.find((route) => route.answers(path));

  if (!guarded) {
    return next();
  }

  if (!auth.currentUser()) {
    res.redirect("/signin", 302);

    return;
  }

  if (isBusiness(guarded.path)) {
    requireStaff();
  }

  return next();
}

/**
 * Mounts the middleware and then the routes, in the order of the list.
 *
 * @server
 */
export function mount(target: Mountable, routes: Route[] = ROUTES): void {
  target.use(gate);

  for (const route of routes) {
    mountRoute(target, route);
  }
}

/**
 * Mounts one route.
 *
 * @server
 */
export function mountRoute(target: Mountable, route: Route): void {
  if (route.method) {
    target.route({ path: route.path, handler: route.handler, method: route.method });

    return;
  }

  target.route({ path: route.path, handler: route.handler });
}

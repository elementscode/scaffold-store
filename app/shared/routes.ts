import { STAFF } from "./access";

/*
 * The map of the app. The root of the domain is the storefront: the home
 * page, the collections, the products, the cart, checkout and a customer's
 * account. The merchant's application, which the store's own people use, is
 * everything under /b.
 */

/** Where the merchant's application is mounted. */
export const BUSINESS = "/b";

/** A customer's own page. */
export const ACCOUNT = "/account";

/**
 * The routes anyone may open, signed in or not, each written exactly as
 * app/routes.ts routes it. A route that is not in this list needs a
 * signed-in user, so a new route is closed until it is added here.
 *
 * The storefront is open through payment. An order's confirmation page is
 * opened with the order's own token and a support request with the key in
 * its tracking link, so a guest can read both. The two webhooks are trusted
 * by a signature, and the email previews are routed on a development
 * machine only.
 */
export const PUBLIC = [
  "/",
  "/collections/:handle",
  "/products/:handle",
  "/search",
  "/photos/*",
  "/cart",
  "/checkout",
  "/checkout/return",
  "/checkout/test/:token",
  "/checkout/stripe/webhook",
  "/order/:token",
  "/signin",
  "/signup",
  "/signout",
  "/signin/continue",
  "/password/forgot",
  "/password/reset/:token",
  "/help",
  "/help/new",
  "/help/mine",
  "/help/:number",
  "/email/unsubscribe/:token",
  "/email/hooks/*",
  "/dev/emails/reset",
  "/dev/emails/order/confirmation",
  "/dev/emails/order/shipped",
  "/dev/emails/request/received",
  "/dev/emails/request/status",
];

/* A route as a test of a path: ":name" is one segment, and a "/*" at the
   end is the route's own path and everything under it. */
function matcherOf(route: string, flags: string = ""): RegExp {
  const under = route.endsWith("/*");
  const base = under ? route.slice(0, -2) : route;

  const source = base
    .split("/")
    .map((segment) => (segment.startsWith(":") ? "[^/]+" : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("/");

  return new RegExp(under ? `^${source}(/.*)?$` : `^${source}$`, flags);
}

const PUBLIC_MATCHERS = PUBLIC.map((route) => matcherOf(route));

/* No path of the app is longer than this, so a longer one is tested by no expression. */
const MAX_PATH = 2048;

/* A path with the slashes at its end taken off. The root stays "/". */
function withoutEndSlashes(path: string): string {
  let end = path.length;

  while (end > 1 && path[end - 1] === "/") {
    end -= 1;
  }

  return path.slice(0, end);
}

/**
 * A test of whether the router answers a path with a route. The router
 * answers a route's path in any case and with a slash at its end, so this
 * test does too: it is as wide as the router, where isPublic is exact.
 */
export function routeTest(route: string): (path: string) => boolean {
  const matcher = matcherOf(route, "i");

  return (path) => path.length <= MAX_PATH && matcher.test(withoutEndSlashes(path));
}

/**
 * True for a path anyone may open. The path is the one the router matches,
 * req.parsedUrl.pathname, and it is compared as it is written: another
 * case, a slash at the end or an encoded slash is not a public path.
 */
export function isPublic(path: string): boolean {
  if (path.length > MAX_PATH) {
    return false;
  }

  return PUBLIC_MATCHERS.some((matcher) => matcher.test(path));
}

/** True for a page of the merchant's application. */
export function isBusiness(path: string): boolean {
  return path === BUSINESS || path.startsWith(`${BUSINESS}/`);
}

/** True for a user who works at the store, as opposed to a customer. */
export function isStaff(roles: string[]): boolean {
  return STAFF.every((role) => roles.includes(role));
}

/**
 * Where a person lands after signing in: the merchant's application for
 * staff and the account page for a customer.
 */
export function landingFor(roles: string[]): string {
  return isStaff(roles) ? BUSINESS : ACCOUNT;
}

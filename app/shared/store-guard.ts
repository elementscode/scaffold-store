import { ForbiddenError } from "@elements/app";
import * as auth from "@elements/auth";
import { CommunityIssuesAction } from "@elements/community-issues/models";
import { MetricsStoreAction } from "@elements/metrics-store/models";
import { StoreCartAction } from "@elements/store-cart/models";
import { StoreCatalogAction } from "@elements/store-catalog/models";
import { StoreInventoryAction } from "@elements/store-inventory/models";
import { StoreOrdersAction } from "@elements/store-orders/models";
import { OWNER, STAFF } from "./access";

/*
 * Who may do what in the store's own packages. Each row is the roles an
 * action requires, and a user needs every role in the list. Two words stand
 * for people who hold no role: ANYONE is a shopper, signed in or not, who
 * may use the storefront through payment, and SIGNED_IN is a customer
 * reading their own orders.
 *
 * A package allows an action only when its hook returns true. The hooks
 * here return true after the check passes, and the check throws AuthError
 * (401) when nobody is signed in and ForbiddenError (403) when a role is
 * missing.
 *
 * To change who may do something, change its row. A new action in a package
 * is a type error here until it has a row.
 */

const ANYONE = "anyone";
const SIGNED_IN = "signed in";
const NOBODY = "nobody";

type Rule = string[] | typeof ANYONE | typeof SIGNED_IN | typeof NOBODY;

const CATALOG: Record<StoreCatalogAction, Rule> = {
  [StoreCatalogAction.Shop]: ANYONE,
  [StoreCatalogAction.Read]: STAFF,
  [StoreCatalogAction.ManageProducts]: STAFF,
  [StoreCatalogAction.ManageCollections]: STAFF,
};

const INVENTORY: Record<StoreInventoryAction, Rule> = {
  [StoreInventoryAction.Read]: STAFF,
  [StoreInventoryAction.Adjust]: STAFF,
};

const CART: Record<StoreCartAction, Rule> = {
  [StoreCartAction.Shop]: ANYONE,
  [StoreCartAction.Read]: STAFF,
};

const ORDERS: Record<StoreOrdersAction, Rule> = {
  [StoreOrdersAction.Shop]: ANYONE,
  [StoreOrdersAction.ReadOwn]: SIGNED_IN,
  [StoreOrdersAction.Read]: STAFF,
  [StoreOrdersAction.Fulfill]: STAFF,
  [StoreOrdersAction.Refund]: STAFF,
  [StoreOrdersAction.ManageSettings]: OWNER,
};

const METRICS: Record<MetricsStoreAction, Rule> = {
  [MetricsStoreAction.Read]: STAFF,
};

/*
 * Support requests. Anyone files one and reads and answers their own,
 * signed in or not: the tracker itself shows a private request only to its
 * submitter, to the holder of its tracking link and to staff. Triage is
 * everything the store's people do to a request. SubmitForOthers is the
 * package's JSON route that files a request under an email address its
 * caller names: the store routes no such address and allows it to nobody.
 */
const SUPPORT: Record<CommunityIssuesAction, Rule> = {
  [CommunityIssuesAction.Read]: ANYONE,
  [CommunityIssuesAction.Create]: ANYONE,
  [CommunityIssuesAction.Comment]: ANYONE,
  [CommunityIssuesAction.Triage]: STAFF,
  [CommunityIssuesAction.SubmitForOthers]: NOBODY,
};

/* True when the current session passes a rule. It throws when it does not. */
function passes(rule: Rule): boolean {
  if (rule === ANYONE) {
    return true;
  }

  if (rule === NOBODY) {
    throw new ForbiddenError();
  }

  if (rule === SIGNED_IN) {
    auth.requireUser();

    return true;
  }

  auth.requireRoles(rule);

  return true;
}

/** @server */
export function authorizeCatalog(action: StoreCatalogAction): boolean {
  return passes(CATALOG[action]);
}

/** @server */
export function authorizeInventory(action: StoreInventoryAction): boolean {
  return passes(INVENTORY[action]);
}

/** @server */
export function authorizeCart(action: StoreCartAction): boolean {
  return passes(CART[action]);
}

/** @server */
export function authorizeOrders(action: StoreOrdersAction): boolean {
  return passes(ORDERS[action]);
}

/** @server */
export function authorizeSupport(action: CommunityIssuesAction): boolean {
  return passes(SUPPORT[action]);
}

/** @server */
export function authorizeMetrics(action: MetricsStoreAction): boolean {
  return passes(METRICS[action]);
}

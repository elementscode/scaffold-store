import { EmailAction } from "@elements/email/models";
import * as auth from "@elements/auth";
import { AuthAction, hasEveryRole } from "@elements/auth/models";
import { AccountingLedgerAction } from "@elements/accounting-ledger/models";
import { OWNER, STAFF } from "./access";

/*
 * Who may do what, for the packages that are not part of the store itself.
 * Each package tells its authorize hook the action a person is taking, and
 * the table for that package gives the roles the action requires. A user
 * needs every role in the list. auth.requireRoles throws AuthError
 * (401) when nobody is signed in and ForbiddenError (403) when a role is
 * missing. A package allows an action only when its hook returns true, so
 * each function here returns true after its check passes. The store
 * packages' tables are in store-guard.ts.
 *
 * To change who may do something, change its row. A new action in a package
 * is a type error here until it has a row.
 */

const LEDGER: Record<AccountingLedgerAction, string[]> = {
  [AccountingLedgerAction.Read]: OWNER,
  [AccountingLedgerAction.Post]: OWNER,
  [AccountingLedgerAction.ManageAccounts]: OWNER,
  [AccountingLedgerAction.Approve]: OWNER,
  [AccountingLedgerAction.ManageRules]: OWNER,
  [AccountingLedgerAction.Verify]: OWNER,
  [AccountingLedgerAction.Close]: OWNER,
};

const EMAIL: Record<EmailAction, string[]> = {
  [EmailAction.ReadLog]: OWNER,
  [EmailAction.ManageSuppressions]: OWNER,
};

const AUTH: Record<AuthAction, string[]> = {
  [AuthAction.ReadUsers]: OWNER,
  [AuthAction.ManageRoles]: OWNER,
};

/** @server */
export function authorizeLedger(action: AccountingLedgerAction): boolean {
  auth.requireRoles(LEDGER[action]);

  return true;
}

/**
 * Whether the signed-in person may take an action in the ledger. It throws
 * nothing: a page of another package asks it before it shows what a record
 * did to the books.
 *
 * @server
 */
export function mayLedger(action: AccountingLedgerAction): boolean {
  const user = auth.currentUser();

  return user !== undefined && hasEveryRole(user.roles, LEDGER[action]);
}

/** @server */
export function authorizeEmail(action: EmailAction): boolean {
  auth.requireRoles(EMAIL[action]);

  return true;
}

/** @server */
export function authorizeAuth(action: AuthAction): boolean {
  auth.requireRoles(AUTH[action]);

  return true;
}

/*
 * The checks a route makes itself. Every route that is not in the PUBLIC
 * list of routes.ts calls one of these as its first line: requireStaff for
 * a page of the merchant's application and requireSignedIn for a customer's
 * own page. The middleware in app/routes.ts sends a person who is not
 * signed in to the sign-in page, and the route's own check is what refuses.
 */

/** @server */
export function requireSignedIn(): void {
  auth.requireUser();
}

/** @server */
export function requireStaff(): void {
  auth.requireRoles(STAFF);
}

/** @server */
export function requireOwner(): void {
  auth.requireRoles(OWNER);
}

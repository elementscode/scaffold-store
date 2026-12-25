/* Who may open each part of the app. Roles are sets: a check names the
   roles it requires, and the signed-in user needs every one. A customer
   holds no role: the storefront and their own orders need none. */

/** The role every page of the merchant's application requires. */
export const STAFF = ["staff"];

/** The roles the books, the settings, the users page and the email log require. */
export const OWNER = ["staff", "owner"];

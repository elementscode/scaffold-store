import { ForbiddenError, isDeployMachine } from "@elements/app";
import * as auth from "@elements/auth";
import * as authPassword from "@elements/auth-password";

/*
 * The demo users. The sign-in page lists them on a card, and one click
 * signs in as one. Their rows come from the development migration that
 * app/demo/generate.ts writes. To change who the demo users are, edit this
 * list and regenerate that migration.
 *
 * Roles are sets a user must hold in full: every page of the merchant's
 * application needs "staff", and the books, the settings, the users page
 * and the email log also need "owner". The third demo user holds no role:
 * she is a customer, and app/demo/data.ts gives her a history of orders.
 */

/** One demo user and what the card says about them. */
export interface DemoUser {
  name: string;
  email: string;
  roles: string[];

  /** The word on the card's badge, such as "Owner". */
  label: string;
}

/** The email of the demo user who is a customer. */
export const DEMO_CUSTOMER_EMAIL = "nora@fernside.test";

/** Every demo user signs in with this password. */
export const DEMO_PASSWORD = "demo-password";

export const DEMO_USERS: DemoUser[] = [
  {
    name: "Ingrid Solheim",
    email: "ingrid@store.test",
    roles: ["staff", "owner"],
    label: "Owner",
  },
  {
    name: "Mateo Reyes",
    email: "mateo@store.test",
    roles: ["staff"],
    label: "Staff",
  },
  {
    name: "Nora Whitfield",
    email: DEMO_CUSTOMER_EMAIL,
    roles: [],
    label: "Customer",
  },
];

/**
 * Creates each demo user that does not exist yet, with the demo password.
 * app/demo/generate.ts calls it before it saves the rows as a migration.
 * On a deploy machine it throws and creates nobody, so no account with the
 * demo password is ever made where real people sign in.
 *
 * @server
 */
export function ensureDemoUsers(): void {
  if (isDeployMachine()) {
    throw new ForbiddenError();
  }

  for (const demo of DEMO_USERS) {
    if (!auth.findUserByEmail(demo.email)) {
      const user = auth.createUser({ email: demo.email, name: demo.name, roles: demo.roles });

      authPassword.setPassword(user.id, DEMO_PASSWORD);
    }
  }
}

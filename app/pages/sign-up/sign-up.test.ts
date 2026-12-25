import config from "#config";
import { db, test, equal } from "@elements/app";
import * as auth from "@elements/auth";
import { canSignUp, signUp } from "@elements/auth-password";
import { isPublic, isStaff } from "#app/shared/routes";

/*
 * Who a sign-up makes. Sign-up is open in the store: anyone makes an
 * account, and an account is a shopper with no role. The owner's account is
 * the one made by the person who sends the owner setup secret, which the
 * page reads from its address, /signup#setup=<secret>.
 *
 * Each test starts from a database with no user, which is what a deploy
 * starts with: the demo users are rows of a development migration. The
 * test's changes are undone when it ends.
 */

const SETUP = config.authPassword.ownerSetupSecret;
const OWNER = { email: "owner@example.com", name: "The Owner", password: "a long enough password" };
const SHOPPER = { email: "shopper@example.com", name: "A Shopper", password: "another long password" };
const OWNER_ROLES = ["owner", "staff"];

function users(): number {
  return db.query<{ users: number }>`select count(*)::int as users from auth.users`.firstOrThrow().users;
}

/* The roles of a stored user, in order. */
function rolesOf(userId: string): string[] {
  return [...(auth.findUser(userId)?.roles ?? ["no such user"])].sort();
}

/* The users who hold a role of the merchant's application. */
function staffCount(): number {
  return auth.listUsers().filter((user) => isStaff(user.roles) || user.roles.includes("owner")).length;
}

test("sign up", () => {
  test("the page is open to a person who is not signed in", () => {
    equal(isPublic("/signup"), true);
  });

  test("the owner setup secret of this environment is set and is not empty", () => {
    equal(typeof SETUP, "string");
    equal(SETUP.length > 0, true);
  });

  test("with no user, the person who sends the setup secret creates the account that is the owner", () => {
    db.query`delete from auth.users`;

    equal(users(), 0);
    equal(canSignUp(SETUP), true);

    const owner = signUp({ ...OWNER, setup: SETUP });

    equal(users(), 1);
    equal(rolesOf(owner.id), OWNER_ROLES);
  });

  test("with no user, a person who is first and sends no secret, or a wrong one, is a shopper with no role", () => {
    db.query`delete from auth.users`;

    equal(canSignUp(), true);

    const guesses = [undefined, "", "a guess", `${SETUP} `, SETUP.toUpperCase(), SETUP.slice(0, -1)];

    guesses.forEach((setup, at) => {
      const shopper = signUp({ ...SHOPPER, email: `shopper-${at}@example.com`, setup });

      equal(rolesOf(shopper.id), [], `setup ${JSON.stringify(setup)}`);
    });

    equal(users(), guesses.length);
    equal(staffCount(), 0);
  });

  test("the owner with the secret becomes the owner after shoppers have signed up, and they keep no role", () => {
    db.query`delete from auth.users`;

    const first = signUp(SHOPPER);
    const second = signUp({ ...SHOPPER, email: "second@example.com" });
    const owner = signUp({ ...OWNER, setup: SETUP });

    equal(rolesOf(owner.id), OWNER_ROLES);
    equal(rolesOf(first.id), []);
    equal(rolesOf(second.id), []);
    equal(users(), 3);
    equal(staffCount(), 1);
  });

  test("after the owner's account, a sign-up that sends the secret is a shopper with no role", () => {
    db.query`delete from auth.users`;

    signUp({ ...OWNER, setup: SETUP });

    const later = signUp({ ...SHOPPER, setup: SETUP });

    equal(rolesOf(later.id), []);
    equal(staffCount(), 1);
  });
});

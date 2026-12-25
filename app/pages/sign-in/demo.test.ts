import { Request, Response, ForbiddenError, db, isDeployMachine, test, equal, assert, throws } from "@elements/app";
import * as auth from "@elements/auth";
import { DEMO_PASSWORD, DEMO_USERS, ensureDemoUsers } from "#app/demo/users";
import { shownDemoUsers } from "./demo";
import signInPage from "./index";

/*
 * The demo card of the sign-in page. It is drawn on a development machine
 * with the demo on and nowhere else: a deploy machine draws no demo name,
 * no demo email and no demo password, and makes no demo account.
 */

/*
 * Runs a call as a deploy machine, which Elements marks in the environment,
 * or as a development machine, and puts the mark back as it was. The tests
 * run on both: a deploy runs them on the deploy machine. So a test names
 * the machine it asserts about.
 */
async function onMachine(deploy: boolean, call: () => Promise<void> | void): Promise<void> {
  const before = process.env.ELEMENTS_DEPLOY_MACHINE;

  if (deploy) {
    process.env.ELEMENTS_DEPLOY_MACHINE = "1";
  } else {
    delete process.env.ELEMENTS_DEPLOY_MACHINE;
  }

  try {
    await call();
  } finally {
    if (before === undefined) {
      delete process.env.ELEMENTS_DEPLOY_MACHINE;
    } else {
      process.env.ELEMENTS_DEPLOY_MACHINE = before;
    }
  }
}

/* Runs a call as a deploy machine. */
function onDeployMachine(call: () => Promise<void> | void): Promise<void> {
  return onMachine(true, call);
}

/* The sign-in page as the route renders it for a person who is not signed in. */
function signInHtml(): string {
  const request = { params: {}, query: {}, headers: {} } as unknown as Request;
  const page = signInPage(request, {} as Response) as unknown as { toHtml(): string };

  return page.toHtml();
}

/* True when a page holds anything of the demo: the card, a demo user or the demo password. */
function showsDemo(page: string): boolean {
  const words = ["Or try the demo", DEMO_PASSWORD, ...DEMO_USERS.flatMap((demo) => [demo.name, demo.email])];

  return words.some((word) => page.includes(word));
}

test("the demo card", () => {
  test("lists the demo users on a development machine with the demo on, and nobody with it off", async () => {
    await onMachine(false, () => {
      equal(shownDemoUsers(true), DEMO_USERS);
      equal(shownDemoUsers(false), []);
    });
  });

  test("the demo users are rows of a development database, and a deploy machine's database has none", () => {
    const stored = DEMO_USERS.map((demo) => auth.findUserByEmail(demo.email));

    // The demo migration is applied in the development environment only.
    // A build of another environment on a person's own machine may read a
    // database that development filled, so nothing is asserted there.
    if (process.env.ENV === "development") {
      equal(stored.map((user) => user?.name), DEMO_USERS.map((demo) => demo.name));
      equal(stored.map((user) => user?.roles), DEMO_USERS.map((demo) => [...demo.roles].sort()));
    } else if (isDeployMachine()) {
      equal(stored, DEMO_USERS.map(() => undefined));
    }
  });

  test("lists nobody on a deploy machine, whatever DEMO says", async () => {
    await onDeployMachine(() => {
      equal(shownDemoUsers(true), []);
      equal(shownDemoUsers(false), []);
      equal(shownDemoUsers(), []);
    });
  });

  test("the sign-in page of a deploy machine holds no demo name, email or password", async () => {
    await onDeployMachine(() => {
      const page = signInHtml();

      assert(page.includes("Sign In"), "not the sign-in page");
      equal(showsDemo(page), false);
    });
  });

  test("no demo account is made on a deploy machine", async () => {
    // A demo user the database does not have yet, which ensureDemoUsers would make.
    db.query`delete from auth.users where email = ${DEMO_USERS[0].email}`;

    await onDeployMachine(() => {
      const error = throws(() => ensureDemoUsers());

      assert(error instanceof ForbiddenError, `got ${error}`);
    });

    equal(auth.findUserByEmail(DEMO_USERS[0].email), undefined);
  });
});

import { session, test, equal, throws } from "@elements/app";
import { randomUUID } from "node:crypto";
import * as auth from "@elements/auth";
import { CommunityIssuesAction } from "@elements/community-issues/models";
import { authorizeSupport } from "./store-guard";

/*
 * The support hook. SubmitForOthers files a request under an email address
 * the caller names, through the issues package's JSON route. The store
 * allows it to nobody.
 */

/* A user no other test has made, with the roles given, signed in to the test's session. */
function signInAs(roles: string[]): void {
  const user = auth.createUser({
    email: `store-guard-${randomUUID()}@example.test`,
    name: "Guard Test",
    roles,
  });

  session.login(user.id);
}

/* The status of the error the hook throws for an action, or 200 when it returns true. */
function answerTo(action: CommunityIssuesAction): number {
  let allowed = false;

  const error = throws(() => {
    allowed = authorizeSupport(action);

    if (allowed) {
      throw Object.assign(new Error("allowed"), { statusCode: 200 });
    }
  }) as Error & { statusCode?: number };

  return error.statusCode ?? 500;
}

test("the support hook", () => {
  test("filing a request for another person is refused for a visitor, a shopper, staff and the owner", () => {
    equal(answerTo(CommunityIssuesAction.SubmitForOthers), 403);

    for (const roles of [[], ["staff"], ["staff", "owner"]]) {
      signInAs(roles);

      equal(answerTo(CommunityIssuesAction.SubmitForOthers), 403, roles.join(" "));
    }
  });

  test("a visitor files and reads a request of their own, and only staff triage", () => {
    equal(answerTo(CommunityIssuesAction.Create), 200);
    equal(answerTo(CommunityIssuesAction.Read), 200);
    equal(answerTo(CommunityIssuesAction.Comment), 200);
    equal(answerTo(CommunityIssuesAction.Triage), 401);

    signInAs([]);

    equal(answerTo(CommunityIssuesAction.Triage), 403);

    signInAs(["staff"]);

    equal(answerTo(CommunityIssuesAction.Triage), 200);
  });
});

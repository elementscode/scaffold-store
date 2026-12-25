import * as auth from "@elements/auth";
import type { Assignee, Person } from "@elements/community-issues/models";
import type { IssuesData } from "@elements/community-issues/pages/issues";
import { isStaff } from "./routes";

/*
 * What the support tracker asks the store about its people. The tracker
 * has no users table: it keeps a user's id and asks for the name when it
 * draws a page.
 */

/**
 * The list of requests as the store's people see it. The tracker's pages
 * are routed twice, for customers under /help and for staff under
 * /b/support, and each wrapper template passes the links of its own side.
 * The two buttons a customer has, for their own requests and a new one, are
 * left off: staff answer requests, and file none here.
 */
export function staffList(data: IssuesData): IssuesData {
  return {
    ...data,
    // The heading is the page's name in the sidebar.
    title: "Requests",
    signedIn: false,
    canCreate: false,
  };
}

/**
 * The name of a user on a support request, with a badge for the store's
 * own people so a customer can tell who answered.
 *
 * @server
 */
export function supportPerson(userId: string): Person | null {
  const user = auth.findUser(userId);

  if (!user) {
    return null;
  }

  return {
    name: user.name || user.email,
    badge: isStaff(user.roles) ? "Staff" : null,
  };
}

/**
 * The people a request can be assigned to: everyone who works at the store.
 *
 * @server
 */
export function supportAssignees(): Assignee[] {
  return auth
    .listUsers()
    .filter((user) => isStaff(user.roles))
    .map((user) => ({ id: user.id, name: user.name || user.email }));
}

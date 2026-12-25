import type { Request } from "@elements/app";
import * as auth from "@elements/auth";
import { hasEveryRole } from "@elements/auth/models";
import { OWNER } from "./access";
import { Shell, shellOf } from "./site";

/**
 * The frame of a page for a request, with the name of the signed-in person and
 * whether they are an owner.
 *
 * @server
 */
export function shellFor(req: Request): Shell {
  const user = auth.currentUser();

  if (!user) {
    return shellOf(req);
  }

  return shellOf(req, user.name || user.email, hasEveryRole(user.roles, OWNER));
}

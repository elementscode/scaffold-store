import { Request, Response, redirect } from "@elements/app";
import * as auth from "@elements/auth";
import { landingFor } from "#app/shared/routes";

/*
 * Where every sign in and sign up ends. The sign-in, sign-up and reset
 * pages open it as their afterSignIn link, and this route sends the person
 * on: staff to the business application and a customer to their account.
 */
export default function route(req: Request, res: Response) {
  const user = auth.currentUser();

  if (!user) {
    redirect("/signin");

    return;
  }

  redirect(landingFor(user.roles));
}

import { Request, Response, redirect } from "@elements/app";
import load from "@elements/auth-password/pages/sign-up";
import { shellFor } from "#app/shared/shell";
import html from "./template";

export default function route(req: Request, res: Response) {
  const data = load(req, res);

  // A person who is already signed in has no use for the form.
  if (data.signedIn) {
    redirect("/signin/continue");

    return;
  }

  return new html({
    shell: shellFor(req),
    data,
  });
}

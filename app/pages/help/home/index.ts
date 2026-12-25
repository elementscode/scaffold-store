import { Request, Response, redirect, session } from "@elements/app";

/* Help opens a signed-in customer's own requests, and the form for a
   new request for a shopper who is not signed in. */
export default function route(req: Request, res: Response) {
  redirect(session.isLoggedIn() ? "/help/mine" : "/help/new");
}

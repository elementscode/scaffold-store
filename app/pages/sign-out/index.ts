import { Request, Response, redirect } from "@elements/app";
import { signOut } from "@elements/auth";

/* Signs the person out and sends them to the sign-in page. */
export default function route(req: Request, res: Response) {
  signOut();
  redirect("/signin");
}

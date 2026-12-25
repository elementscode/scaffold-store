import { Request, Response } from "@elements/app";
import load from "@elements/email/pages/unsubscribe";
import html from "./template";

/*
 * The page an unsubscribe link opens. It needs no signed-in user: the signed
 * token in the link is the permission. A GET shows the address and a
 * button, and a POST from a mail program unsubscribes the address.
 */
export default function route(req: Request, res: Response) {
  return new html({
    data: load(req, res),
  });
}

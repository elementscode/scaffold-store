import { Request, Response } from "@elements/app";
import { frameFor } from "#app/shared/frame-for";
import { loadAccount } from "./account";
import { requireSignedIn } from "#app/shared/guard";
import html from "./template";

/* A customer's own page, which needs a signed-in user. */
export default function route(req: Request, res: Response) {
  requireSignedIn();

  return new html({ data: loadAccount(), frame: frameFor(req) });
}

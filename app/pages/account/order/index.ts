import { Request, Response } from "@elements/app";
import load from "@elements/store-orders/pages/account-order";
import { frameFor } from "#app/shared/frame-for";
import { requireSignedIn } from "#app/shared/guard";
import html from "./template";

/* One order of the signed-in customer, with its shipments. */
export default function route(req: Request, res: Response) {
  requireSignedIn();

  return new html({
    data: load(req, res),
    frame: frameFor(req),
  });
}

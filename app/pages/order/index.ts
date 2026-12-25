import { Request, Response } from "@elements/app";
import load from "@elements/store-orders/pages/confirmation";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/*
 * An order's confirmation page, opened with the order's own token, so a
 * guest can read it. Opening it changes nothing: the cart a paid order was
 * placed from is marked ordered when the payment is recorded, by orderPaid
 * in app/shared/wiring.ts.
 */
export default function route(req: Request, res: Response) {
  return new html({
    data: load(req, res),
    frame: frameFor(req),
  });
}

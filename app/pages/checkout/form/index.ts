import { Request, Response } from "@elements/app";
import load from "@elements/store-orders/pages/checkout";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* Checkout: contact, address, shipping and the order's total. */
export default function route(req: Request, res: Response) {
  return new html({
    data: load(req, res),
    frame: frameFor(req),
  });
}

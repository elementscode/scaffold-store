import { Request, Response } from "@elements/app";
import load from "@elements/store-cart/pages/cart";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* The shopper's cart. */
export default function route(req: Request, res: Response) {
  return new html({
    data: { ...load(req, res), title: "Your Cart" },
    frame: frameFor(req),
  });
}

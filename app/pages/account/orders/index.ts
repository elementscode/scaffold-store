import { Request, Response } from "@elements/app";
import load from "@elements/store-orders/pages/account-orders";
import { frameFor } from "#app/shared/frame-for";
import { requireSignedIn } from "#app/shared/guard";
import html from "./template";

/* The signed-in customer's orders. */
export default function route(req: Request, res: Response) {
  requireSignedIn();

  return new html({
    data: { ...load(req, res), title: "Your Orders" },
    frame: frameFor(req),
  });
}

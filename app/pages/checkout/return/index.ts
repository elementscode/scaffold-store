import { Request, Response, redirect } from "@elements/app";
import load from "@elements/store-orders/pages/checkout-return";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/*
 * Where the payment page sends the shopper back. The orders package asks
 * the payment vendor whether the order was paid. A paid order goes on to its
 * confirmation page, which the order's token opens, and anything else is
 * shown on this page.
 */
export default function route(req: Request, res: Response) {
  const data = load(req, res);

  if (data.confirmed) {
    redirect(`/order/${data.token}`);

    return;
  }

  return new html({
    data,
    frame: frameFor(req),
  });
}

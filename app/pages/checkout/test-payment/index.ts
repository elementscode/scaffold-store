import { Request, Response } from "@elements/app";
import load from "@elements/store-orders/pages/test-payment";
import html from "./template";

/*
 * The orders package's test payment page, which stands where Stripe's page
 * would while the store has no Stripe key. The shopper arrives from
 * checkout with an unpaid order, named by the order's token in the address.
 * "Pay" records the payment with no card and "Cancel" leads back to
 * checkout. The package's load throws the 404 for a store with a Stripe
 * key and on every deploy machine.
 */
export default function route(req: Request, res: Response) {
  return new html({ data: load(req, res) });
}

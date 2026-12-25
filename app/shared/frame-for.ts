import type { Request } from "@elements/app";
import * as storeCart from "@elements/store-cart";
import type { StoreFrame } from "./frame";
import { currentViewer } from "./viewer";

/**
 * The frame of a storefront page for a request: the person looking and the
 * cart of the request's cookie, or of the signed-in user.
 *
 * @server
 */
export function frameFor(req: Request): StoreFrame {
  return {
    viewer: currentViewer(),
    cart: storeCart.cartOf(req),
  };
}

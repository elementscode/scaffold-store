import { emptyCart } from "@elements/store-cart/models";
import type { Cart } from "@elements/store-cart/models";
import { NOBODY, Viewer } from "./viewer";

/** What the frame of every storefront page needs: who is looking, and their cart for the drawer. */
export interface StoreFrame {
  viewer: Viewer;
  cart: Cart;
}

/** The frame of a page nobody is signed in to, with an empty cart. */
export const EMPTY_FRAME: StoreFrame = { viewer: NOBODY, cart: emptyCart() };

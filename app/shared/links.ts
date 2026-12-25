/*
 * The two links of the storefront that many files write: a product's page
 * and a photo's address. Every storefront wrapper passes them to a catalog
 * page, and the hooks in app/shared/wiring.ts give them to the cart and to
 * inventory, so they are written once, here. Each must agree with its route
 * in app/routes.ts, which is named beside it. Every other link of the scaffold is
 * written in the wrapper template that passes it.
 */

/** A product's page: the route "/products/:handle" of app/routes.ts. */
export function product(handle: string): string {
  return `/products/${handle}`;
}

/**
 * A photo's address: the route "/photos/*" of app/routes.ts. The
 * route reads the id alone. The version changes when the photo's bytes do,
 * so a browser keeps a photo for a year and still sees a replaced one.
 */
export function photo(id: string, version: string): string {
  return `/photos/${id}?v=${version}`;
}

import { test, equal, getAppUrl } from "@elements/app";
import { photo, product } from "./links";
import { orderUrl, paymentUrls, resetUrl } from "./urls";

test("the storefront's shared links", () => {
  test("a product's page and a photo's address are the routes of index.ts", () => {
    equal(product("round-dutch-oven"), "/products/round-dutch-oven");
    equal(photo("p1", "abc123"), "/photos/p1?v=abc123");
  });
});

test("the full addresses the scaffold hands out", () => {
  test("each starts with the app's own address and ends with a route of index.ts", () => {
    const app = getAppUrl();

    equal(orderUrl("tok_abc"), `${app}/order/tok_abc`);
    equal(resetUrl("tok_abc"), `${app}/password/reset/tok_abc`);
  });

  test("a payment returns to the checkout's two routes, with the order's token under the names the orders package reads", () => {
    const app = getAppUrl();

    equal(paymentUrls({ token: "tok_abc" }), {
      successUrl: `${app}/checkout/return?order=tok_abc`,
      cancelUrl: `${app}/checkout?canceled=tok_abc`,
    });
  });
});

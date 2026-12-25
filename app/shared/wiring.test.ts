import { test, equal } from "@elements/app";
import { skuOf } from "#app/demo/data";
import { planVariants } from "#app/demo/plan";
import { splitRefund } from "./wiring";

const ORDER = { subtotalCents: 31400, shippingCents: 900, taxCents: 2277, totalCents: 34577 };

test("wiring", () => {
  test("a refund of lines is the lines and their tax, with no shipping", () => {
    const split = splitRefund(ORDER, { amountCents: 3432, goodsCents: 3200 });

    equal(split.taxCents, 232);
    equal(split.shippingCents, 0);
  });

  test("a refund of the whole order hands back all of its tax and shipping", () => {
    const split = splitRefund(ORDER, { amountCents: 34577, goodsCents: null });

    equal(split.taxCents, 2277);
    equal(split.shippingCents, 900);
  });

  test("a refund of half the order with no lines hands back half of its tax and shipping", () => {
    const split = splitRefund(ORDER, { amountCents: 17288, goodsCents: null });

    equal(split.taxCents, 1138);
    equal(split.shippingCents, 450);
  });

  test("a refund smaller than its lines has no tax part", () => {
    const split = splitRefund(ORDER, { amountCents: 3000, goodsCents: 3200 });

    equal(split.taxCents, 0);
  });

  test("every variant of the demo has its own SKU", () => {
    const skus = planVariants().map(skuOf);

    equal(new Set(skus).size, skus.length);
  });
});

import type { Shape } from "./art/forms";

/*
 * The product line of the invented store of this demo: enamelled
 * cast iron, stoneware for the table, wooden tools and linens. Every name,
 * number and claim here is made up. app/demo/data.ts writes these products
 * through the catalog package, and app/demo/art draws their photos.
 */

/** A color a shopper picks, and the paint the photo uses for it. */
export interface Swatch {
  name: string;
  hex: string;
}

export const ENAMEL: Swatch[] = [
  { name: "Ink", hex: "#27323f" },
  { name: "Oat", hex: "#e6dbc5" },
  { name: "Moss", hex: "#5f6d4c" },
  { name: "Clay", hex: "#b4583c" },
  { name: "Fog", hex: "#aebcc3" },
  { name: "Marigold", hex: "#d89b2e" },
];

export const GLAZE: Swatch[] = [
  { name: "Chalk", hex: "#ebe5d8" },
  { name: "Sage", hex: "#98a488" },
  { name: "Dusk", hex: "#55647b" },
  { name: "Russet", hex: "#a7563b" },
];

export const LINEN: Swatch[] = [
  { name: "Flax", hex: "#cbb999" },
  { name: "Charcoal", hex: "#47494d" },
  { name: "Olive", hex: "#70754f" },
  { name: "Rust", hex: "#a8583c" },
];

export const WOOD: Swatch[] = [
  { name: "Beech", hex: "#d8b98c" },
  { name: "Walnut", hex: "#6f4d38" },
  { name: "Maple", hex: "#e6cfa6" },
  { name: "Cork", hex: "#c9a57c" },
  { name: "Cast Iron", hex: "#3a3d41" },
  { name: "Brass", hex: "#c8a25a" },
  { name: "Steel", hex: "#b9bdc2" },
  { name: "Matte Black", hex: "#2c2d30" },
];

/** One size of a product: what it costs, what it weighs, how big it is drawn. */
export interface DemoSize {
  value: string;
  priceCents: number;
  weightGrams: number;

  /** How large the photo draws this size beside the others. */
  scale?: number;
}

export interface DemoProduct {
  handle: string;
  title: string;
  type: string;
  description: string;
  collections: string[];

  /** The name of the size option, or "" for a product with one size. */
  sizeOption: string;
  sizes: DemoSize[];

  /** The name of the color option ("Color", "Glaze", "Material"), or "". */
  colorOption: string;
  colors: Swatch[];

  /** Cents added for a color or material that costs more. */
  surcharge?: Record<string, number>;

  specs: [string, string][];
  shape: Shape;

  /** The views the photos show. */
  views: ("front" | "top")[];

  /** How well it sells beside the others: 1 is average. */
  demand: number;

  /** The month it went on sale, "2026-09", for a product added during the demo's history. */
  launched?: string;
}

function pick(swatches: Swatch[], names: string[]): Swatch[] {
  return names.map((name) => swatches.find((each) => each.name === name) as Swatch);
}

const IRON_SPECS: [string, string][] = [
  ["Material", "Enamelled cast iron"],
  ["Interior", "Cream enamel, no seasoning needed"],
  ["Heat", "Oven safe to 500°F with the brass knob"],
  ["Cooktops", "Gas, electric, ceramic and induction"],
  ["Care", "Hand wash. Wood or silicone tools."],
  ["Warranty", "Lifetime, for home use"],
];

const STONE_SPECS: [string, string][] = [
  ["Material", "Stoneware, fired at 2,200°F"],
  ["Glaze", "Lead free, satin finish"],
  ["Heat", "Oven, microwave and freezer safe"],
  ["Care", "Dishwasher safe"],
  ["Made in", "Small batches, so glaze varies slightly"],
];

const LINEN_SPECS: [string, string][] = [
  ["Fabric", "100% European flax linen, 260 gsm"],
  ["Finish", "Stone washed, softens with use"],
  ["Care", "Machine wash warm, tumble dry low"],
];

function withSpecs(first: [string, string][], rest: [string, string][]): [string, string][] {
  return [...first, ...rest];
}

export const PRODUCTS: DemoProduct[] = [
  {
    handle: "round-dutch-oven",
    title: "Round Dutch Oven",
    type: "Cast Iron",
    description:
      "The pot the line is built around. Thick walls hold a low simmer for hours, and the tight lid sends moisture back into the braise. It goes from the burner to the oven to the table.",
    collections: ["cast-iron", "the-winter-table", "best-sellers"],
    sizeOption: "Size",
    sizes: [
      { value: "3.5 qt", priceCents: 24000, weightGrams: 4300, scale: 0.84 },
      { value: "5.5 qt", priceCents: 32000, weightGrams: 5600, scale: 1 },
      { value: "7.25 qt", priceCents: 39000, weightGrams: 6900, scale: 1.12 },
    ],
    colorOption: "Color",
    colors: ENAMEL,
    specs: withSpecs([["Serves", "2 to 3, 4 to 6, or 6 to 8 by size"], ["Wall", "3.8 mm cast iron"]], IRON_SPECS),
    shape: { form: "pot", w: 660, h: 320, lid: 92, handles: "loops" },
    views: ["front", "top"],
    demand: 3.2,
  },
  {
    handle: "oval-dutch-oven",
    title: "Oval Dutch Oven",
    type: "Cast Iron",
    description:
      "Long enough for a whole chicken or a leg of lamb, with the same heavy lid as the round. The oval shape leaves room on the rack for a tray of vegetables beside it.",
    collections: ["cast-iron", "the-winter-table"],
    sizeOption: "Size",
    sizes: [
      { value: "5 qt", priceCents: 34000, weightGrams: 5900, scale: 0.92 },
      { value: "6.75 qt", priceCents: 41000, weightGrams: 7100, scale: 1.06 },
    ],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Moss", "Clay"]),
    specs: withSpecs([["Fits", "A 5 lb chicken in the 5 qt, 7 lb in the 6.75 qt"]], IRON_SPECS),
    shape: { form: "pot", w: 780, h: 290, lid: 84, handles: "loops", oval: 1.16 },
    views: ["front", "top"],
    demand: 1.3,
  },
  {
    handle: "braiser",
    title: "Braiser",
    type: "Cast Iron",
    description:
      "Wide and shallow, so meat browns in one layer and the liquid reduces quickly. The domed lid keeps short ribs and shakshuka from drying out.",
    collections: ["cast-iron", "the-winter-table", "best-sellers"],
    sizeOption: "Size",
    sizes: [
      { value: "2.25 qt", priceCents: 25000, weightGrams: 4200, scale: 0.88 },
      { value: "3.5 qt", priceCents: 31000, weightGrams: 5300, scale: 1.04 },
    ],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Moss", "Clay", "Marigold"]),
    specs: withSpecs([["Cooking surface", "10 in or 12 in across"]], IRON_SPECS),
    shape: { form: "pot", w: 740, h: 170, lid: 100, handles: "loops" },
    views: ["front", "top"],
    demand: 1.9,
  },
  {
    handle: "skillet",
    title: "Enamelled Skillet",
    type: "Cast Iron",
    description:
      "A cast iron skillet with a matte black enamel interior that sears like bare iron and never needs seasoning. Two pour spouts and a helper grip on the 12 inch.",
    collections: ["cast-iron", "best-sellers"],
    sizeOption: "Size",
    sizes: [
      { value: "8 in", priceCents: 11000, weightGrams: 1700, scale: 0.78 },
      { value: "10 in", priceCents: 15000, weightGrams: 2400, scale: 0.92 },
      { value: "12 in", priceCents: 19000, weightGrams: 3300, scale: 1.06 },
    ],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Moss", "Clay"]),
    specs: withSpecs(
      [["Interior", "Matte black enamel"]],
      IRON_SPECS.filter((spec) => spec[0] !== "Interior"),
    ),
    shape: { form: "pot", w: 620, h: 92, lid: 0, handles: "long", inside: "#2f3134" },
    views: ["top", "front"],
    demand: 2.6,
  },
  {
    handle: "grill-pan",
    title: "Grill Pan",
    type: "Cast Iron",
    description:
      "High ridges lift a steak out of its fat and mark it the way an outdoor grate does. The matte black interior takes high heat without smoking off a seasoning.",
    collections: ["cast-iron"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 17000, weightGrams: 2900 }],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Clay", "Moss"]),
    specs: withSpecs(
      [["Size", "10.5 in square"], ["Interior", "Matte black enamel"]],
      IRON_SPECS.filter((spec) => spec[0] !== "Interior"),
    ),
    shape: { form: "pot", w: 640, h: 84, lid: 0, handles: "long", inside: "#2f3134", ridged: true },
    views: ["top", "front"],
    demand: 0.7,
  },
  {
    handle: "saucepan",
    title: "Saucepan",
    type: "Cast Iron",
    description:
      "For grains, sauces and soup for two. Cast iron holds a bare simmer without a hot spot under the middle, so custard and polenta do not catch.",
    collections: ["cast-iron"],
    sizeOption: "Size",
    sizes: [
      { value: "1.75 qt", priceCents: 18000, weightGrams: 2600, scale: 0.86 },
      { value: "2.5 qt", priceCents: 21500, weightGrams: 3200, scale: 1 },
    ],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Fog", "Clay"]),
    specs: IRON_SPECS,
    shape: { form: "pot", w: 430, h: 250, lid: 62, handles: "long" },
    views: ["front", "top"],
    demand: 1.1,
  },
  {
    handle: "stockpot",
    title: "Enamel Stockpot",
    type: "Cast Iron",
    description:
      "Enamel on carbon steel, so eight quarts of stock is still light enough to carry to the sink. A heavy base spreads the heat for pasta water and big batches of soup.",
    collections: ["cast-iron"],
    sizeOption: "Size",
    sizes: [
      { value: "8 qt", priceCents: 13000, weightGrams: 2700, scale: 0.9 },
      { value: "12 qt", priceCents: 16000, weightGrams: 3400, scale: 1.04 },
    ],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Fog"]),
    specs: [
      ["Material", "Enamel on 2 mm carbon steel"],
      ["Heat", "Oven safe to 450°F"],
      ["Cooktops", "Gas, electric, ceramic and induction"],
      ["Care", "Dishwasher safe"],
      ["Warranty", "10 years, for home use"],
    ],
    shape: { form: "pot", w: 540, h: 430, lid: 56, handles: "loops" },
    views: ["front", "top"],
    demand: 0.8,
  },
  {
    handle: "roasting-dish",
    title: "Cast Iron Roasting Dish",
    type: "Cast Iron",
    description:
      "A roasting dish that holds heat like a skillet, so potatoes crisp on the bottom while the top browns. Wide handles give oven mitts something to hold.",
    collections: ["cast-iron", "the-winter-table"],
    sizeOption: "Size",
    sizes: [
      { value: "Medium", priceCents: 16000, weightGrams: 3600, scale: 0.88 },
      { value: "Large", priceCents: 21000, weightGrams: 4800, scale: 1.04 },
    ],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Clay"]),
    specs: withSpecs([["Inside", "11 x 8 in or 14 x 10 in"]], IRON_SPECS),
    shape: { form: "dish", w: 720, h: 150, inside: "#f1e9d8" },
    views: ["front", "top"],
    demand: 0.9,
  },
  {
    handle: "bread-oven",
    title: "Bread Oven",
    type: "Cast Iron",
    description:
      "A low base and a tall dome that traps the steam a loaf gives off in its first twenty minutes. That steam is what makes a crackling crust in a home oven.",
    collections: ["cast-iron", "new-arrivals", "the-winter-table"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 29000, weightGrams: 5200 }],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Moss", "Marigold"]),
    specs: withSpecs([["Fits", "A 2 lb boule, up to 9 in across"]], IRON_SPECS),
    shape: { form: "cloche" },
    views: ["front"],
    demand: 1.5,
    launched: "2026-09",
  },
  {
    handle: "mini-cocottes",
    title: "Mini Cocottes, Set of 2",
    type: "Cast Iron",
    description:
      "Single servings of baked eggs, pot pie or molten cake, each under its own lid. They go straight from the oven to the plate.",
    collections: ["cast-iron"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 9000, weightGrams: 1900 }],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Clay", "Marigold"]),
    specs: withSpecs([["Capacity", "8 oz each"]], IRON_SPECS),
    shape: { form: "pot", w: 330, h: 170, lid: 52, handles: "loops", count: 2 },
    views: ["front", "top"],
    demand: 0.9,
  },
  {
    handle: "kettle",
    title: "Stovetop Kettle",
    type: "Cast Iron",
    description:
      "Enamel on steel with a walnut grip that stays cool. A wide base boils a full kettle quickly, and the short spout pours without dripping.",
    collections: ["cast-iron", "new-arrivals"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 12000, weightGrams: 1400 }],
    colorOption: "Color",
    colors: pick(ENAMEL, ["Ink", "Oat", "Moss", "Fog", "Marigold"]),
    specs: [
      ["Capacity", "1.7 qt"],
      ["Material", "Enamel on carbon steel, walnut grip"],
      ["Cooktops", "Gas, electric, ceramic and induction"],
      ["Care", "Hand wash, dry after use"],
      ["Warranty", "10 years, for home use"],
    ],
    shape: { form: "kettle" },
    views: ["front"],
    demand: 1.4,
    launched: "2026-06",
  },
  {
    handle: "dinner-plates",
    title: "Dinner Plates, Set of 4",
    type: "Stoneware",
    description:
      "A 10.5 inch plate with a low rim that keeps sauce on the plate. The satin glaze takes knife marks without showing them.",
    collections: ["stoneware", "the-winter-table", "best-sellers"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 7200, weightGrams: 3200 }],
    colorOption: "Glaze",
    colors: GLAZE,
    specs: withSpecs([["Size", "10.5 in across"]], STONE_SPECS),
    shape: { form: "plates", w: 560, count: 3 },
    views: ["top", "front"],
    demand: 2.2,
  },
  {
    handle: "salad-plates",
    title: "Salad Plates, Set of 4",
    type: "Stoneware",
    description: "The 8 inch plate for salad, toast and dessert. It stacks inside the dinner plate's rim.",
    collections: ["stoneware"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 6000, weightGrams: 2300 }],
    colorOption: "Glaze",
    colors: GLAZE,
    specs: withSpecs([["Size", "8 in across"]], STONE_SPECS),
    shape: { form: "plates", w: 460, count: 3 },
    views: ["top", "front"],
    demand: 1.2,
  },
  {
    handle: "pasta-bowls",
    title: "Pasta Bowls, Set of 4",
    type: "Stoneware",
    description:
      "Half plate, half bowl. Wide enough to twirl pasta against the side and deep enough for a grain salad or a stew.",
    collections: ["stoneware", "the-winter-table", "best-sellers"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 7600, weightGrams: 3000 }],
    colorOption: "Glaze",
    colors: GLAZE,
    specs: withSpecs([["Size", "9 in across, 28 oz"]], STONE_SPECS),
    shape: { form: "bowls", w: 520, h: 130, count: 2 },
    views: ["front"],
    demand: 1.8,
  },
  {
    handle: "cereal-bowls",
    title: "Everyday Bowls, Set of 4",
    type: "Stoneware",
    description: "The bowl for cereal, soup, rice and ice cream. A small foot keeps a hot bowl off the hand that holds it.",
    collections: ["stoneware"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 6400, weightGrams: 2400 }],
    colorOption: "Glaze",
    colors: GLAZE,
    specs: withSpecs([["Size", "6 in across, 20 oz"]], STONE_SPECS),
    shape: { form: "bowls", w: 400, h: 200, count: 2 },
    views: ["front"],
    demand: 1.5,
  },
  {
    handle: "mugs",
    title: "Stoneware Mugs",
    type: "Stoneware",
    description:
      "A 12 ounce mug with a handle that fits three fingers. The walls are thick enough to keep coffee warm through a slow morning.",
    collections: ["stoneware", "best-sellers"],
    sizeOption: "Set",
    sizes: [
      { value: "Set of 2", priceCents: 3800, weightGrams: 900 },
      { value: "Set of 4", priceCents: 6800, weightGrams: 1800 },
    ],
    colorOption: "Glaze",
    colors: GLAZE,
    specs: withSpecs([["Capacity", "12 oz"]], STONE_SPECS),
    shape: { form: "mugs", w: 250, h: 270, count: 2 },
    views: ["front"],
    demand: 2.4,
  },
  {
    handle: "baking-dish",
    title: "Stoneware Baking Dish",
    type: "Stoneware",
    description:
      "For lasagna, gratin and cobbler. Stoneware heats evenly, so the corners finish with the middle, and it comes to the table as the serving dish.",
    collections: ["stoneware", "the-winter-table"],
    sizeOption: "Size",
    sizes: [
      { value: "Small", priceCents: 4800, weightGrams: 1300, scale: 0.8 },
      { value: "Medium", priceCents: 6800, weightGrams: 1900, scale: 0.92 },
      { value: "Large", priceCents: 8800, weightGrams: 2700, scale: 1.04 },
    ],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Russet"]),
    specs: withSpecs([["Inside", "8 x 6, 11 x 8 or 13 x 9 in"]], STONE_SPECS),
    shape: { form: "dish", w: 700, h: 130 },
    views: ["front", "top"],
    demand: 1.3,
  },
  {
    handle: "pie-dish",
    title: "Pie Dish",
    type: "Stoneware",
    description: "A 9 inch dish with a fluted rim that gives a crimped crust something to hold. Deep enough for a double crust apple pie.",
    collections: ["stoneware", "the-winter-table"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 4600, weightGrams: 1200 }],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Russet"]),
    specs: withSpecs([["Size", "9 in across, 2 in deep"]], STONE_SPECS),
    shape: { form: "pie" },
    views: ["front"],
    demand: 1,
  },
  {
    handle: "ramekins",
    title: "Ramekins, Set of 4",
    type: "Stoneware",
    description: "Six ounce ramekins for custard, soufflé and mise en place. Ribbed sides help a soufflé climb.",
    collections: ["stoneware"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 4000, weightGrams: 1100 }],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Dusk"]),
    specs: withSpecs([["Capacity", "6 oz each"]], STONE_SPECS),
    shape: { form: "ramekins" },
    views: ["front"],
    demand: 0.7,
  },
  {
    handle: "mixing-bowls",
    title: "Mixing Bowls, Set of 3",
    type: "Stoneware",
    description:
      "Three bowls that nest: 1, 2.5 and 4 quarts. Heavy enough to stay put while you whisk with one hand and pour with the other.",
    collections: ["stoneware", "new-arrivals"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 9500, weightGrams: 3900 }],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Dusk"]),
    specs: withSpecs([["Sizes", "1 qt, 2.5 qt and 4 qt"]], STONE_SPECS),
    shape: { form: "nest", w: 330, h: 200, count: 3 },
    views: ["front"],
    demand: 1.2,
    launched: "2026-10",
  },
  {
    handle: "serving-platter",
    title: "Serving Platter",
    type: "Stoneware",
    description: "An oval platter with a shallow well that keeps the juices of a roast from running onto the table.",
    collections: ["stoneware", "the-winter-table"],
    sizeOption: "Size",
    sizes: [
      { value: "Medium", priceCents: 7000, weightGrams: 1500, scale: 0.86 },
      { value: "Large", priceCents: 9000, weightGrams: 2100, scale: 1 },
    ],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Russet"]),
    specs: withSpecs([["Size", "13 x 9 in or 16 x 11 in"]], STONE_SPECS),
    shape: { form: "platter", w: 760, count: 1 },
    views: ["top"],
    demand: 0.9,
  },
  {
    handle: "utensil-crock",
    title: "Utensil Crock",
    type: "Stoneware",
    description: "Holds a dozen spoons and spatulas beside the stove. A weighted base keeps it upright when you pull one out.",
    collections: ["stoneware", "kitchen-tools"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 4800, weightGrams: 1600 }],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Dusk"]),
    specs: withSpecs([["Size", "5 in across, 7 in tall"]], STONE_SPECS),
    shape: { form: "crock" },
    views: ["front"],
    demand: 0.8,
  },
  {
    handle: "butter-keeper",
    title: "Butter Keeper",
    type: "Stoneware",
    description: "Keeps a stick of butter soft on the counter and covered. The beech knob lifts with buttery fingers.",
    collections: ["stoneware"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 3600, weightGrams: 800 }],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Russet"]),
    specs: withSpecs([["Fits", "One 4 oz stick, American or European"]], STONE_SPECS),
    shape: { form: "keeper" },
    views: ["front"],
    demand: 0.9,
  },
  {
    handle: "salt-cellar",
    title: "Salt Cellar",
    type: "Stoneware",
    description: "A cellar wide enough for a three-finger pinch, with a beech lid that swings open with one hand and a small spoon.",
    collections: ["stoneware", "new-arrivals"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 3200, weightGrams: 500 }],
    colorOption: "Glaze",
    colors: pick(GLAZE, ["Chalk", "Sage", "Dusk"]),
    specs: withSpecs([["Capacity", "8 oz of flaky salt"]], STONE_SPECS),
    shape: { form: "cellar" },
    views: ["front"],
    demand: 1.1,
    launched: "2026-08",
  },
  {
    handle: "wooden-spoons",
    title: "Wooden Spoons, Set of 3",
    type: "Kitchen Tools",
    description:
      "A stirring spoon, a flat-edged scraper and a tasting spoon, each cut from one piece of wood. They are kind to enamel and get better with oil.",
    collections: ["kitchen-tools", "best-sellers"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 4200, weightGrams: 260 }],
    colorOption: "Material",
    colors: pick(WOOD, ["Beech", "Walnut"]),
    surcharge: { Walnut: 1600 },
    specs: [
      ["Length", "12 in, 12 in and 10 in"],
      ["Finish", "Food-safe oil"],
      ["Care", "Hand wash, oil now and then"],
    ],
    shape: { form: "spoons", count: 3 },
    views: ["top"],
    demand: 1.7,
  },
  {
    handle: "turner",
    title: "Wooden Turner",
    type: "Kitchen Tools",
    description: "A thin, angled edge that gets under a fried egg and scrapes up the browned bits without marking enamel.",
    collections: ["kitchen-tools"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 2400, weightGrams: 90 }],
    colorOption: "Material",
    colors: pick(WOOD, ["Beech", "Walnut"]),
    surcharge: { Walnut: 800 },
    specs: [
      ["Length", "12.5 in"],
      ["Finish", "Food-safe oil"],
      ["Care", "Hand wash, oil now and then"],
    ],
    shape: { form: "turner", count: 1 },
    views: ["top"],
    demand: 1,
  },
  {
    handle: "trivet",
    title: "Trivet",
    type: "Kitchen Tools",
    description: "Eight inches across, for a pot that comes to the table at 400 degrees. Cork is light, walnut is warm, cast iron lasts.",
    collections: ["kitchen-tools", "the-winter-table"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 2800, weightGrams: 300 }],
    colorOption: "Material",
    colors: pick(WOOD, ["Cork", "Walnut", "Cast Iron"]),
    surcharge: { Walnut: 1800, "Cast Iron": 2400 },
    specs: [
      ["Size", "8 in across"],
      ["Heat", "Safe under a pot at 500°F"],
      ["Feet", "Cork pads on the walnut and cast iron"],
    ],
    shape: { form: "trivet" },
    views: ["top"],
    demand: 1.2,
  },
  {
    handle: "lid-knob",
    title: "Lid Knob",
    type: "Kitchen Tools",
    description: "A replacement knob for any of our lids. One screw, included. Brass and steel are oven safe at any temperature.",
    collections: ["kitchen-tools"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 2200, weightGrams: 120 }],
    colorOption: "Material",
    colors: pick(WOOD, ["Brass", "Steel", "Matte Black"]),
    specs: [
      ["Fits", "Every lid we make"],
      ["Heat", "Brass and steel: no limit. Matte black: 500°F."],
      ["Includes", "Stainless screw and washer"],
    ],
    shape: { form: "knob" },
    views: ["front"],
    demand: 0.5,
  },
  {
    handle: "care-kit",
    title: "Cast Iron Care Kit",
    type: "Kitchen Tools",
    description: "Enamel cleaner, rim conditioning wax and a tampico brush. Takes off the marks metal tools leave and keeps the bare rim from rusting.",
    collections: ["kitchen-tools"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 3400, weightGrams: 520 }],
    colorOption: "",
    colors: [],
    specs: [
      ["Cleaner", "8 oz, plant based"],
      ["Wax", "2 oz, beeswax and flaxseed oil"],
      ["Brush", "Beech handle, tampico bristle"],
    ],
    shape: { form: "kit" },
    views: ["front"],
    demand: 1.1,
  },
  {
    handle: "serving-board",
    title: "Serving Board",
    type: "Kitchen Tools",
    description: "An end-to-end plank for bread, cheese and carving at the table. One side has a juice groove and the other is flat.",
    collections: ["kitchen-tools", "the-winter-table"],
    sizeOption: "Size",
    sizes: [
      { value: "Small", priceCents: 6800, weightGrams: 1100, scale: 0.82 },
      { value: "Large", priceCents: 11000, weightGrams: 2100, scale: 1 },
    ],
    colorOption: "Material",
    colors: pick(WOOD, ["Walnut", "Maple"]),
    specs: [
      ["Size", "14 x 8 in or 20 x 11 in"],
      ["Thickness", "1 in"],
      ["Finish", "Food-safe oil and wax"],
      ["Care", "Hand wash, oil monthly"],
    ],
    shape: { form: "board", w: 440 },
    views: ["top"],
    demand: 1.1,
  },
  {
    handle: "linen-apron",
    title: "Linen Apron",
    type: "Linens",
    description: "A cross-back apron that puts no weight on the neck. Two deep pockets and a loop for a towel.",
    collections: ["linens", "new-arrivals"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 7800, weightGrams: 380 }],
    colorOption: "Color",
    colors: LINEN,
    specs: withSpecs([["Size", "One size, 34 in long"]], LINEN_SPECS),
    shape: { form: "apron" },
    views: ["top"],
    demand: 1.3,
    launched: "2026-07",
  },
  {
    handle: "tea-towels",
    title: "Tea Towels, Set of 2",
    type: "Linens",
    description: "Linen dries glass without lint and dries itself on the oven handle in an hour. A woven stripe at each end.",
    collections: ["linens", "best-sellers"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 3200, weightGrams: 240 }],
    colorOption: "Color",
    colors: LINEN,
    specs: withSpecs([["Size", "20 x 28 in"]], LINEN_SPECS),
    shape: { form: "towels" },
    views: ["top"],
    demand: 2,
  },
  {
    handle: "pot-holders",
    title: "Pot Holders, Set of 2",
    type: "Linens",
    description: "Quilted linen over a cotton and silicone core, for the loop handles of a Dutch oven. A hanging loop on one corner.",
    collections: ["linens", "the-winter-table"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 2800, weightGrams: 200 }],
    colorOption: "Color",
    colors: LINEN,
    specs: withSpecs([["Size", "8 x 8 in"], ["Heat", "Holds 500°F for 15 seconds"]], LINEN_SPECS),
    shape: { form: "holders" },
    views: ["top"],
    demand: 1.4,
  },
  {
    handle: "oven-mitts",
    title: "Oven Mitts, Set of 2",
    type: "Linens",
    description: "Long enough to cover the wrist when you reach to the back of the oven. Quilted linen outside, terry inside.",
    collections: ["linens"],
    sizeOption: "",
    sizes: [{ value: "", priceCents: 3400, weightGrams: 260 }],
    colorOption: "Color",
    colors: LINEN,
    specs: withSpecs([["Size", "13 in long"], ["Heat", "Holds 500°F for 15 seconds"]], LINEN_SPECS),
    shape: { form: "mitts" },
    views: ["top"],
    demand: 1,
  },
];

/** The products whose list price is marked down, and by how much. */
export const ON_SALE: Record<string, number> = {
  "grill-pan": 0.15,
  "stockpot": 0.2,
  "salad-plates": 0.15,
  "oven-mitts": 0.2,
};

export interface DemoCollection {
  handle: string;
  title: string;
  description: string;
}

export const COLLECTIONS: DemoCollection[] = [
  {
    handle: "cast-iron",
    title: "Cast Iron",
    description: "Enamelled cast iron, poured and finished by hand. It sears, braises, bakes and goes to the table.",
  },
  {
    handle: "stoneware",
    title: "Stoneware",
    description: "Plates, bowls and bakers in four satin glazes that mix on one table.",
  },
  {
    handle: "kitchen-tools",
    title: "Kitchen Tools",
    description: "Wood, cork and brass. The small things that look after the big ones.",
  },
  {
    handle: "linens",
    title: "Linens",
    description: "Stone washed flax linen for hands, handles and hot pans.",
  },
  {
    handle: "the-winter-table",
    title: "The Winter Table",
    description: "What we cook in from November to March: slow braises, roast vegetables, bread and pie.",
  },
  {
    handle: "new-arrivals",
    title: "New Arrivals",
    description: "The pieces we added this year.",
  },
  {
    handle: "best-sellers",
    title: "Best Sellers",
    description: "What most kitchens start with.",
  },
];

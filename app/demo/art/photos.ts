import type { DemoProduct, Swatch } from "../catalog";
import {
  Drawn,
  Shape,
  apronTop,
  boardTop,
  bowlsFront,
  cellarFront,
  clocheFront,
  crockFront,
  dishFront,
  dishTop,
  holdersTop,
  keeperFront,
  kettleFront,
  kitFront,
  knobFront,
  mittsTop,
  mugsFront,
  pieFront,
  platesFront,
  platesTop,
  potFront,
  potTop,
  ramekinsFront,
  towelsTop,
  trivetTop,
  utensilsTop,
} from "./forms";
import { Canvas, FLOOR, HEIGHT, WIDTH, floorShadow, place, tableShadow } from "./paint";

/*
 * The photos of one product: a studio shot of each color from the front or
 * from above, a second view of the first color, and the colors side by
 * side. Each photo is a complete SVG file, 4 wide by 5 high.
 */

/** One photo as the catalog stores it. */
export interface DemoPhoto {
  /** The color or material the photo shows, or "" for a photo of every one. */
  color: string;
  alt: string;
  svg: string;
}

type Draw = (canvas: Canvas, color: string, shape: Shape) => Drawn;

const FRONT: Record<string, Draw> = {
  pot: potFront,
  cloche: clocheFront,
  kettle: kettleFront,
  dish: dishFront,
  plates: platesFront,
  bowls: bowlsFront,
  nest: bowlsFront,
  mugs: mugsFront,
  ramekins: ramekinsFront,
  crock: crockFront,
  cellar: cellarFront,
  keeper: keeperFront,
  pie: pieFront,
  knob: knobFront,
  kit: (canvas) => kitFront(canvas),
};

const TOP: Record<string, Draw> = {
  pot: potTop,
  dish: dishTop,
  plates: platesTop,
  platter: platesTop,
  spoons: utensilsTop,
  turner: utensilsTop,
  trivet: trivetTop,
  board: boardTop,
  apron: apronTop,
  towels: towelsTop,
  holders: holdersTop,
  mitts: mittsTop,
};

/* A pair of the same small pot, one a step behind the other. */
function pair(canvas: Canvas, color: string, shape: Shape, draw: Draw): Drawn {
  const one = draw(canvas, color, { ...shape, count: 1 });
  const back = place(one.shapes, one.width * 0.56, -34, 0.94);
  const front = place(one.shapes, -one.width * 0.5, 0, 1);

  return { shapes: back + front, width: one.width * 2 };
}

function drawFront(canvas: Canvas, color: string, shape: Shape): Drawn {
  const draw = FRONT[shape.form];

  if (shape.form === "pot" && (shape.count ?? 1) > 1) {
    return pair(canvas, color, shape, draw);
  }

  return draw(canvas, color, shape);
}

/* The largest an object is drawn across the photo. */
const HERO_WIDTH = 980;

function frontPhoto(color: string, shape: Shape, title: string): string {
  const canvas = new Canvas();
  const drawn = drawFront(canvas, color, shape);
  const scale = Math.min(1.36, HERO_WIDTH / drawn.width);
  const x = WIDTH / 2 - (drawn.shift ?? 0) * scale;
  const shadow = place(floorShadow(drawn.width * 0.82), drawn.shift ?? 0, 0);
  const shapes = place(shadow + drawn.shapes, x, FLOOR, scale);

  return canvas.svg(shapes, title);
}

function topPhoto(color: string, shape: Shape, title: string): string {
  const canvas = new Canvas();
  const drawn = TOP[shape.form](canvas, color, shape);
  const scale = Math.min(1.25, HERO_WIDTH / (drawn.width * 1.1));
  const x = WIDTH / 2 - (drawn.shift ?? 0) * scale;
  const y = HEIGHT / 2 - 10 - (drawn.shift ?? 0) * scale * 0.55;
  const shapes = place(tableShadow(drawn.outline ?? "") + drawn.shapes, x, y, scale);

  return canvas.svgTop(shapes, title);
}

/* Every color of a product in one photo: a row on the floor, or a grid on the table. */
function lineupPhoto(product: DemoProduct, title: string): string {
  const canvas = new Canvas();
  const colors = product.colors;
  const front = product.views[0] === "front";

  if (front) {
    const shapes = colors.map((swatch, at) => {
      const drawn = drawFront(canvas, swatch.hex, product.shape);
      const scale = Math.min(0.66, (WIDTH * 1.5) / colors.length / drawn.width);
      const row = at % 2;
      const spread = 0.86 - (drawn.width * scale) / WIDTH;
      const x = WIDTH * (0.5 + (at / (colors.length - 1) - 0.5) * spread) - (drawn.shift ?? 0) * scale;
      const y = FLOOR - 120 + row * 190;
      const shadow = place(floorShadow(drawn.width * 0.82), drawn.shift ?? 0, 0);

      return { y, svg: place(shadow + drawn.shapes, x, y, scale) };
    });

    shapes.sort((a, b) => a.y - b.y);

    return canvas.svg(shapes.map((each) => each.svg).join(""), title);
  }

  const columns = colors.length > 2 ? 2 : 1;
  const rows = Math.ceil(colors.length / columns);

  const shapes = colors.map((swatch, at) => {
    const drawn = TOP[product.shape.form](canvas, swatch.hex, product.shape);
    const cellWidth = WIDTH / columns;
    const cellHeight = HEIGHT / rows;
    const scale = Math.min(cellWidth, cellHeight) * 0.74 / drawn.width;
    const x = cellWidth * ((at % columns) + 0.5) - (drawn.shift ?? 0) * scale;
    const y = cellHeight * (Math.floor(at / columns) + 0.5) - (drawn.shift ?? 0) * scale * 0.55;

    return place(tableShadow(drawn.outline ?? "") + drawn.shapes, x, y, scale);
  });

  return canvas.svgTop(shapes.join(""), title);
}

function viewPhoto(view: "front" | "top", color: string, shape: Shape, title: string): string {
  return view === "front" ? frontPhoto(color, shape, title) : topPhoto(color, shape, title);
}

function named(product: DemoProduct, swatch: Swatch | null): string {
  return swatch ? `${product.title} in ${swatch.name}` : product.title;
}

/** The photos of a product, in the order its gallery shows them. */
export function photosOf(product: DemoProduct): DemoPhoto[] {
  const photos: DemoPhoto[] = [];
  const main = product.views[0];
  const second = product.views[1];
  const swatches: (Swatch | null)[] = product.colors.length > 0 ? product.colors : [null];

  for (const swatch of swatches) {
    const color = swatch?.hex ?? "#888888";
    const alt = named(product, swatch);

    photos.push({
      color: swatch?.name ?? "",
      alt,
      svg: viewPhoto(main, color, product.shape, alt),
    });

    if (second) {
      const words = second === "top" ? "from above" : "from the side";

      photos.push({
        color: swatch?.name ?? "",
        alt: `${alt}, ${words}`,
        svg: viewPhoto(second, color, product.shape, `${alt}, ${words}`),
      });
    }
  }

  if (product.colors.length >= 3) {
    const names = product.colors.map((swatch) => swatch.name).join(", ");
    const alt = `${product.title} in ${names}`;

    photos.push({ color: "", alt, svg: lineupPhoto(product, alt) });
  }

  return photos;
}

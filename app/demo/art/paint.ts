/*
 * The paint box of the product photo generator: color math, gradients and
 * the studio every photo is taken in. Every photo is an SVG drawn by this
 * folder, so the demo ships no third-party image.
 */

/** The size of every photo: 4 wide by 5 high. */
export const WIDTH = 1200;
export const HEIGHT = 1500;

/** Where the floor meets the wall, and where an object stands. */
export const HORIZON = 960;
export const FLOOR = 1120;

/** The materials that are not an enamel or a glaze color. */
export const MATERIALS: Record<string, string> = {
  Beech: "#d8b98c",
  Walnut: "#6f4d38",
  Maple: "#e6cfa6",
  Cork: "#c9a57c",
  "Cast Iron": "#3a3d41",
  Brass: "#c8a25a",
  Steel: "#b9bdc2",
  "Matte Black": "#2c2d30",
};

export const CREAM = "#f1e9d8";
export const IRON = "#2f3134";
export const BRASS = "#c8a25a";

function channels(hex: string): number[] {
  const value = hex.replace("#", "");

  return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16));
}

/** A color between two colors: 0 is the first, 1 is the second. */
export function mix(from: string, to: string, amount: number): string {
  const a = channels(from);
  const b = channels(to);

  const parts = a.map((value, at) => {
    const mixed = Math.round(value + (b[at] - value) * amount);

    return mixed.toString(16).padStart(2, "0");
  });

  return `#${parts.join("")}`;
}

export function lighten(color: string, amount: number): string {
  return mix(color, "#ffffff", amount);
}

export function darken(color: string, amount: number): string {
  return mix(color, "#14110d", amount);
}

/** A number with at most one decimal, so the files stay small. */
export function n(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/**
 * One photo being drawn. It hands out gradient ids, so a shape asks for
 * "the enamel of this color" and gets a fill.
 */
export class Canvas {
  private defs: string[] = [];
  private count = 0;

  private add(def: (id: string) => string): string {
    this.count += 1;

    const id = `g${this.count}`;

    this.defs.push(def(id));

    return `url(#${id})`;
  }

  /** A gradient across (or down) a shape, from a list of [offset, color]. */
  linear(stops: [number, string][], vertical: boolean = false): string {
    const marks = stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join("");
    const end = vertical ? 'x2="0" y2="1"' : 'x2="1" y2="0"';

    return this.add((id) => `<linearGradient id="${id}" x1="0" y1="0" ${end}>${marks}</linearGradient>`);
  }

  radial(stops: [number, string][], cx: number = 0.38, cy: number = 0.32): string {
    const marks = stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join("");

    return this.add((id) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.8">${marks}</radialGradient>`);
  }

  /** A clip that keeps what is drawn inside a shape, such as the stitching of a quilted square. */
  clip(shape: string): string {
    return this.add((id) => `<clipPath id="${id}">${shape}</clipPath>`);
  }

  /** A glossy surface lit from the upper left: enamel, glaze. */
  gloss(color: string): string {
    return this.linear([
      [0, lighten(color, 0.3)],
      [0.22, lighten(color, 0.1)],
      [0.6, color],
      [1, darken(color, 0.34)],
    ]);
  }

  /** A matte surface lit from the upper left: wood, linen, iron. */
  matte(color: string): string {
    return this.linear([
      [0, lighten(color, 0.14)],
      [0.5, color],
      [1, darken(color, 0.2)],
    ]);
  }

  /** The same surfaces seen from above. */
  glossTop(color: string): string {
    return this.radial([
      [0, lighten(color, 0.26)],
      [0.45, color],
      [1, darken(color, 0.26)],
    ]);
  }

  matteTop(color: string): string {
    return this.radial([
      [0, lighten(color, 0.12)],
      [0.6, color],
      [1, darken(color, 0.16)],
    ]);
  }

  /** The finished file: the studio, then the shapes. */
  svg(shapes: string, title: string): string {
    const filters = [
      '<filter id="soft" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="22"/></filter>',
      '<filter id="haze" x="-10%" y="-400%" width="120%" height="900%"><feGaussianBlur stdDeviation="30"/></filter>',
      '<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>',
    ];

    const wall = this.linear([[0, "#f4f0e9"], [1, "#e9e3d8"]], true);
    const floor = this.linear([[0, "#ddd5c7"], [1, "#e7e0d4"]], true);

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">`,
      `<title>${title}</title>`,
      `<defs>${filters.join("")}${this.defs.join("")}</defs>`,
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="${wall}"/>`,
      `<rect y="${HORIZON}" width="${WIDTH}" height="${HEIGHT - HORIZON}" fill="${floor}"/>`,
      `<rect y="${HORIZON - 14}" width="${WIDTH}" height="28" fill="#cfc6b6" opacity="0.5" filter="url(#haze)"/>`,
      shapes,
      "</svg>",
    ].join("");
  }

  /** The same studio seen from straight above: one flat surface. */
  svgTop(shapes: string, title: string): string {
    const filters = [
      '<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26"/></filter>',
      '<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>',
    ];

    const table = this.radial([[0, "#f1ece3"], [1, "#e2dacd"]], 0.4, 0.35);

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">`,
      `<title>${title}</title>`,
      `<defs>${filters.join("")}${this.defs.join("")}</defs>`,
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="${table}"/>`,
      shapes,
      "</svg>",
    ].join("");
  }
}

/** The soft shadow an object standing on the floor leaves under itself. */
export function floorShadow(width: number): string {
  return [
    `<ellipse cx="18" cy="6" rx="${n(width * 0.56)}" ry="${n(width * 0.075)}" fill="#3b3226" opacity="0.26" filter="url(#soft)"/>`,
    `<ellipse cx="0" cy="2" rx="${n(width * 0.44)}" ry="${n(width * 0.02 + 5)}" fill="#2a231a" opacity="0.32" filter="url(#glow)"/>`,
  ].join("");
}

/** The shadow of an object lying on the table, seen from above. */
export function tableShadow(shape: string): string {
  return `<g transform="translate(22 30)" fill="#3b3226" opacity="0.24" filter="url(#soft)">${shape}</g>`;
}

/** A group moved to a place and scaled. */
export function place(shapes: string, x: number, y: number, scale: number = 1, turn: number = 0): string {
  const rotate = turn === 0 ? "" : ` rotate(${turn})`;

  return `<g transform="translate(${n(x)} ${n(y)}) scale(${scale})${rotate}">${shapes}</g>`;
}

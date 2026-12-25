import { BRASS, CREAM, Canvas, IRON, MATERIALS, darken, lighten, n } from "./paint";

/*
 * The shapes of the product line. A front form is drawn standing on the
 * floor: its origin is the middle of its base, and up is negative y. A top
 * form is drawn lying on the table, seen from above: its origin is its
 * center. Light comes from the upper left in both.
 */

/** A drawn shape and how much room it takes. */
export interface Drawn {
  shapes: string;

  /** The width of the base, for the shadow under a front form. */
  width: number;

  /** For a top form: the outline that casts the shadow. */
  outline?: string;

  /** How far the middle of the whole shape is from its origin, for a shape with a handle to one side. */
  shift?: number;
}

/** What a product looks like: the form and its proportions. */
export interface Shape {
  form: string;

  /** Width and height of the body, in the units of the photo (1200 wide). */
  w?: number;
  h?: number;

  /** The height of a lid's dome, or 0 for an open vessel. */
  lid?: number;
  handles?: "loops" | "long" | "none";

  /** The inside of an open vessel: cream enamel or black. */
  inside?: string;

  /** How many pieces the photo shows, for a set. */
  count?: number;

  /** How much wider than deep the vessel is from above: 1.25 for an oval. */
  oval?: number;

  /** True for a square pan with ridges. */
  ridged?: boolean;
}

function highlight(x: number, y: number, width: number, height: number, strength: number = 0.24): string {
  const rx = n(Math.min(width, height) / 2);

  return `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${rx}" fill="#fff" opacity="${strength}" filter="url(#glow)"/>`;
}

/* A round body with a flat top edge and a rounded base. */
function vesselPath(half: number, height: number, taper: number, radius: number): string {
  const foot = half - taper;

  return [
    `M${n(-half)},${n(-height)}`,
    `L${n(half)},${n(-height)}`,
    `L${n(foot)},${n(-radius)}`,
    `Q${n(foot)},0 ${n(foot - radius)},0`,
    `L${n(-foot + radius)},0`,
    `Q${n(-foot)},0 ${n(-foot)},${n(-radius)}`,
    "Z",
  ].join(" ");
}

function knob(canvas: Canvas, y: number, size: number = 1): string {
  const brass = canvas.gloss(BRASS);

  return [
    `<rect x="${n(-15 * size)}" y="${n(y - 24 * size)}" width="${n(30 * size)}" height="${n(28 * size)}" fill="${canvas.matte(darken(BRASS, 0.2))}"/>`,
    `<ellipse cx="0" cy="${n(y - 30 * size)}" rx="${n(50 * size)}" ry="${n(19 * size)}" fill="${brass}"/>`,
    `<ellipse cx="${n(-14 * size)}" cy="${n(y - 36 * size)}" rx="${n(20 * size)}" ry="${n(5 * size)}" fill="#fff" opacity="0.45"/>`,
  ].join("");
}

/** A pot, pan or kettle body seen from the front, with or without its lid. */
export function potFront(canvas: Canvas, color: string, shape: Shape): Drawn {
  const width = shape.w ?? 700;
  const height = shape.h ?? 330;
  const lid = shape.lid ?? 0;
  const half = width / 2;
  const top = -height;
  const parts: string[] = [];
  const enamel = canvas.gloss(color);
  const shade = canvas.gloss(darken(color, 0.12));

  if (shape.handles === "loops") {
    const y = top + height * 0.14;

    parts.push(`<rect x="${n(-half - 64)}" y="${n(y)}" width="110" height="44" rx="22" fill="${shade}"/>`);
    parts.push(`<rect x="${n(half - 46)}" y="${n(y)}" width="110" height="44" rx="22" fill="${shade}"/>`);
  }

  if (shape.handles === "long") {
    const y = top + 14;

    parts.push(
      `<g transform="rotate(-7 ${n(half)} ${n(y + 20)})">` +
        `<rect x="${n(half - 30)}" y="${n(y)}" width="${n(width * 0.62 + 60)}" height="40" rx="20" fill="${shade}"/>` +
        `<circle cx="${n(half + width * 0.62)}" cy="${n(y + 20)}" r="8" fill="${darken(color, 0.5)}" opacity="0.6"/>` +
        "</g>",
    );
  }

  parts.push(`<path d="${vesselPath(half, height, width * 0.035, Math.min(height * 0.34, 84))}" fill="${enamel}"/>`);
  parts.push(highlight(-half * 0.74, top + 34, width * 0.06, Math.max(height - 96, 20)));

  if (lid > 0) {
    const rim = top - 12;

    parts.push(`<rect x="${n(-half - 8)}" y="${n(rim)}" width="${n(width + 16)}" height="24" rx="12" fill="${canvas.matte(CREAM)}"/>`);
    parts.push(
      `<path d="M${n(-half - 2)},${n(rim)} C${n(-half + 30)},${n(rim - lid * 1.3)} ${n(half - 30)},${n(rim - lid * 1.3)} ${n(half + 2)},${n(rim)} Z" fill="${enamel}"/>`,
    );
    parts.push(`<ellipse cx="${n(-half * 0.42)}" cy="${n(rim - lid * 0.55)}" rx="${n(half * 0.3)}" ry="${n(lid * 0.16)}" fill="#fff" opacity="0.2" filter="url(#glow)"/>`);
    parts.push(knob(canvas, rim - lid * 0.96));
  } else {
    const inside = shape.inside ?? CREAM;

    parts.push(`<ellipse cx="0" cy="${n(top)}" rx="${n(half)}" ry="${n(Math.max(width * 0.045, 14))}" fill="${canvas.matte(lighten(color, 0.1))}"/>`);
    parts.push(`<ellipse cx="0" cy="${n(top + 3)}" rx="${n(half - 12)}" ry="${n(Math.max(width * 0.045, 14) - 7)}" fill="${canvas.linear([[0, darken(inside, 0.3)], [1, inside]])}"/>`);
  }

  if (shape.handles === "long") {
    return { shapes: parts.join(""), width: width * 1.66, shift: width * 0.33 };
  }

  return { shapes: parts.join(""), width: width + 60 };
}

/** The same vessel from above: the lid with its knob, or the open inside. */
export function potTop(canvas: Canvas, color: string, shape: Shape): Drawn {
  const radius = (shape.w ?? 700) * 0.46;
  const parts: string[] = [];
  const shade = canvas.matteTop(darken(color, 0.1));
  let outline = `<circle r="${n(radius)}"/>`;

  if (shape.handles === "loops") {
    const tab = `<rect x="${n(-radius - 70)}" y="-62" width="${n(radius * 2 + 140)}" height="124" rx="50"`;

    parts.push(`${tab} fill="${shade}"/>`);
    outline += `${tab}/>`;
  }

  if (shape.handles === "long") {
    const arm = `<rect x="${n(radius - 30)}" y="-30" width="${n(radius * 1.25)}" height="60" rx="30" transform="rotate(32)"`;

    parts.push(`${arm} fill="${shade}"/>`);
    outline += `${arm}/>`;
  }

  if (shape.ridged) {
    return ridgedTop(canvas, color, radius, parts);
  }

  parts.push(`<circle r="${n(radius)}" fill="${canvas.glossTop(color)}"/>`);

  if ((shape.lid ?? 0) > 0) {
    parts.push(`<circle r="${n(radius * 0.9)}" fill="none" stroke="${darken(color, 0.3)}" stroke-width="4" opacity="0.35"/>`);
    parts.push(`<circle r="${n(radius * 0.6)}" fill="none" stroke="${lighten(color, 0.3)}" stroke-width="3" opacity="0.3"/>`);
    parts.push(`<circle r="${n(radius * 0.36)}" fill="none" stroke="${darken(color, 0.3)}" stroke-width="3" opacity="0.3"/>`);
    parts.push(`<circle cx="8" cy="12" r="${n(radius * 0.17)}" fill="#2a231a" opacity="0.3" filter="url(#glow)"/>`);
    parts.push(`<circle r="${n(radius * 0.15)}" fill="${canvas.glossTop(BRASS)}"/>`);
    parts.push(`<circle cx="${n(-radius * 0.04)}" cy="${n(-radius * 0.05)}" r="${n(radius * 0.05)}" fill="#fff" opacity="0.5"/>`);
  } else {
    const inside = shape.inside ?? CREAM;

    parts.push(`<circle r="${n(radius * 0.92)}" fill="${canvas.radial([[0, inside], [0.7, inside], [1, darken(inside, 0.3)]], 0.55, 0.6)}"/>`);
    parts.push(`<circle r="${n(radius * 0.7)}" fill="none" stroke="${darken(inside, 0.25)}" stroke-width="3" opacity="0.25"/>`);
  }

  parts.push(`<ellipse cx="${n(-radius * 0.45)}" cy="${n(-radius * 0.52)}" rx="${n(radius * 0.2)}" ry="${n(radius * 0.07)}" fill="#fff" opacity="0.3" filter="url(#glow)" transform="rotate(-38 ${n(-radius * 0.45)} ${n(-radius * 0.52)})"/>`);

  if (shape.handles === "long") {
    return { shapes: parts.join(""), width: radius * 3, outline, shift: radius * 0.42 };
  }

  if (shape.oval) {
    const squash = `<g transform="scale(${shape.oval} ${n(1 / shape.oval)})">`;

    return { shapes: `${squash}${parts.join("")}</g>`, width: radius * 2 * shape.oval, outline: `${squash}${outline}</g>` };
  }

  return { shapes: parts.join(""), width: radius * 2, outline };
}

/* A square grill pan from above: ridges across a black interior. */
function ridgedTop(canvas: Canvas, color: string, radius: number, parts: string[]): Drawn {
  const side = radius * 1.8;
  const body = `<rect x="${n(-side / 2)}" y="${n(-side / 2)}" width="${n(side)}" height="${n(side)}" rx="${n(side * 0.16)}"`;
  const inner = side - 44;

  parts.push(`${body} fill="${canvas.glossTop(color)}"/>`);
  parts.push(`<rect x="${n(-inner / 2)}" y="${n(-inner / 2)}" width="${n(inner)}" height="${n(inner)}" rx="${n(side * 0.13)}" fill="${canvas.matteTop(IRON)}"/>`);

  for (let x = -inner / 2 + 46; x < inner / 2 - 30; x += 44) {
    parts.push(`<rect x="${n(x)}" y="${n(-inner / 2 + 34)}" width="14" height="${n(inner - 68)}" rx="7" fill="#4a4d52"/>`);
    parts.push(`<rect x="${n(x + 2)}" y="${n(-inner / 2 + 38)}" width="4" height="${n(inner - 76)}" rx="2" fill="#fff" opacity="0.14"/>`);
  }

  return { shapes: parts.join(""), width: radius * 3, outline: `${body}/>`, shift: radius * 0.42 };
}

/** A bread oven: a shallow base under a tall dome with a loop on top. */
export function clocheFront(canvas: Canvas, color: string): Drawn {
  const enamel = canvas.gloss(color);
  const base = potFront(canvas, color, { form: "pot", w: 640, h: 96, handles: "loops" });

  const dome = [
    `<path d="M-286,-104 C-286,-470 286,-470 286,-104 Z" fill="${enamel}"/>`,
    `<rect x="-300" y="-116" width="600" height="24" rx="12" fill="${canvas.matte(CREAM)}"/>`,
    `<path d="M-52,-372 C-52,-440 52,-440 52,-372" fill="none" stroke="${canvas.gloss(BRASS)}" stroke-width="20" stroke-linecap="round"/>`,
    highlight(-212, -330, 40, 190),
  ];

  return { shapes: base.shapes + dome.join(""), width: 700 };
}

/** A stovetop kettle. */
export function kettleFront(canvas: Canvas, color: string): Drawn {
  const enamel = canvas.gloss(color);
  const wood = canvas.matte(MATERIALS.Walnut);

  const parts = [
    `<path d="M196,-250 C300,-268 330,-330 372,-392 L404,-372 C362,-290 322,-190 212,-166 Z" fill="${canvas.gloss(darken(color, 0.1))}"/>`,
    `<path d="M-250,0 C-296,-110 -250,-330 -118,-352 L118,-352 C250,-330 296,-110 250,0 Z" fill="${enamel}"/>`,
    `<rect x="-128" y="-368" width="256" height="24" rx="12" fill="${canvas.matte(CREAM)}"/>`,
    `<path d="M-116,-366 C-96,-410 96,-410 116,-366 Z" fill="${enamel}"/>`,
    knob(canvas, -386, 0.7),
    `<path d="M-206,-318 C-190,-590 190,-590 206,-318" fill="none" stroke="${canvas.matte(IRON)}" stroke-width="18" stroke-linecap="round"/>`,
    `<rect x="-96" y="-538" width="192" height="42" rx="21" fill="${wood}"/>`,
    highlight(-196, -290, 34, 200),
  ];

  return { shapes: parts.join(""), width: 560 };
}

/** A rectangular roasting or baking dish from the front. */
export function dishFront(canvas: Canvas, color: string, shape: Shape): Drawn {
  const width = shape.w ?? 760;
  const height = shape.h ?? 170;
  const half = width / 2;
  const inside = shape.inside ?? lighten(color, 0.5);

  const parts = [
    `<rect x="${n(-half - 62)}" y="${n(-height - 4)}" width="${n(width + 124)}" height="40" rx="20" fill="${canvas.gloss(darken(color, 0.12))}"/>`,
    `<path d="${vesselPath(half, height, width * 0.05, 46)}" fill="${canvas.gloss(color)}"/>`,
    `<ellipse cx="0" cy="${n(-height)}" rx="${n(half)}" ry="20" fill="${canvas.matte(lighten(color, 0.12))}"/>`,
    `<ellipse cx="0" cy="${n(-height + 3)}" rx="${n(half - 14)}" ry="12" fill="${canvas.linear([[0, darken(inside, 0.25)], [1, inside]])}"/>`,
    highlight(-half * 0.8, -height + 30, 30, Math.max(height - 70, 16)),
  ];

  return { shapes: parts.join(""), width: width + 80 };
}

/** The dish from above: a rounded rectangle inside a rounded rectangle. */
export function dishTop(canvas: Canvas, color: string, shape: Shape): Drawn {
  const width = shape.w ?? 760;
  const depth = width * 0.64;
  const inside = shape.inside ?? lighten(color, 0.5);
  const tabs = `<rect x="${n(-width / 2 - 56)}" y="-80" width="${n(width + 112)}" height="160" rx="56"`;
  const body = `<rect x="${n(-width / 2)}" y="${n(-depth / 2)}" width="${n(width)}" height="${n(depth)}" rx="90"`;

  const parts = [
    `${tabs} fill="${canvas.matteTop(darken(color, 0.1))}"/>`,
    `${body} fill="${canvas.glossTop(color)}"/>`,
    `<rect x="${n(-width / 2 + 34)}" y="${n(-depth / 2 + 34)}" width="${n(width - 68)}" height="${n(depth - 68)}" rx="62" fill="${canvas.radial([[0, inside], [0.75, inside], [1, darken(inside, 0.28)]], 0.55, 0.6)}"/>`,
    highlight(-width / 2 + 70, -depth / 2 + 12, width * 0.3, 12, 0.35),
  ];

  return { shapes: parts.join(""), width, outline: `${tabs}/>${body}/>` };
}

/** One plate from above. */
function plate(canvas: Canvas, color: string, radius: number): string {
  return [
    `<circle r="${n(radius)}" fill="${canvas.glossTop(color)}"/>`,
    `<circle r="${n(radius * 0.97)}" fill="none" stroke="${darken(color, 0.35)}" stroke-width="3" opacity="0.25"/>`,
    `<circle r="${n(radius * 0.7)}" fill="${canvas.radial([[0, lighten(color, 0.12)], [0.8, color], [1, darken(color, 0.16)]], 0.5, 0.5)}"/>`,
    `<ellipse cx="${n(-radius * 0.5)}" cy="${n(-radius * 0.62)}" rx="${n(radius * 0.22)}" ry="${n(radius * 0.05)}" fill="#fff" opacity="0.4" filter="url(#glow)" transform="rotate(-38 ${n(-radius * 0.5)} ${n(-radius * 0.62)})"/>`,
  ].join("");
}

/** A set of plates or one platter from above, fanned so each one shows. */
export function platesTop(canvas: Canvas, color: string, shape: Shape): Drawn {
  const radius = (shape.w ?? 620) / 2;
  const count = shape.count ?? 1;
  const squash = shape.form === "platter" ? 0.68 : 1;
  const parts: string[] = [];
  const outlines: string[] = [];

  for (let at = 0; at < count; at += 1) {
    const x = (at - (count - 1) / 2) * radius * 0.42;
    const y = (at - (count - 1) / 2) * radius * 0.5;
    const move = `transform="translate(${n(x)} ${n(y)}) scale(1 ${squash})"`;

    if (at > 0) {
      parts.push(`<g ${move}><circle cx="-10" cy="-14" r="${n(radius)}" fill="#2a231a" opacity="0.22" filter="url(#glow)"/></g>`);
    }

    parts.push(`<g ${move}>${plate(canvas, color, radius)}</g>`);
    outlines.push(`<circle r="${n(radius)}" ${move}/>`);
  }

  return { shapes: parts.join(""), width: radius * (2 + (count - 1) * 0.45), outline: outlines.join("") };
}

/** A stack of plates from the front. */
export function platesFront(canvas: Canvas, color: string, shape: Shape): Drawn {
  const width = shape.w ?? 620;
  const count = shape.count ?? 4;
  const parts: string[] = [];

  for (let at = 0; at < count; at += 1) {
    const y = -at * 30;

    parts.push(`<path d="M${n(-width / 2)},${y - 26} L${n(width / 2)},${y - 26} C${n(width / 2 - 40)},${y - 4} ${n(width * 0.2)},${y} ${n(width * 0.16)},${y} L${n(-width * 0.16)},${y} C${n(-width * 0.2)},${y} ${n(-width / 2 + 40)},${y - 4} ${n(-width / 2)},${y - 26} Z" fill="${canvas.gloss(color)}"/>`);
    parts.push(`<rect x="${n(-width / 2)}" y="${y - 32}" width="${n(width)}" height="10" rx="5" fill="${canvas.matte(lighten(color, 0.18))}"/>`);
  }

  return { shapes: parts.join(""), width };
}

/* One bowl from the front: a deep curve on a small foot. */
function bowl(canvas: Canvas, color: string, width: number, height: number): string {
  const half = width / 2;
  const inside = lighten(color, 0.14);

  return [
    `<rect x="${n(-half * 0.36)}" y="-16" width="${n(half * 0.72)}" height="16" rx="5" fill="${canvas.matte(darken(color, 0.2))}"/>`,
    `<path d="M${n(-half)},${n(-height)} L${n(half)},${n(-height)} C${n(half)},${n(-height * 0.3)} ${n(half * 0.5)},-12 ${n(half * 0.34)},-12 L${n(-half * 0.34)},-12 C${n(-half * 0.5)},-12 ${n(-half)},${n(-height * 0.3)} ${n(-half)},${n(-height)} Z" fill="${canvas.gloss(color)}"/>`,
    `<ellipse cx="0" cy="${n(-height)}" rx="${n(half)}" ry="${n(width * 0.04)}" fill="${canvas.matte(lighten(color, 0.2))}"/>`,
    `<ellipse cx="0" cy="${n(-height + 3)}" rx="${n(half - 10)}" ry="${n(width * 0.04 - 6)}" fill="${canvas.linear([[0, darken(inside, 0.3)], [1, inside]])}"/>`,
    highlight(-half * 0.74, -height + 26, width * 0.05, height * 0.42),
  ].join("");
}

/** A bowl, or a nest or pair of bowls, from the front. */
export function bowlsFront(canvas: Canvas, color: string, shape: Shape): Drawn {
  const width = shape.w ?? 520;
  const height = shape.h ?? 230;
  const count = shape.count ?? 1;

  if (shape.form === "nest") {
    const sizes = [1, 0.8, 0.62].slice(0, count);
    const parts = sizes.map((size, at) => {
      const x = (at - 1) * width * 0.74 + (at === 0 ? width * 0.1 : 0);

      return `<g transform="translate(${n(x)} 0)">${bowl(canvas, color, width * size, height * size)}</g>`;
    });

    return { shapes: parts.join(""), width: width * 2.1 };
  }

  if (count > 1) {
    const back = `<g transform="translate(${n(width * 0.44)} -30) scale(0.92)">${bowl(canvas, darken(color, 0.06), width, height)}</g>`;
    const front = `<g transform="translate(${n(-width * 0.3)} 0)">${bowl(canvas, color, width, height)}</g>`;

    return { shapes: back + front, width: width * 1.7 };
  }

  return { shapes: bowl(canvas, color, width, height), width };
}

/* One mug from the front, its handle to the right. */
function mug(canvas: Canvas, color: string, width: number, height: number): string {
  const half = width / 2;
  const inside = lighten(color, 0.16);

  return [
    `<path d="M${n(half - 10)},${n(-height * 0.78)} C${n(half + width * 0.5)},${n(-height * 0.8)} ${n(half + width * 0.5)},${n(-height * 0.2)} ${n(half - 14)},${n(-height * 0.24)}" fill="none" stroke="${canvas.gloss(darken(color, 0.1))}" stroke-width="${n(width * 0.12)}" stroke-linecap="round"/>`,
    `<path d="${vesselPath(half, height, width * 0.05, 40)}" fill="${canvas.gloss(color)}"/>`,
    `<ellipse cx="0" cy="${n(-height)}" rx="${n(half)}" ry="${n(width * 0.07)}" fill="${canvas.matte(lighten(color, 0.2))}"/>`,
    `<ellipse cx="0" cy="${n(-height + 3)}" rx="${n(half - 9)}" ry="${n(width * 0.07 - 6)}" fill="${canvas.linear([[0, darken(inside, 0.35)], [1, inside]])}"/>`,
    highlight(-half * 0.72, -height + 30, width * 0.07, height * 0.6),
  ].join("");
}

/** A mug, a pair of mugs, ramekins, a crock or a salt cellar from the front. */
export function mugsFront(canvas: Canvas, color: string, shape: Shape): Drawn {
  const width = shape.w ?? 250;
  const height = shape.h ?? 280;
  const count = shape.count ?? 2;

  if (count === 1) {
    return { shapes: mug(canvas, color, width, height), width: width * 1.3 };
  }

  const back = `<g transform="translate(${n(width * 0.72)} -26) scale(0.94)">${mug(canvas, darken(color, 0.05), width, height)}</g>`;
  const front = `<g transform="translate(${n(-width * 0.62)} 0)">${mug(canvas, color, width, height)}</g>`;

  return { shapes: back + front, width: width * 2.7 };
}

/* A plain cylinder: a ramekin, a crock, a cellar. */
function cup(canvas: Canvas, color: string, width: number, height: number, ribs: boolean): string {
  const half = width / 2;
  const inside = lighten(color, 0.16);
  const parts = [`<path d="${vesselPath(half, height, width * 0.04, 26)}" fill="${canvas.gloss(color)}"/>`];

  if (ribs) {
    for (let x = -half + 22; x < half - 10; x += 26) {
      parts.push(`<rect x="${n(x)}" y="${n(-height + 22)}" width="5" height="${n(height - 50)}" rx="2.5" fill="${darken(color, 0.3)}" opacity="0.16"/>`);
    }
  }

  parts.push(`<ellipse cx="0" cy="${n(-height)}" rx="${n(half)}" ry="${n(width * 0.06)}" fill="${canvas.matte(lighten(color, 0.2))}"/>`);
  parts.push(`<ellipse cx="0" cy="${n(-height + 3)}" rx="${n(half - 9)}" ry="${n(width * 0.06 - 6)}" fill="${canvas.linear([[0, darken(inside, 0.35)], [1, inside]])}"/>`);
  parts.push(highlight(-half * 0.74, -height + 24, width * 0.06, height * 0.55));

  return parts.join("");
}

/* The blade of a turner: wide at its slanted edge, narrow at the neck, with three slots. */
function turnerBlade(wood: string, fill: string, top: number): string {
  const edge = top - 96;
  const neck = top + 64;
  const slots: string[] = [];

  for (const x of [-22, 0, 22]) {
    slots.push(`<rect x="${n(x - 4)}" y="${n(edge + 44)}" width="8" height="74" rx="4" fill="${darken(wood, 0.45)}" opacity="0.5"/>`);
  }

  return [
    `<path d="M-58,${n(edge + 6)} Q-58,${n(edge - 6)} -46,${n(edge - 4)} L50,${n(edge + 12)} Q60,${n(edge + 14)} 58,${n(edge + 26)} L30,${n(neck - 20)} Q24,${n(neck)} 11,${n(neck + 10)} L-11,${n(neck + 10)} Q-24,${n(neck)} -30,${n(neck - 20)} Z" fill="${fill}"/>`,
    slots.join(""),
  ].join("");
}

function utensil(canvas: Canvas, wood: string, length: number, head: "spoon" | "turner"): string {
  const fill = canvas.matte(wood);
  const top = -length;

  const end = head === "spoon"
    ? `<ellipse cx="0" cy="${n(top)}" rx="44" ry="66" fill="${fill}"/><ellipse cx="-4" cy="${n(top + 4)}" rx="28" ry="46" fill="${darken(wood, 0.2)}" opacity="0.35"/>`
    : turnerBlade(wood, fill, top);

  return `<rect x="-11" y="${n(top)}" width="22" height="${n(length)}" rx="11" fill="${fill}"/>${end}`;
}

/** Ramekins in a row. */
export function ramekinsFront(canvas: Canvas, color: string): Drawn {
  const one = cup(canvas, color, 210, 120, true);
  const parts = [
    `<g transform="translate(250 -22) scale(0.92)">${cup(canvas, darken(color, 0.06), 210, 120, true)}</g>`,
    `<g transform="translate(-130 -120)">${one}</g>`,
    `<g transform="translate(-130 0)">${one}</g>`,
    `<g transform="translate(118 0)">${one}</g>`,
  ];

  return { shapes: parts.join(""), width: 620 };
}

/** A crock that holds wooden utensils. */
export function crockFront(canvas: Canvas, color: string): Drawn {
  const parts = [
    place(utensil(canvas, MATERIALS.Beech, 330, "spoon"), -60, -250, -12),
    place(utensil(canvas, MATERIALS.Walnut, 350, "turner"), 20, -250, 6),
    place(utensil(canvas, MATERIALS.Maple, 300, "spoon"), 84, -250, 20),
    cup(canvas, color, 300, 330, false),
  ];

  return { shapes: parts.join(""), width: 340 };
}

function place(shapes: string, x: number, y: number, turn: number): string {
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn})">${shapes}</g>`;
}

/** A salt cellar with a wooden lid swung open and a small spoon. */
export function cellarFront(canvas: Canvas, color: string): Drawn {
  const wood = canvas.matte(MATERIALS.Beech);

  const parts = [
    cup(canvas, color, 300, 170, false),
    `<ellipse cx="-4" cy="-172" rx="120" ry="10" fill="#fbf8f2"/>`,
    `<g transform="rotate(-9 150 -180)"><rect x="-10" y="-214" width="330" height="30" rx="15" fill="${wood}"/></g>`,
    `<g transform="translate(290 0)"><rect x="-60" y="-14" width="170" height="14" rx="7" fill="${wood}"/><ellipse cx="-70" cy="-10" rx="34" ry="12" fill="${wood}"/></g>`,
  ];

  return { shapes: parts.join(""), width: 640, shift: 90 };
}

/** A butter keeper: a low tray under a deep cover with a knob. */
export function keeperFront(canvas: Canvas, color: string): Drawn {
  const enamel = canvas.gloss(color);

  const parts = [
    `<rect x="-300" y="-34" width="600" height="34" rx="17" fill="${canvas.gloss(darken(color, 0.1))}"/>`,
    `<path d="M-250,-34 L-250,-170 Q-250,-214 -206,-214 L206,-214 Q250,-214 250,-170 L250,-34 Z" fill="${enamel}"/>`,
    `<rect x="-17" y="-236" width="34" height="26" fill="${canvas.matte(darken(MATERIALS.Beech, 0.2))}"/>`,
    `<ellipse cx="0" cy="-242" rx="50" ry="18" fill="${canvas.matte(MATERIALS.Beech)}"/>`,
    highlight(-222, -188, 30, 120),
  ];

  return { shapes: parts.join(""), width: 620 };
}

/** A pie dish from the front: a wide flare with a fluted edge. */
export function pieFront(canvas: Canvas, color: string): Drawn {
  const parts = [`<path d="M-340,-120 L340,-120 L258,0 L-258,0 Z" fill="${canvas.gloss(color)}"/>`];

  for (let x = -310; x < 320; x += 44) {
    parts.push(`<path d="M${x},-120 L${n(x * 0.78)},-6" stroke="${darken(color, 0.3)}" stroke-width="5" opacity="0.2"/>`);
  }

  parts.push(`<ellipse cx="0" cy="-120" rx="340" ry="22" fill="${canvas.matte(lighten(color, 0.2))}"/>`);
  parts.push(`<ellipse cx="0" cy="-117" rx="322" ry="14" fill="${canvas.linear([[0, darken(lighten(color, 0.4), 0.2)], [1, lighten(color, 0.4)]])}"/>`);

  return { shapes: parts.join(""), width: 600 };
}

/** Wooden spoons or a turner, lying on the table. */
export function utensilsTop(canvas: Canvas, wood: string, shape: Shape): Drawn {
  const count = shape.count ?? 3;
  const heads: ("spoon" | "turner")[] = shape.form === "turner" ? ["turner"] : ["spoon", "turner", "spoon"];
  const parts: string[] = [];
  const outlines: string[] = [];

  // One turner alone is drawn larger and laid across the photo, so the
  // blade and its slots can be seen.
  if (count === 1) {
    const length = 500;
    const one = `<g transform="rotate(28) scale(1.7) translate(0 ${n(length / 2 + 20)})">${utensil(canvas, wood, length, heads[0])}`;
    const grain = `<rect x="-3" y="${n(-length + 90)}" width="2" height="${n(length - 130)}" fill="${darken(wood, 0.3)}" opacity="0.25"/>`;

    return { shapes: `${one}${grain}</g>`, width: 760, outline: `${one}</g>` };
  }

  for (let at = 0; at < count; at += 1) {
    const x = (at - (count - 1) / 2) * 170;
    const turn = (at - (count - 1) / 2) * 7 + 14;
    const length = 640 - at * 40;
    const one = `<g transform="translate(${n(x)} ${n(length / 2 + 30)}) rotate(${n(turn)})">${utensil(canvas, wood, length, heads[at % heads.length])}`;

    parts.push(`${one}<rect x="-3" y="${n(-length + 80)}" width="2" height="${n(length - 120)}" fill="${darken(wood, 0.3)}" opacity="0.25"/></g>`);
    outlines.push(`${one}</g>`);
  }

  return { shapes: parts.join(""), width: 600, outline: outlines.join("") };
}

/** A round trivet from above. */
export function trivetTop(canvas: Canvas, material: string): Drawn {
  const fill = canvas.matteTop(material);
  const parts = [`<circle r="300" fill="${fill}"/>`];
  const hole = "#e9e3d8";

  for (let at = 0; at < 8; at += 1) {
    parts.push(`<path d="M0,-70 L46,-236 A244,244 0 0 0 -46,-236 Z" fill="${hole}" transform="rotate(${at * 45})"/>`);
  }

  parts.push(`<circle r="300" fill="none" stroke="${darken(material, 0.3)}" stroke-width="5" opacity="0.4"/>`);
  parts.push(`<circle r="52" fill="${fill}"/>`);

  return { shapes: parts.join(""), width: 600, outline: '<circle r="300"/>' };
}

/** A lid knob, close up, on the curve of a lid. */
export function knobFront(canvas: Canvas, material: string): Drawn {
  const metal = canvas.gloss(material);

  const parts = [
    `<path d="M-520,60 C-300,-70 300,-70 520,60 L520,120 L-520,120 Z" fill="${canvas.gloss("#2b3440")}"/>`,
    `<rect x="-62" y="-150" width="124" height="130" fill="${canvas.gloss(darken(material, 0.18))}"/>`,
    `<ellipse cx="0" cy="-22" rx="96" ry="22" fill="${canvas.gloss(darken(material, 0.1))}"/>`,
    `<ellipse cx="0" cy="-170" rx="210" ry="74" fill="${metal}"/>`,
    `<ellipse cx="-60" cy="-196" rx="90" ry="20" fill="#fff" opacity="0.45" filter="url(#glow)"/>`,
  ];

  return { shapes: parts.join(""), width: 760 };
}

/** A cutting and serving board from above. */
export function boardTop(canvas: Canvas, wood: string, shape: Shape): Drawn {
  const width = shape.w ?? 520;
  const length = width * 1.7;
  const body = `<rect x="${n(-width / 2)}" y="${n(-length / 2)}" width="${n(width)}" height="${n(length)}" rx="56"`;
  const parts = [`${body} fill="${canvas.matte(wood)}"/>`];

  for (let at = 0; at < 9; at += 1) {
    const x = -width / 2 + 30 + at * (width - 60) / 8;

    parts.push(`<path d="M${n(x)},${n(-length / 2 + 40)} C${n(x + 14)},${n(-length / 6)} ${n(x - 12)},${n(length / 6)} ${n(x + 6)},${n(length / 2 - 40)}" fill="none" stroke="${darken(wood, 0.3)}" stroke-width="2.5" opacity="0.28"/>`);
  }

  parts.push(`<circle cx="0" cy="${n(-length / 2 + 62)}" r="22" fill="#e6dfd3"/>`);
  parts.push(`<circle cx="0" cy="${n(-length / 2 + 62)}" r="22" fill="none" stroke="${darken(wood, 0.4)}" stroke-width="3" opacity="0.4"/>`);

  return { shapes: `<g transform="rotate(-14)">${parts.join("")}</g>`, width, outline: `<g transform="rotate(-14)">${body}/></g>` };
}

/** A care kit: a bottle of oil, a tin of wax and a brush. */
export function kitFront(canvas: Canvas): Drawn {
  const amber = "#8a5a2b";
  const label = "#efe7d6";

  const parts = [
    `<g transform="translate(-190 0)">`,
    `<rect x="-34" y="-420" width="68" height="70" rx="8" fill="${canvas.matte(IRON)}"/>`,
    `<path d="M-90,0 L-90,-270 Q-90,-346 -40,-356 L40,-356 Q90,-346 90,-270 L90,0 Z" fill="${canvas.gloss(amber)}"/>`,
    `<rect x="-90" y="-230" width="180" height="150" fill="${label}"/>`,
    `<rect x="-58" y="-196" width="116" height="10" fill="${IRON}"/><rect x="-58" y="-170" width="76" height="6" fill="${IRON}" opacity="0.5"/>`,
    highlight(-70, -330, 18, 300),
    "</g>",
    `<g transform="translate(110 0)">`,
    `<rect x="-140" y="-110" width="280" height="110" rx="14" fill="${canvas.gloss("#b9bdc2")}"/>`,
    `<rect x="-146" y="-128" width="292" height="40" rx="12" fill="${canvas.gloss("#cfd2d6")}"/>`,
    `<rect x="-90" y="-70" width="180" height="46" fill="${label}"/>`,
    "</g>",
    `<g transform="translate(330 0)">`,
    `<rect x="-26" y="-330" width="52" height="250" rx="26" fill="${canvas.matte(MATERIALS.Beech)}"/>`,
    `<rect x="-44" y="-100" width="88" height="100" rx="8" fill="${canvas.matte("#d9c9a6")}"/>`,
    "</g>",
  ];

  return { shapes: parts.join(""), width: 760 };
}

/** A linen apron, hung flat. */
export function apronTop(canvas: Canvas, color: string): Drawn {
  const cloth = canvas.matte(color);
  const body = `<path d="M-150,-470 L150,-470 L190,-250 Q200,-200 330,-170 L330,520 L-330,520 L-330,-170 Q-200,-200 -190,-250 Z"`;

  const parts = [
    `<path d="M-140,-460 C-140,-700 140,-700 140,-460" fill="none" stroke="${darken(color, 0.15)}" stroke-width="26"/>`,
    `<path d="M-328,-150 L-520,-90 M328,-150 L520,-90" stroke="${darken(color, 0.15)}" stroke-width="24" stroke-linecap="round"/>`,
    `${body} fill="${cloth}"/>`,
    `<rect x="-190" y="60" width="380" height="230" rx="6" fill="${darken(color, 0.07)}" opacity="0.8"/>`,
    `<path d="M0,60 L0,290" stroke="${darken(color, 0.25)}" stroke-width="3" opacity="0.5"/>`,
    `<path d="M-250,-120 C-240,120 -262,330 -250,510 M220,-130 C236,100 214,320 232,512" fill="none" stroke="${darken(color, 0.3)}" stroke-width="4" opacity="0.14"/>`,
  ];

  return { shapes: parts.join(""), width: 1080, outline: `${body}/>` };
}

/** Two folded tea towels, one on the other. */
export function towelsTop(canvas: Canvas, color: string): Drawn {
  const under = `<rect x="-330" y="-250" width="560" height="640" rx="14" transform="rotate(-7)"`;
  const over = `<rect x="-240" y="-330" width="560" height="640" rx="14" transform="rotate(5)"`;
  const stripe = lighten(color, 0.55);

  const parts = [
    `${under} fill="${canvas.matte(darken(color, 0.08))}"/>`,
    `<g transform="rotate(5)"><rect x="-236" y="-320" width="560" height="640" rx="14" fill="#2a231a" opacity="0.2" filter="url(#glow)"/></g>`,
    `${over} fill="${canvas.matte(color)}"/>`,
    `<g transform="rotate(5)" fill="${stripe}" opacity="0.85">`,
    `<rect x="-240" y="180" width="560" height="14"/><rect x="-240" y="212" width="560" height="5"/><rect x="-240" y="-240" width="560" height="5"/>`,
    "</g>",
    `<g transform="rotate(5)"><path d="M-240,-10 L320,-10" stroke="${darken(color, 0.3)}" stroke-width="3" opacity="0.2"/></g>`,
  ];

  return { shapes: parts.join(""), width: 640, outline: `${under}/>${over}/>` };
}

/* A quilted square with a hanging loop. */
function quilted(canvas: Canvas, color: string, size: number): string {
  const half = size / 2;
  const square = `<rect x="${n(-half)}" y="${n(-half)}" width="${n(size)}" height="${n(size)}" rx="46"`;
  const stitches: string[] = [];

  for (let at = -3; at <= 3; at += 1) {
    const offset = at * size / 4.2;

    stitches.push(`M${n(offset - half)},${n(half)} L${n(offset + half)},${n(-half)}`);
    stitches.push(`M${n(offset - half)},${n(-half)} L${n(offset + half)},${n(half)}`);
  }

  return [
    `<path d="M${n(half - 70)},${n(-half)} C${n(half - 40)},${n(-half - 90)} ${n(half + 50)},${n(-half - 60)} ${n(half)},${n(-half + 40)}" fill="none" stroke="${darken(color, 0.15)}" stroke-width="16"/>`,
    `${square} fill="${canvas.matte(color)}"/>`,
    `<path d="${stitches.join(" ")}" stroke="${darken(color, 0.35)}" stroke-width="3" opacity="0.22" clip-path="${canvas.clip(`${square}/>`)}"/>`,
    `<rect x="${n(-half + 10)}" y="${n(-half + 10)}" width="${n(size - 20)}" height="${n(size - 20)}" rx="38" fill="none" stroke="${lighten(color, 0.4)}" stroke-width="4" opacity="0.5" stroke-dasharray="14 10"/>`,
  ].join("");
}

/** A pair of pot holders. */
export function holdersTop(canvas: Canvas, color: string): Drawn {
  const back = `<g transform="translate(110 -130) rotate(9)">`;
  const front = `<g transform="translate(-90 120) rotate(-6)">`;

  const parts = [
    `${back}${quilted(canvas, darken(color, 0.07), 470)}</g>`,
    `${front}<rect x="-228" y="-222" width="470" height="470" rx="46" fill="#2a231a" opacity="0.2" filter="url(#glow)"/>${quilted(canvas, color, 470)}</g>`,
  ];

  const outline = `${back}<rect x="-235" y="-235" width="470" height="470" rx="46"/></g>${front}<rect x="-235" y="-235" width="470" height="470" rx="46"/></g>`;

  return { shapes: parts.join(""), width: 700, outline };
}

/** A pair of oven mitts. */
export function mittsTop(canvas: Canvas, color: string): Drawn {
  const mitt = "M-130,330 L-130,-60 C-130,-330 150,-330 150,-60 L150,-20 C176,-110 270,-90 250,0 C236,70 190,130 150,170 L150,330 Z";
  const cuff = lighten(color, 0.5);

  function one(fill: string): string {
    return [
      `<path d="${mitt}" fill="${fill}"/>`,
      `<rect x="-130" y="250" width="280" height="80" fill="${cuff}" opacity="0.9"/>`,
      `<path d="M-60,230 L-60,-90 M10,230 L10,-140 M80,230 L80,-90" stroke="${darken(color, 0.35)}" stroke-width="3" opacity="0.18"/>`,
    ].join("");
  }

  const back = `<g transform="translate(170 -40) rotate(14) scale(-1.15 1.15)">`;
  const front = `<g transform="translate(-170 40) rotate(-10) scale(1.15)">`;

  const parts = [
    `${back}${one(canvas.matte(darken(color, 0.07)))}</g>`,
    `${front}${one(canvas.matte(color))}</g>`,
  ];

  return {
    shapes: parts.join(""),
    width: 700,
    outline: `${back}<path d="${mitt}"/></g>${front}<path d="${mitt}"/></g>`,
  };
}

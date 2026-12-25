/*
 * Writes every product photo to a folder as .svg files with an index.html
 * contact sheet, so the art can be looked at without the database:
 *
 *   elements run app/demo/preview.ts
 *
 * The folder is PREVIEW_DIR, or the system's temporary folder. Nothing is
 * written inside the project, where a new file would start a build.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { photosOf } from "./art/photos";
import { PRODUCTS } from "./catalog";

function main(): void {
  const folder = process.env.PREVIEW_DIR ?? join(tmpdir(), "store-photos");
  const only = process.env.PREVIEW_ONLY ?? "";
  const cells: string[] = [];
  let bytes = 0;
  let count = 0;

  mkdirSync(folder, { recursive: true });

  for (const product of PRODUCTS) {
    if (only !== "" && !only.split(",").includes(product.handle)) {
      continue;
    }

    photosOf(product).forEach((photo, at) => {
      const name = `${product.handle}-${at}.svg`;

      writeFileSync(join(folder, name), photo.svg);
      cells.push(`<figure><img src="${name}" width="300" height="375"><figcaption>${photo.alt}</figcaption></figure>`);
      bytes += photo.svg.length;
      count += 1;
    });
  }

  const page = [
    "<!doctype html><meta charset='utf-8'><title>Store photos</title>",
    "<style>body{margin:16px;font:12px system-ui;display:grid;grid-template-columns:repeat(4,300px);gap:12px}",
    "figure{margin:0}img{display:block}</style>",
    cells.join(""),
  ].join("");

  writeFileSync(join(folder, "index.html"), page);
  console.log(`${count} photos, ${Math.round(bytes / 1024)} KB, in ${folder}`);
  process.exit(0);
}

main();

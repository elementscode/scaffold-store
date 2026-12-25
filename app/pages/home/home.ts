import * as storeCatalog from "@elements/store-catalog";
import type { ProductCard } from "@elements/store-catalog/models";
import { photo as photoLink } from "#app/shared/links";

/* What the home page shows. Every product, photo and collection is read
   from the catalog, so the page follows what the merchant changes. */

/** A photo the page draws itself: the hero, and the photo of a collection's tile. */
export interface HomePhoto {
  url: string;
  width: number;
  height: number;
  alt: string;
}

/** One of the four collections under the hero, with a photo that stands for it. */
export interface HomeTile {
  handle: string;
  title: string;
  description: string;
  photo: HomePhoto | null;
}

/** A row of product cards under a heading, with the collection it comes from. */
export interface HomeShelf {
  handle: string;
  title: string;
  description: string;
  cards: ProductCard[];
  total: number;
}

export interface HomeData {
  hero: HomePhoto | null;
  tiles: HomeTile[];
  featured: HomeShelf | null;
  arrivals: HomeShelf | null;
}

/* The photo the hero shows, by the product's handle and the photo's alt text. */
const HERO = { handle: "round-dutch-oven", alt: "Round Dutch Oven in Clay" };

/* The collections under the hero, each with the photo that stands for it. */
const TILES = [
  { collection: "cast-iron", handle: "braiser", alt: "Braiser in Moss" },
  { collection: "stoneware", handle: "mugs", alt: "Stoneware Mugs in Sage" },
  { collection: "kitchen-tools", handle: "wooden-spoons", alt: "Wooden Spoons, Set of 3 in Walnut" },
  { collection: "linens", handle: "tea-towels", alt: "Tea Towels, Set of 2 in Rust" },
];

/* A product's photo with a given alt text, or its first photo, or null when the product is gone. */
function photoOf(handle: string, alt: string): HomePhoto | null {
  let productId = "";

  try {
    productId = storeCatalog.findProductByHandle(handle).id;
  } catch {
    return null;
  }

  const photos = storeCatalog.listPhotos(productId);
  const photo = photos.find((each) => each.alt === alt) ?? photos[0];

  if (!photo) {
    return null;
  }

  return {
    url: photoLink(photo.id, photo.version),
    width: photo.width,
    height: photo.height,
    alt: photo.alt,
  };
}

/* The first four products of a collection, or null when the store has no such collection. */
function shelfOf(handle: string): HomeShelf | null {
  const collection = storeCatalog.listCollections().find((each) => each.handle === handle);

  if (!collection) {
    return null;
  }

  const page = storeCatalog.productCards({ collectionHandle: handle, limit: 4 });

  return {
    handle,
    title: collection.title,
    description: collection.description,
    cards: page.cards,
    total: page.total,
  };
}

/**
 * Loads the home page.
 *
 * @server
 */
export function loadHome(): HomeData {
  const collections = storeCatalog.listCollections();

  const tiles = TILES.flatMap((tile) => {
    const collection = collections.find((each) => each.handle === tile.collection);

    if (!collection) {
      return [];
    }

    return [
      {
        handle: collection.handle,
        title: collection.title,
        description: collection.description,
        photo: photoOf(tile.handle, tile.alt),
      },
    ];
  });

  return {
    hero: photoOf(HERO.handle, HERO.alt),
    tiles,
    featured: shelfOf("the-winter-table"),
    arrivals: shelfOf("new-arrivals"),
  };
}

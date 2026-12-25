import { Request, Response } from "@elements/app";
import load from "@elements/store-orders/pages/order";
import { booksOf, orderRecords } from "#app/shared/books/effects";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

export default function route(req: Request, res: Response) {
  requireStaff();

  const data = load(req, res);

  return new html({
    shell: shellFor(req),
    data,
    // What the sale and each refund posted, for a person who may read the books.
    books: booksOf(orderRecords(data.order)),
  });
}

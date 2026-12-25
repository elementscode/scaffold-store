import { Request, Response } from "@elements/app";
import load from "@elements/accounting-ledger/pages/books-check";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

/* Runs every check of the books and shows the report. The same check runs
   each morning as a job: app/jobs/check-books.ts. */
export default function route(req: Request, res: Response) {
  requireStaff();

  return new html({
    shell: shellFor(req),
    // The heading is the page's name in the sidebar.
    data: { ...load(req, res), title: "Books Check" },
  });
}

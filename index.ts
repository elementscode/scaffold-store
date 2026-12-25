import "./setup";
import { App, isDeployMachine } from "@elements/app";
import config from "#config";
import { CheckBooksJob } from "#app/jobs/check-books";
import * as storeInventory from "@elements/store-inventory";
import forbidden from "#app/pages/errors/forbidden";
import notFound from "#app/pages/errors/not-found";
import unhandled from "#app/pages/errors/unhandled";
import { DEV_ROUTES, ROUTES, mount, mountRoute } from "#app/routes";

const app = new App();

// Every route and the middleware in front of them are in app/routes.ts:
// who may open what is decided there, and each route is one row of its
// list.
mount(app, ROUTES);

// Each email as a page, to look at before one is sent. A deploy machine
// has no such routes.
if (!isDeployMachine()) {
  for (const route of DEV_ROUTES) {
    mountRoute(app, route);
  }
}

// A hold on stock lasts as long as a payment page does. This lets go of the
// holds of shoppers who never came back, so the units can be bought again.
app.cron("every 1m", "release expired stock holds", () => storeInventory.releaseExpired());

// Every rule of the books is checked each morning. A failed check fails
// the job, and the Books Check page shows which rows broke it.
app.cron("every day at 6am", "check the books", () => new CheckBooksJob().schedule());

app.error((req, res, err) => {
  switch (err.statusCode) {
    case 403:
      return forbidden(req, res, err);

    case 404:
      return notFound(req, res, err);

    default:
      return unhandled(req, res, err);
  }
});

app.start(config);

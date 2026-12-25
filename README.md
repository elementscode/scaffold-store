# Store

Store is a scaffold for a business that sells products online: a storefront
with a product catalog, a cart and a checkout, and a merchant side with
orders, shipping, refunds, inventory, sales metrics and the books.

Install Elements and run this scaffold from its page:
https://elements.dev/scaffolds/store

## Sign-Ins

The app runs at `http://localhost:4200` with no keys, and its database starts
with the demo data of a store that sells cookware: the products with their
photos, and fourteen months of orders with their shipments, refunds, stock
and journal entries, ending on the day the database is created. Shoppers use
the store at `/`. The merchant's own people work at `/b`.

Sign in with one click as a demo user: the sign-in page, `/signin`, lists
three on a card. Every demo user's password is `demo-password`.

- Ingrid Solheim, Owner. Roles `staff` and `owner`: every page under `/b`,
  with the books, the email pages, the shipping and tax rates, and Users.
- Mateo Reyes, Staff. Role `staff`: orders, customers, products,
  collections, inventory, metrics and support.
- Nora Whitfield, Customer: the store and her own orders under `/account`.

## Tour

1. Open a collection, `/collections/cast-iron`, and filter it by color or
   price.
2. Open a product, `/products/round-dutch-oven`, pick a size and a color,
   and press "Add to cart". The page says whether that variant is in stock.
3. Open the cart, `/cart`, and check out at `/checkout` with an email, an
   address and a shipping method, as a guest or signed in.
4. "Continue to payment" opens the test payment page, where "Pay" records
   the order as paid and shows the order's confirmation page.
5. Sign in as Ingrid Solheim. Orders, `/b/orders`, lists the new order
   first. Its page has the items, the payment and the journal entry the
   payment posted.
6. On the order's page, "Fulfill" records a shipment and "Refund" refunds
   lines or an amount, with a choice to put the units back in stock.
7. Inventory, `/b/inventory`, lists each variant's units on hand, reserved
   and available, lowest first.
8. Statements, `/b/books/statements`, is the income statement and the
   balance sheet, with sales, shipping income, refunds and the cost of goods
   sold. Metrics, `/b/metrics`, has revenue, orders, cart conversion and
   returning customers.

## Features

- Storefront. Collections with filters by color and price, product pages
  with photos, sizes and colors, search, a cart drawer and a cart page.
- Checkout. A shopper checks out as a guest or signed in, with shipping
  rates by destination and subtotal, and sales tax. The test payment page
  completes an order with no keys set, and a Stripe key turns on Stripe
  Checkout.
- Orders. The merchant ships an order in one or more shipments and refunds
  lines or an amount. The shopper gets an email when the order is paid and
  when it ships, and follows it under `/account`.
- Inventory. A placed order holds its units for 30 minutes, a paid order
  sells them, and a refund returns them. The Inventory page flags a variant
  at 5 units or fewer.
- Books. A paid order posts its sale, shipping, tax and processing fee as
  one journal entry in the same database transaction as the payment, and a
  refund posts the reverse entry. The order pages, the stock and the
  financial statements show the same money. The Books Check page,
  `/b/books/check`, checks every posted transaction.
- Metrics. Revenue, orders, average order value, cart conversion, returning
  customers, top products and low stock, counted from the orders, the carts
  and the stock.
- Support. A shopper files a request at `/help`, signed in or as a guest,
  and the merchant's people answer under `/b/support`.

## Packages

- `@elements/auth`: the users, their roles and the role checks a route calls.
- `@elements/auth-password`: sign in with an email and a password, sign up
  and the reset link.
- `@elements/email`: every email the scaffold sends, with a layout, a log and
  a suppression list.
- `@elements/store-catalog`: products with options, variants, photos and
  collections, the shopper's product pages and the merchant's product editor.
- `@elements/store-inventory`: the stock of each variant and the holds on
  stock for unpaid orders.
- `@elements/store-cart`: the cart, the cart drawer and the cart page.
- `@elements/store-orders`: the checkout, payment, shipments, refunds,
  shipping and tax rates, and the two order emails.
- `@elements/accounting-ledger`: the double-entry books and the financial
  statements.
- `@elements/metrics-store`: revenue, orders, cart conversion, top products
  and low stock on one page.
- `@elements/community-issues`: customer support requests, filed under
  `/help` and answered under `/b/support`.
- `@elements/ui`: the templates and styles every page is made of.

## Connections

`setup/packages.ts` has one `configure` call for each package. A package
reports an event by calling a hook, a function passed to its `configure`
call, and the hook calls another package. The functions the hooks call are
in `app/shared/wiring.ts`.

- A placed order holds its stock: `onPlaced` of `storeOrders.configure` is
  `holdStock`, which calls `storeInventory.reserve`.
- A paid order sells its stock, posts a journal entry and marks its cart
  ordered: `onPaid` is `orderPaid`, which calls `storeInventory.commit`,
  `accountingLedger.postPayment` and `storeCart.markOrdered`.
- A refund posts the reverse entry and returns the units to stock: `onRefunded`
  is `orderRefunded`, which calls `accountingLedger.postRefund` and
  `storeInventory.restock`.
- A canceled order lets its held stock go: `onCanceled` is `orderCanceled`,
  which calls `storeInventory.release`.
- With a Stripe key, a payment is started, confirmed and refunded by the
  app: `startPayment`, `confirmPayment` and `refundPayment`, which call
  `app/shared/payment.ts`. With no Stripe key the app passes none of the
  three, and `@elements/store-orders` takes the payment on its own test
  payment page.
- The catalog asks inventory how many units can be bought: `availability`
  of `storeCatalog.configure` calls `storeInventory.available`.
- The cart reads each line's name, price and stock from the catalog and
  inventory: `resolveLines` of `storeCart.configure`.
- The metrics read the orders, the carts and the stock: `orderFacts`,
  `lineFacts`, `cartFacts` and `stockFacts` of `metricsStore.configure`.
- A support request sends its emails: `onOpened` and `onStatusChanged` of
  `communityIssues.configure` schedule `SendRequestEmailJob`.

## Layout

- `app/routes.ts` lists every route, with the middleware that sends a
  person who is not signed in to the sign-in page. `index.ts` mounts the
  list and schedules the jobs: the release of the stock an unpaid order
  held, every minute, and the daily check of the books.
- `app/pages` has one page for each route. A page's template passes the
  package's page the `links` that page leads to, so every address is
  written in the app. `app/shared/links.ts` has the two links that many
  files write: a product's page and a photo's address.
- `setup/packages.ts` has every `configure` call and every hook.
- `app/shared/wiring.ts` has the functions the hooks call, and
  `app/shared/payment.ts` starts, confirms and refunds a payment.
- `app/shared/guard.ts` and `app/shared/store-guard.ts` decide who may do
  what, with one table of roles for each package. `app/shared/routes.ts`
  lists the routes anyone may open. Every other route needs a signed-in
  user and checks its own role in its first line.
- `app/shared/templates/site-layout/index.ehtml` is the menu of the pages
  under `/b`.
- `app/shared/urls.ts` builds every full URL from `getAppUrl()` and a route
  of `app/routes.ts`: the link in each email, and the two addresses a payment page
  sends a shopper back to.
- `app/emails` and `app/jobs` have the emails and the job that sends the
  support emails.
- `app/migrations` has the reference rows and the demo data, and `app/demo`
  has the programs that write the demo data.
- `config.jsoc` has the packages, their settings and the name of each key.

## Keys

The scaffold runs with no keys, and `config.jsoc` reads each key by name.
`config/env/development.env` is tracked by git and holds the development
values of the four secrets, so a clone starts as it is. A key of a real
service, such as `STRIPE_SECRET_KEY`, goes in `config/env/development.env` for
development and in `config/env/production.env`, a file git ignores, for a
deploy.

- Stripe. In development checkout sends the shopper to the test payment
  page of `@elements/store-orders`, where "Pay" records the order as paid,
  so the order sells its stock and posts its journal entry. With
  `STRIPE_SECRET_KEY`, checkout sends the shopper to Stripe Checkout.
  `PAYMENT=test` keeps the test payment page when a key is set.
- Stripe webhook. The page Stripe returns the shopper to records the
  payment. With `STRIPE_WEBHOOK_SECRET`, Stripe also posts each paid session
  to `/checkout/stripe/webhook`, which records the payment of a shopper who
  closed the tab before returning.
- Email. In development Elements writes each email to its log, and the Sent
  Email page at `/b/email/messages` lists each message. `EMAIL_LIVE=true`
  with `SMTP_HOST`, `SMTP_USER` and `SMTP_PASSWORD` sends the emails.
- Amazon SES. With `SES_CONFIGURATION_SET` and `SES_SNS_TOPIC_ARN` the
  webhook at `/email/hooks/sns` records each delivery, bounce and complaint
  that Amazon SES reports.
- Signing secrets. `EMAIL_SIGNING_SECRET` signs unsubscribe links,
  `CART_SECRET` signs the cart's cookie and `SUPPORT_SECRET` signs a guest's
  link to a support request. `OWNER_SETUP_SECRET` is the value after
  `#setup=` in the address that creates the owner's account.
  `config.jsoc` reads each with `env!()`. A
  deploy must set each to a long random value in
  `config/env/production.env`: the build stops with an error that names the
  variable until it is set.
- `DEMO=false` removes the demo users' card from the sign-in page. The card
  is drawn on a development machine only: a deploy machine draws none.

## Sample Data

The demo data is a migration, the file of `app/migrations` whose name ends
`demo-store.migration.sql`, applied in development only. It moves every date
to the day it is applied, so the store's history ends on the day the
database is created. The chart of accounts, the shipping rates and the tax
rates are a second migration, which every environment applies.

To start again from the demo data, delete the development database and apply
the migrations again:

```bash
elements db reset -force
elements db migrate
```

`app/demo/generate.ts` writes the demo migration, and `app/demo/users.ts`
lists the demo users. The top of `app/demo/generate.ts` says how to
regenerate the migration after a change to either.

## Tests

The build runs the tests on every save, and `elements test` prints the
results. The test files are the `*.test.ts` files of `app/shared` and
`app/demo`. They cover an order from the cart to a paid order and a refund,
the stock each step holds, sells and returns, the journal entry of each
payment and refund, the test payment and the Stripe payment, the full URLs
and the demo data. See `elements man tests`.

## Deploy

```bash
elements deploy
```

`elements deploy` copies the app to an Ubuntu machine over SSH, runs the
tests, applies the migrations and serves the app. For the first machine,
follow `elements man deploy/aws`. `elements man deploy` has the rest.

The demo migration applies in development only, so a deploy starts with the
chart of accounts, the shipping rates and the tax rates. Put these in
`config/env/production.env` before the first deploy:

- `DEMO=false`.
- `EMAIL_SIGNING_SECRET`, `CART_SECRET`, `SUPPORT_SECRET` and
  `OWNER_SETUP_SECRET`, each a long random value.
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, and the email settings.

After the deploy, open `/signup#setup=<your OWNER_SETUP_SECRET>` and create
your account. That account is the owner. It has the `staff` and `owner`
roles and adds the products.

## Changes

The code is yours to change, with an agent or by hand.

- `elements package search invoices` finds the packages for a feature
  before you write the feature, and
  `elements package show @elements/accounting-invoices` prints a package's
  README.
- `elements install @elements/accounting-invoices` adds a package. Then add
  its `configure` call to `setup/packages.ts` and its pages to `app/routes.ts`.
- `elements man` lists the manual's pages, and `elements man start/packages`
  says how to connect two packages.

## Support

Questions go to support@elements.dev. The other scaffolds are at
[elements.dev/scaffolds](https://elements.dev/scaffolds).

## License

MIT. See `LICENSE`.

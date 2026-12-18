# IMA tech – Invoice & Finance Management System

Next.js 15 (App Router) · TypeScript · Tailwind CSS · Supabase (Postgres, Auth, RLS)

IMA tech imports air conditioners, televisions and refrigerators from **Sony, Samsung and LG** and sells them to
**Tehnomanija, Tehnomedija and Gigatron**. The app is bilingual (Serbian / English) and has three roles.

| Role | Can do |
| --- | --- |
| **admin** (IMA tech) | Everything: purchase orders, shipments & customs, supplier payments, sales orders, invoices, customer payments, debts, master data |
| **customer** | Browse catalog (no purchase prices), place orders, see own invoices and balance, report payments (admin confirms) |
| **supplier** | See own purchase orders, confirm / ship them, maintain shipment details, see what IMA tech has paid and still owes |

## Flows

- **Procurement / import:** `draft → ordered → confirmed → shipped → in customs → received`. Shipments track carrier, container, ETD/ETA, freight and customs costs. Receiving an order adds the goods to stock.
- **Our debt to suppliers:** payments are recorded against purchase orders; `supplier_balances` = ordered − paid.
- **Sales:** `pending → confirmed → shipped → delivered`. Shipping removes stock. Admin issues an invoice (due date = today + the customer's payment terms).
- **Customer debt:** `customer_balances` = invoiced − confirmed payments; invoices become `overdue` automatically after the due date.

All amounts are in **EUR** (single currency, see `src/lib/format.ts`).

## Setup

1. `npm install`
2. Create a Supabase project, then run the SQL in `supabase/migrations/` in order (SQL editor or `supabase db push`):
   `0001_schema.sql`, `0002_rls.sql`, `0003_seed.sql`, then `0005_grants_and_hardening.sql` and `0006_profile_sync.sql`.
   (`supabase/setup-all.sql` is all of them concatenated, for one paste into the SQL editor.)
3. `cp .env.example .env.local` and fill in the URL, anon key, service role key and a `SEED_PASSWORD` (keep it in double quotes; an unquoted `#` cuts the value short).
4. In Supabase → Authentication, **disable public sign-ups** (users are created by an admin).
5. Optional demo data: paste `supabase/demo/demo_data.sql` into the SQL editor (it resets all orders/invoices/payments first, so only use it in development).
6. `npm run seed:users` creates an admin, one user per customer and one per supplier (see `scripts/seed-users.mjs` for the emails).
7. `npm run dev` → http://localhost:3000

Useful checks: `npm run typecheck`, `npm run check:i18n` (every translation key exists in both languages).

## Security notes

- Row Level Security is enabled on every table (`0002_rls.sql`); the UI only hides things, the database enforces them.
- Roles live in `app_metadata` (set only with the service role) and are copied into `profiles` by a trigger.
- Customers read products through the `product_catalog` view, which has no purchase price. Their order prices are overwritten by a trigger with the catalog price.
- Suppliers change order status only through `supplier_set_po_status()` (ordered → confirmed → shipped).
- Known limit: a supplier can technically update all columns of a shipment of their own order via the API (including cost columns); the UI and server action only let admins edit costs. Tighten with a trigger if that matters to you.
- `SUPABASE_SERVICE_ROLE_KEY` is only used by the seed script – never put it in client code.

## Layout

```
supabase/migrations   schema, RLS, seed data, optional demo data
scripts               seed-users.mjs, check-i18n.mjs
src/lib/i18n          en/sr dictionaries, server + client helpers (locale in a cookie)
src/actions           server actions: purchase, sales, master, session
src/app/(app)         dashboard, purchase-orders, shipments, supplier-payments,
                      sales-orders, invoices, customer-payments, debts, products, customers, suppliers
```

Prices in `0003_seed.sql` are placeholders – replace them with your real price lists.


admin@imatech.example.com (admin)
ok    tehnomanija@customer.example.com (customer)
ok    tehnomedija@customer.example.com (customer)
ok    gigatron@customer.example.com (customer)
ok    sony@supplier.example.com (supplier)
ok    samsung@supplier.example.com (supplier)
ok    lg@supplier.example.com (supplier)

// Creates demo users (admin, one per customer, one per supplier).
// Usage: copy .env.example to .env.local, fill it in, run the SQL migrations, then:
//   npm run seed:users
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.SEED_PASSWORD;

if (!url || !serviceKey || !password) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SEED_PASSWORD in .env.local');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const { data: customers, error: e1 } = await supabase.from('customers').select('id, name');
const { data: suppliers, error: e2 } = await supabase.from('suppliers').select('id, name');
if (e1 || e2) {
  console.error('Could not read customers/suppliers - did you run the migrations?', e1 ?? e2);
  process.exit(1);
}

const users = [
  { email: 'admin@imatech.example.com', full_name: 'IMA tech Admin', app: { role: 'admin' } },
  ...customers.map((c) => ({
    email: `${c.name.toLowerCase()}@customer.example.com`,
    full_name: c.name,
    app: { role: 'customer', customer_id: c.id },
  })),
  ...suppliers.map((s) => ({
    email: `${s.name.toLowerCase()}@supplier.example.com`,
    full_name: s.name,
    app: { role: 'supplier', supplier_id: s.id },
  })),
];

// Existing accounts are found by email so re-running the script resets their password and role data.
const { data: existingList, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listError) {
  console.error('Could not list users:', listError.message);
  process.exit(1);
}
const existing = new Map(existingList.users.map((x) => [x.email, x]));

for (const u of users) {
  const found = existing.get(u.email);
  if (found) {
    const { error } = await supabase.auth.admin.updateUserById(found.id, {
      password,
      email_confirm: true,
      app_metadata: u.app,
      user_metadata: { full_name: u.full_name },
    });
    console.log(error ? `FAIL  ${u.email}: ${error.message}` : `reset ${u.email} (${u.app.role}) - password set to SEED_PASSWORD`);
    continue;
  }
  const { error } = await supabase.auth.admin.createUser({
    email: u.email,
    password,
    email_confirm: true,
    app_metadata: u.app,
    user_metadata: { full_name: u.full_name },
  });
  console.log(error ? `FAIL  ${u.email}: ${error.message}` : `ok    ${u.email} (${u.app.role})`);
}

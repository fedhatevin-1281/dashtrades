# Dashtrades backend

The Express API is a separate Node.js process from the Vite frontend. It uses Supabase Auth to validate bearer tokens and a server-only service-role client for database operations. The service-role key must never be added to frontend code.

## Supabase setup

1. Create a Supabase project and copy its project URL, anon key, and service-role key into `.env` using `.env.example`.
2. Apply `supabase/migrations/001_init_dashtrades.sql`, then `supabase/migrations/002_admin_browser_access.sql`, in the Supabase SQL Editor (or with the Supabase CLI).
3. Enable email/password or OTP sign-in in **Authentication → Providers**. The migration trigger creates every new profile with the `user` role and `standard` engine access.
4. Bootstrap your first administrator by signing up normally, then setting that user's profile role to `admin` in a trusted SQL session. Never expose a role-promotion endpoint:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'admin@example.com';
   ```

5. Configure the MakamescoPay API URL/key and webhook signing secret. Point its callback URL to `/api/deposits/makamescopay-webhook`; the callback must include the fields in the webhook example below, and its `x-makamescopay-signature` header must be the lowercase hex HMAC-SHA256 of the exact raw JSON body.
6. Use a long random `ADMIN_PORTAL_SECRET_KEY` for the Express admin API routes, which require both an admin Supabase JWT and this value in `x-admin-portal-key`. The browser admin portal uses the signed-in Supabase session and migration 002's admin-checked RPCs; never expose the service-role key or admin portal secret in frontend variables.

The migration grants authenticated users read-only access to their own public profile, deposit, and trade columns. Internal fields such as engine tier, provider identifiers, and engine audit metadata are not selectable by the client. All writes and all RPCs are restricted to the backend service role.

## Run locally

```sh
pnpm install
cp .env.example .env
# Fill in the required Supabase and payment provider values.
pnpm server:dev
```

In another terminal, run the existing frontend with `pnpm dev`. The API listens on port `3001` by default. For a production server process, use `pnpm server`.

All authenticated API examples below use `ACCESS_TOKEN` from Supabase Auth. Admin calls also require `ADMIN_PORTAL_SECRET_KEY`.

## Auth examples

Sign up, sign in, refresh, and sign out are provided by Supabase Auth:

```sh
curl -X POST "$SUPABASE_URL/auth/v1/signup" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "content-type: application/json" \
  -d '{"email":"trader@example.com","password":"a-long-test-password"}'

curl -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "content-type: application/json" \
  -d '{"email":"trader@example.com","password":"a-long-test-password"}'

curl -X POST "$SUPABASE_URL/auth/v1/token?grant_type=refresh_token" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "content-type: application/json" \
  -d '{"refresh_token":"REFRESH_TOKEN"}'

curl -X POST "$SUPABASE_URL/auth/v1/logout" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer ACCESS_TOKEN"
```

## Payment examples

Start a prompt (minimum USD 4; KES conversion is server-calculated):

```sh
curl -X POST http://localhost:3001/api/deposits/mpesa-push \
  -H "Authorization: Bearer ACCESS_TOKEN" -H "content-type: application/json" \
  -d '{"amount_usd":4,"phone_number":"+254712345678"}'
```

Use the returned `reference_code` in the provider callback. Repeating the same signed callback returns `credited: false` after the first credit and never credits the balance twice:

```sh
BODY='{"reference_code":"DT0123456789ABCDEF","provider_ref":"CHECKOUT-123","status":"success","mpesa_receipt":"QWE123456"}'
SIGNATURE=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$MAKAMESCOPAY_WEBHOOK_SECRET" -hex | awk '{print $2}')
curl -X POST http://localhost:3001/api/deposits/makamescopay-webhook \
  -H "content-type: application/json" -H "x-makamescopay-signature: $SIGNATURE" \
  --data "$BODY"
```

Run the callback command twice with the same body and signature to verify idempotency.

Record a manual deposit as an admin:

```sh
curl -X POST http://localhost:3001/api/admin/deposits/manual \
  -H "Authorization: Bearer ADMIN_ACCESS_TOKEN" \
  -H "x-admin-portal-key: $ADMIN_PORTAL_SECRET_KEY" \
  -H "content-type: application/json" \
  -d '{"user_id":"USER_UUID","amount_usd":10}'
```

## Verify default and admin-granted engines

Every signup receives `engine_tier = 'standard'`. The trade endpoint accepts no engine selector; it reads the user's tier on the server and defaults to `standard` unless the database value is exactly `premium`. Grant premium access only through the admin endpoint:

```sh
curl 'http://localhost:3001/api/admin/users?q=trader@example.com' \
  -H "Authorization: Bearer ADMIN_ACCESS_TOKEN" \
  -H "x-admin-portal-key: $ADMIN_PORTAL_SECRET_KEY"

curl -X POST http://localhost:3001/api/trade/execute \
  -H "Authorization: Bearer ACCESS_TOKEN" -H "content-type: application/json" \
  -d '{"volatility":"10","contract_type":"even_odd","prediction":"even","stake_usd":1}'

curl -X PATCH http://localhost:3001/api/admin/users/USER_UUID/engine \
  -H "Authorization: Bearer ADMIN_ACCESS_TOKEN" \
  -H "x-admin-portal-key: $ADMIN_PORTAL_SECRET_KEY" \
  -H "content-type: application/json" \
  -d '{"engine_tier":"premium"}'
```

Run the admin user-list request again after the grant: it reports `engine_tier: "standard"` for a new user before the grant and `"premium"` after it. A normal user's trade response deliberately omits engine identifiers and win-rate metadata. To revoke access, send the same admin request with `{"engine_tier":"standard"}`.

## API routes

- `POST /api/trade/execute`
- `POST /api/deposits/mpesa-push`
- `POST /api/deposits/makamescopay-webhook`
- `POST /api/admin/deposits/manual`
- `GET /api/admin/analytics`
- `GET /api/admin/users?q=search-term`
- `PATCH /api/admin/users/:userId/engine`

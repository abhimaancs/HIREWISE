# Supabase local development

This folder contains the canonical migration chain for a fresh local HireWise database. The migrations create the schema, least-privilege RLS policies, a private PDF-only resume bucket, rate limits, and supporting indexes.

## Use locally

1. Start Docker Desktop.
2. From the repository root, run `supabase start`.
3. Use `supabase status` to get the local API URL and publishable key for `.env.local`.
4. Run `npm run dev`.

On first start, the CLI applies every migration in order. To discard and recreate only the local database, use `supabase db reset`.

## Hosted project warning

Production and E2E have different migration ledgers and a few schema differences. Do not run `supabase db push`, `supabase migration repair`, or manually replay this fresh-project baseline against either hosted project until a separate environment-specific reconciliation has been reviewed. The verified state and remaining work are in [`docs/database-migrations.md`](../docs/database-migrations.md).

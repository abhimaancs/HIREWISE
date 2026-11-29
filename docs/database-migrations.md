# Supabase migrations and database status

Checked against the connected production and E2E projects on 2026-11-29.

## Fresh local database

The repository now has the standard Supabase CLI setup in `supabase/config.jsonc` and nine ordered migrations in `supabase/migrations/`. The configured PostgreSQL major version is 17.

The chain starts with the core schema, applications, and the private resumes bucket, then installs the current RLS policies, AI and message rate limits, query indexes, and policy optimizations. The old root-level SQL snippets are no longer an active migration source; `migrations/README.md` points to the canonical chain. The root `supabase-schema.sql` remains only as a warning for old links and must not be executed.

Validation on 2026-11-29 used Supabase CLI 3.4.0 and a fresh disposable local stack: all nine migrations applied during `supabase start`, and `supabase db lint` reported no schema errors. No hosted DDL or Auth settings were changed.

Use `supabase start` for local development. `supabase db reset` recreates only the local database. Do not run `supabase db push` on production or E2E while their migration histories remain unreconciled.

## Hosted migration ledgers

The production migration ledger has 7 entries; E2E has 9. Their histories are not interchangeable.

| Production version | Name |
|---|---|
| `20261128125231` | `2026_11_28_tighten_rls_policies` |
| `20261128133804` | `2026_11_28_secure_resume_storage` |
| `20261128161735` | `ai_rate_limit_routes` |
| `20261128201219` | `secure_message_write_limits` |
| `20261128201932` | `add_foreign_key_query_indexes` |
| `20261129055106` | `optimize_rls_policy_initplans` |
| `20261129060010` | `consolidate_select_rls_policies` |

| E2E version | Name |
|---|---|
| `20261128165101` | `hirewise_initial_schema` |
| `20261128165106` | `hirewise_applications` |
| `20261128165112` | `hirewise_profile_access_policies` |
| `20261128165117` | `hirewise_application_withdrawal` |
| `20261128165158` | `2026_11_28_tighten_rls_policies` |
| `20261128165203` | `hirewise_resumes_bucket` |
| `20261128165327` | `2026_11_28_secure_resume_storage` |
| `20261128165340` | `2026_11_28_rate_limit_ai_routes` |
| `20261129055653` | `consolidate_select_rls_policies` |

## Verified schema differences

Read-only checks on 2026-11-29 found:

- Both projects have the same seven public application tables, RLS enabled on all seven, and the same private `resumes` bucket: PDF only, 10 MB maximum.
- Production's `applications.status` and `applications.applied_at` columns are nullable, while E2E and the canonical fresh schema require both. Production currently has five applications and none of those values are NULL; E2E currently has no application rows.
- Production has a `messages.content` length check for 1–4,000 characters, marked `NOT VALID`; E2E does not have that check.
- Production has the database message-rate-limit trigger; E2E's ledger does not include the migration that creates it.
- The authenticated RLS and resume-access integration checks passed all 5 cases in GitHub Actions run 64 against E2E. That coverage does not reconcile the projects' migration histories.

## Remaining hosted-database work

The new chain is for clean local or new databases. Existing hosted projects already contain tables and have different migration-ledger versions, so this baseline cannot be pushed over them. Create and review a separate forward-only reconciliation plan for production and E2E before applying any hosted migration. It must account for the nullable application columns and missing E2E message constraint/trigger, then verify the authenticated RLS and Storage paths again.

Production also has leaked-password protection disabled because the account is on Supabase Free, and SMTP setup remains intentionally deferred. These are known service-plan/setup limitations, not changes made by this migration work. No production or E2E SQL was applied.

# Supabase migration status

Checked against the connected production and E2E projects on 2026-11-29.

## Current state

The repository does not yet contain a reproducible Supabase bootstrap:

- SQL files are in the root `migrations/` directory. There is no checked-in `supabase/config.toml` or `supabase/migrations/` chain.
- The root SQL files are incremental changes; they do not create the complete initial HireWise schema.
- The production migration ledger has 7 entries. The E2E ledger has 9. Their histories are not interchangeable.
- Several recent SQL filenames in the repository have migration versions that differ from the versions recorded by the hosted projects. For example, the checked-in `20261129055418_consolidate_select_rls_policies.sql` is recorded as `20261129060010` in production and `20261129055653` in E2E.
- Production records `secure_message_write_limits`, `add_foreign_key_query_indexes`, and `optimize_rls_policy_initplans`; E2E records additional initial-schema and bootstrap migrations that are not in the root migration directory.

The exact hosted ledgers are:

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

The root `supabase-schema.sql` is retained only as a warning for old links. It contains broad historical policies and is not safe to execute. No hosted database migration was applied as part of this code/documentation work.

## Safe next steps

1. Export schema definitions only from production and E2E, then compare tables, constraints, functions, policies, and Storage configuration.
2. Build a reviewed initial schema migration in the standard Supabase migration directory. It must preserve the current private resume bucket and least-privilege RLS rules.
3. Map the checked-in incremental SQL to the exact changes already applied in each hosted project. Do not rename or replay historical migrations until that mapping is reviewed.
4. Apply the canonical chain to the isolated E2E project and confirm authenticated RLS and Storage behavior before changing production.

Until then, a fresh Supabase project cannot be set up safely from this repository alone. Treat the migration chain as a release-readiness blocker, not a completed setup.


## Live schema parity check

Read-only checks against the connected projects on 2026-11-29 found:

- Both projects have the same seven public application tables, and Row Level Security is enabled on all seven.
- The authenticated RLS and resume-access integration suite passed all 5 checks in CI run 61 against the E2E project. This confirms those tested access paths, but it does not make the two migration histories interchangeable.
- Production has a messages.content check requiring 1–4,000 characters. E2E has no check constraint on that column, so empty or oversized messages can be stored there even though production rejects them.
- Production includes later message-write-limit, foreign-key-index, and RLS planner migrations that are absent from the E2E ledger.

The E2E messages.content constraint and remaining migration drift still need a reviewed forward migration. Do not replay root-level SQL files or reset either hosted database to repair this. Generate and review the canonical migration source first, apply it to a disposable/local database, and run the authenticated RLS/Storage suite before reconciling hosted migration history.

## Auth and advisor notes

The production Supabase security advisor reports leaked-password protection disabled. The user has confirmed this project is on the Free plan; keep this as a known plan limitation until a plan that supports the setting is available. SMTP setup is also intentionally deferred. The performance advisor reports six unused indexes; because the project has little observed activity, do not drop them without query-usage evidence.

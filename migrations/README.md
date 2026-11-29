# Legacy migration folder

The active, ordered migration chain is in [`supabase/migrations/`](../supabase/migrations/).

The older one-off SQL files have been removed from this folder so they are not mistaken for a runnable migration source. Their history remains in Git. Do not manually paste old SQL into a hosted project; production and E2E have separate migration histories documented in [`docs/database-migrations.md`](../docs/database-migrations.md).

# Historical upgrade fixture

`schema-ec5e1bd.sql` is an exact source snapshot of an earlier version of `supabase/schema.sql`. It contains DDL only and is applied only to the disposable PostgreSQL test database.

The integration fixture validates its SHA256 before use. Keeping this snapshot in the team repository lets the upgrade test run without any other repository. No deployed migration is edited and no real database is read.

-- A name the user gives a practice session in History. Empty means the app shows the linked application, else "General Questions".
-- Additive and safe to run again. The app checks this column at startup and stops with this file's name if missing.
alter table practice_sessions add column if not exists name text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'practice_sessions_name_len') then
    alter table practice_sessions add constraint practice_sessions_name_len check (char_length(name) <= 120);
  end if;
end $$;

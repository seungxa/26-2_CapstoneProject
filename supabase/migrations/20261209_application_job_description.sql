-- Job description pasted on an application: the material for questions made from the application.
-- Additive and safe to run again. The app checks this column at startup and stops with this file's name if missing.
alter table applications add column if not exists job_description text;

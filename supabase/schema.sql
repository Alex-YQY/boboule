-- ============================================================================
--  BobouleSched — schéma Supabase
--  À exécuter une seule fois dans : Supabase -> SQL Editor -> New query -> Run
-- ============================================================================

-- 1) Tables -----------------------------------------------------------------

create table if not exists employees (
  id         text primary key,
  name       text not null,
  color      text,
  hours_min  int  default 0,
  hours_max  int  default 35,
  dispo      int[] default '{}'      -- jours getDay() : 0=dimanche .. 6=samedi
);

create table if not exists shifts (
  id          text primary key,
  employee_id text not null references employees(id) on delete cascade,
  date        date not null,
  type        text not null,          -- off | open | close | full | custom
  start_time  text,                   -- 'HH:MM' (custom uniquement)
  end_time    text,
  note        text,
  unique (employee_id, date)
);

create table if not exists unavailability (
  id          text primary key,
  employee_id text not null references employees(id) on delete cascade,
  date        date not null,
  unique (employee_id, date)
);

create table if not exists shift_requirements (
  id          text primary key,
  start_time  text not null,
  end_time    text not null,
  count       int default 1,
  days        int[] default '{}'      -- jours getDay() : 0=dimanche .. 6=samedi
);

create index if not exists shifts_date_idx        on shifts (date);
create index if not exists shifts_emp_idx         on shifts (employee_id);
create index if not exists unavailability_emp_idx on unavailability (employee_id);

-- 2) Row Level Security -----------------------------------------------------
-- Par défaut : accès ouvert (clé "anon" publique) pour que l'app fonctionne
-- immédiatement après le déploiement, SANS écran de connexion.
--
-- ⚠️  IMPORTANT — SÉCURITÉ : avec ces règles, toute personne qui connaît
-- l'URL de ton site peut lire ET modifier l'horaire. C'est acceptable pour un
-- outil interne dont le lien n'est pas partagé publiquement, mais ce n'est PAS
-- privé. Pour verrouiller l'accès, voir la section 3 plus bas.

alter table employees          enable row level security;
alter table shifts             enable row level security;
alter table unavailability     enable row level security;
alter table shift_requirements enable row level security;

create policy "open_employees"   on employees          for all using (true) with check (true);
create policy "open_shifts"      on shifts             for all using (true) with check (true);
create policy "open_unavail"     on unavailability     for all using (true) with check (true);
create policy "open_reqs"        on shift_requirements for all using (true) with check (true);

-- 3) (Optionnel) Verrouiller l'accès aux comptes connectés ------------------
-- Quand tu veux exiger une connexion (Supabase Auth), exécute ceci :
--
--   drop policy "open_employees"   on employees;
--   drop policy "open_shifts"      on shifts;
--   drop policy "open_unavail"     on unavailability;
--   drop policy "open_reqs"        on shift_requirements;
--
--   create policy "auth_employees" on employees          for all
--     using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
--   create policy "auth_shifts"    on shifts             for all
--     using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
--   create policy "auth_unavail"   on unavailability     for all
--     using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
--   create policy "auth_reqs"      on shift_requirements for all
--     using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
--
-- (Il faudra alors ajouter un écran de connexion dans l'app — voir le README.)

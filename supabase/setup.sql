-- =====================================================================================
-- KrishiSheba: An AI-Based Crop Disease Detection and Smart Farming Assistance System
-- Supabase database setup. Run this whole file once in Supabase > SQL Editor > New query.
--
-- The website is plain HTML, CSS and JavaScript. It talks to Supabase directly, so all the
-- security rules live here:
--   * Row Level Security (RLS) decides which rows each user may read or change.
--   * Column grants decide which columns a user may write (e.g. nobody can set their own role).
--   * Workflow steps (officer answers, admin bans, ...) are SECURITY DEFINER functions that
--     check the caller's role first, then make the change and write the activity log.
-- Running the file again is safe: it drops and recreates everything (all data is deleted).
-- =====================================================================================

-- ---------- Clean start ----------
drop trigger if exists on_auth_user_created on auth.users;
drop view if exists public.profile_names;
drop table if exists public.activity, public.answer_votes, public.forum_answers, public.forum_posts,
  public.detections, public.alerts, public.reports, public.group_members, public.farmer_groups,
  public.profiles cascade;

-- =====================================================================================
-- 1. Tables
-- =====================================================================================
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 120),
  mobile      text not null unique check (mobile ~ '^01[3-9][0-9]{8}$'),
  role        text not null default 'farmer' check (role in ('farmer', 'officer', 'admin')),
  district    text not null check (char_length(district) between 2 and 50),
  upazila     text check (char_length(upazila) <= 50),
  employee_id text check (char_length(employee_id) <= 30),
  office      text check (char_length(office) <= 120),
  approved    boolean not null default true,      -- officers wait for an admin's approval
  banned      boolean not null default false,
  ban_reason  text,
  created_at  timestamptz not null default now()
);

create table public.farmer_groups (
  id         bigint generated always as identity primary key,
  name       text not null check (char_length(name) between 3 and 80),
  district   text not null,
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id   bigint not null references public.farmer_groups (id) on delete cascade,
  user_id    uuid   not null references public.profiles (id) on delete cascade,
  can_create boolean not null default false,   -- may send reports on behalf of the group
  can_update boolean not null default false,   -- may edit the group's reports
  joined_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.reports (
  id            bigint generated always as identity primary key,
  farmer_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  group_id      bigint references public.farmer_groups (id) on delete set null,
  crop          text not null check (char_length(crop) between 2 and 50),
  problem_type  text not null check (problem_type in ('Disease', 'Pest', 'Nutrient', 'Weather damage', 'Other')),
  description   text not null check (char_length(description) between 10 and 2000),
  affected_area text check (char_length(affected_area) <= 30),
  district      text not null default '',
  upazila       text check (char_length(upazila) <= 50),
  photo         text check (photo is null or (photo like 'data:image/%' and char_length(photo) <= 1500000)),
  status        text not null default 'Submitted'
                check (status in ('Submitted', 'Under review', 'More information needed', 'Answered', 'Closed')),
  officer_id    uuid references public.profiles (id) on delete set null,
  question      text,
  farmer_reply  text,
  diagnosis     text,
  actions       text,
  prevention    text,
  rating        smallint check (rating between 1 and 5),
  solved        boolean,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  answered_at   timestamptz
);

create table public.alerts (
  id          bigint generated always as identity primary key,
  officer_id  uuid default auth.uid() references public.profiles (id) on delete set null,
  alert_type  text not null check (alert_type in ('Pest outbreak', 'Disease outbreak', 'Weather')),
  title       text not null check (char_length(title) between 5 and 150),
  advice      text not null check (char_length(advice) between 10 and 2000),
  district    text not null,
  valid_until date not null,
  created_at  timestamptz not null default now()
);

create table public.detections (
  id         bigint generated always as identity primary key,
  farmer_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  district   text not null default '',
  crop       text not null check (char_length(crop) <= 50),
  disease    text not null check (char_length(disease) <= 60),
  confidence smallint not null check (confidence between 0 and 100),
  created_at timestamptz not null default now()
);

create table public.forum_posts (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  crop       text not null check (crop in ('Rice', 'Potato', 'Tomato', 'Wheat', 'Jute', 'Other')),
  title      text not null check (char_length(title) between 8 and 200),
  body       text not null check (char_length(body) between 10 and 3000),
  created_at timestamptz not null default now()
);

create table public.forum_answers (
  id         bigint generated always as identity primary key,
  post_id    bigint not null references public.forum_posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 5 and 3000),
  verified   boolean not null default false,        -- set only by officers, via verify_answer()
  created_at timestamptz not null default now()
);

create table public.answer_votes (
  answer_id bigint not null references public.forum_answers (id) on delete cascade,
  user_id   uuid   not null default auth.uid() references public.profiles (id) on delete cascade,
  primary key (answer_id, user_id)
);

create table public.activity (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles (id) on delete set null,
  event      text not null,
  detail     text,
  created_at timestamptz not null default now()
);

create index reports_district_idx on public.reports (district);
create index reports_farmer_idx on public.reports (farmer_id);
create index detections_time_idx on public.detections (created_at);
create index activity_time_idx on public.activity (created_at);
create index answers_post_idx on public.forum_answers (post_id);

-- Names, roles and districts are shown next to reports and forum posts. This view shows only
-- those columns (never mobile numbers), so the profiles table itself can stay private.
create view public.profile_names as
  select id, name, role, district, upazila from public.profiles;

-- =====================================================================================
-- 2. Helper functions used by the security rules
-- =====================================================================================
-- The caller's role, or NULL when not signed in, banned, or an officer not yet approved.
create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and not banned and approved
$$;

create or replace function public.my_district() returns text
language sql stable security definer set search_path = public as $$
  select district from profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable as $$ select coalesce(public.app_role() = 'admin', false) $$;

create or replace function public.is_group_member(gid bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select public.app_role() is not null
     and exists (select 1 from group_members where group_id = gid and user_id = auth.uid())
$$;

create or replace function public.group_allows(gid bigint, perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.app_role() is not null and exists (
    select 1 from group_members
    where group_id = gid and user_id = auth.uid()
      and ((perm = 'create' and can_create) or (perm = 'update' and can_update)))
$$;

create or replace function public.log_activity(p_user uuid, p_event text, p_detail text)
returns void language sql security definer set search_path = public as $$
  insert into activity (user_id, event, detail) values (p_user, p_event, left(p_detail, 500))
$$;

-- Events the website itself records (sign in / sign out).
create or replace function public.log_event(p_event text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_event not in ('login', 'logout', 'password_change') then
    raise exception 'Not allowed.';
  end if;
  perform log_activity(auth.uid(), p_event, null);
end $$;

-- =====================================================================================
-- 3. New accounts: Supabase Auth creates the login, this trigger creates the profile
-- =====================================================================================
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role text := coalesce(meta ->> 'role', 'farmer');
begin
  if v_role not in ('farmer', 'officer') then
    v_role := 'farmer';                         -- nobody can register as an admin
  end if;
  if v_role = 'officer' and coalesce(trim(meta ->> 'employee_id'), '') = '' then
    raise exception 'Officers must give their employee ID.';
  end if;
  insert into profiles (id, name, mobile, role, district, upazila, employee_id, office, approved)
  values (new.id, trim(meta ->> 'name'), meta ->> 'mobile', v_role, meta ->> 'district',
          nullif(trim(meta ->> 'upazila'), ''),
          case when v_role = 'officer' then trim(meta ->> 'employee_id') end,
          case when v_role = 'officer' then nullif(trim(meta ->> 'office'), '') end,
          v_role = 'farmer');                   -- officers start as "waiting for approval"
  perform log_activity(new.id, 'signup', v_role);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- Reports always carry the farmer's own district, and updated_at is kept current.
create or replace function public.reports_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.district := coalesce((select district from profiles where id = new.farmer_id), new.district);
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger reports_before_write before insert or update on public.reports
  for each row execute function public.reports_before_write();

-- An officer's district decides which reports they can read, so only an admin may change it.
create or replace function public.profiles_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and old.role = 'officer' and new.district is distinct from old.district
     and coalesce(public.app_role(), '') <> 'admin' then
    raise exception 'Officers cannot change their own district. Ask an administrator.';
  end if;
  return new;
end $$;
create trigger profiles_before_update before update on public.profiles
  for each row execute function public.profiles_before_update();

create or replace function public.detections_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.district := coalesce((select district from profiles where id = new.farmer_id), new.district);
  return new;
end $$;
create trigger detections_before_insert before insert on public.detections
  for each row execute function public.detections_before_insert();

-- =====================================================================================
-- 4. Who may touch which table (privileges) - start from nothing, then allow
-- =====================================================================================
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.profile_names, public.alerts, public.forum_posts, public.forum_answers,
  public.answer_votes to anon, authenticated;
grant select on public.profiles, public.farmer_groups, public.group_members, public.reports,
  public.detections, public.activity to authenticated;

-- Only these columns can be written from the website. Everything else (role, status,
-- diagnosis, verified, ...) changes only through the checked functions in section 6.
grant update (name, district, upazila, office) on public.profiles to authenticated;
grant update (name) on public.farmer_groups to authenticated;
grant delete on public.farmer_groups to authenticated;
grant insert (group_id, crop, problem_type, description, affected_area, upazila, photo) on public.reports to authenticated;
grant update (crop, problem_type, description, affected_area, upazila, photo) on public.reports to authenticated;
grant delete on public.reports to authenticated;
grant insert (alert_type, title, advice, district, valid_until), delete on public.alerts to authenticated;
grant insert (crop, disease, confidence) on public.detections to authenticated;
grant insert (crop, title, body), delete on public.forum_posts to authenticated;
grant insert (post_id, body), delete on public.forum_answers to authenticated;
grant insert (answer_id), delete on public.answer_votes to authenticated;

-- =====================================================================================
-- 5. Row Level Security: which rows each user may see or change
-- =====================================================================================
alter table public.profiles      enable row level security;
alter table public.farmer_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.reports       enable row level security;
alter table public.alerts        enable row level security;
alter table public.detections    enable row level security;
alter table public.forum_posts   enable row level security;
alter table public.forum_answers enable row level security;
alter table public.answer_votes  enable row level security;
alter table public.activity      enable row level security;

-- Profiles: you see your own (even when banned, so the site can show why); admins see all.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() and public.app_role() is not null) with check (id = auth.uid());

-- Groups: members see their groups; only the owner renames; owner or admin deletes.
create policy groups_select on public.farmer_groups for select to authenticated
  using (public.is_group_member(id) or public.is_admin());
create policy groups_update on public.farmer_groups for update to authenticated
  using (owner_id = auth.uid() and public.app_role() is not null) with check (owner_id = auth.uid());
create policy groups_delete on public.farmer_groups for delete to authenticated
  using ((owner_id = auth.uid() and public.app_role() is not null) or public.is_admin());
create policy members_select on public.group_members for select to authenticated
  using (public.is_group_member(group_id) or public.is_admin());

-- Reports: the farmer, members of the report's group, officers of the same district, admins.
create policy reports_select on public.reports for select to authenticated
  using (public.app_role() is not null and (
         farmer_id = auth.uid()
      or (group_id is not null and public.is_group_member(group_id))
      or (public.app_role() = 'officer' and district = public.my_district())
      or public.is_admin()));
create policy reports_insert on public.reports for insert to authenticated
  with check (public.app_role() = 'farmer' and farmer_id = auth.uid()
              and (group_id is null or public.group_allows(group_id, 'create')));
create policy reports_update on public.reports for update to authenticated
  using (status in ('Submitted', 'More information needed') and (
         (farmer_id = auth.uid() and public.app_role() is not null)
      or (group_id is not null and public.group_allows(group_id, 'update'))))
  with check (status in ('Submitted', 'More information needed'));
create policy reports_delete on public.reports for delete to authenticated
  using ((farmer_id = auth.uid() and status = 'Submitted' and public.app_role() is not null) or public.is_admin());

-- Alerts: everyone reads; approved officers and admins post; the author or an admin deletes.
create policy alerts_select on public.alerts for select to anon, authenticated using (true);
create policy alerts_insert on public.alerts for insert to authenticated
  with check (officer_id = auth.uid() and (public.app_role() = 'admin'
              or (public.app_role() = 'officer' and district = public.my_district())));
create policy alerts_delete on public.alerts for delete to authenticated
  using ((officer_id = auth.uid() and public.app_role() is not null) or public.is_admin());

-- Disease scans: you save and see your own; admins see all. Outbreaks use get_outbreaks().
create policy detections_select on public.detections for select to authenticated
  using (farmer_id = auth.uid() or public.is_admin());
create policy detections_insert on public.detections for insert to authenticated
  with check (farmer_id = auth.uid() and public.app_role() is not null);

-- Forum: everyone reads; signed-in users post; you delete your own, admins delete any.
create policy posts_select on public.forum_posts for select to anon, authenticated using (true);
create policy posts_insert on public.forum_posts for insert to authenticated
  with check (user_id = auth.uid() and public.app_role() is not null);
create policy posts_delete on public.forum_posts for delete to authenticated
  using ((user_id = auth.uid() and public.app_role() is not null) or public.is_admin());
create policy answers_select on public.forum_answers for select to anon, authenticated using (true);
create policy answers_insert on public.forum_answers for insert to authenticated
  with check (user_id = auth.uid() and public.app_role() is not null);
create policy answers_delete on public.forum_answers for delete to authenticated
  using ((user_id = auth.uid() and public.app_role() is not null) or public.is_admin());
create policy votes_select on public.answer_votes for select to anon, authenticated using (true);
create policy votes_insert on public.answer_votes for insert to authenticated
  with check (user_id = auth.uid() and public.app_role() is not null);
create policy votes_delete on public.answer_votes for delete to authenticated
  using (user_id = auth.uid());

-- Activity log: admins only.
create policy activity_select on public.activity for select to authenticated using (public.is_admin());

-- =====================================================================================
-- 6. Checked actions (called from the website with supabase.rpc(...))
-- =====================================================================================
create or replace function public.require_role(roles text[]) returns text
language plpgsql stable security definer set search_path = public as $$
declare r text := public.app_role();
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if r is null then raise exception 'Your account is not active.'; end if;
  if not (r = any (roles)) then raise exception 'You do not have permission to do this.'; end if;
  return r;
end $$;

-- ----- Ask an expert: the officer workflow -----
create or replace function public.officer_report(p_id bigint) returns reports
language plpgsql security definer set search_path = public as $$
declare rep reports;
begin
  perform require_role(array['officer']);
  select * into rep from reports where id = p_id;
  if not found or rep.district <> my_district() then raise exception 'Report not found.'; end if;
  return rep;
end $$;

create or replace function public.officer_review(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare rep reports := officer_report(p_id);
begin
  if rep.status <> 'Submitted' then raise exception 'This report is already being handled.'; end if;
  update reports set status = 'Under review', officer_id = auth.uid() where id = p_id;
  perform log_activity(auth.uid(), 'report_review', 'report ' || p_id);
end $$;

create or replace function public.officer_ask(p_id bigint, p_question text) returns void
language plpgsql security definer set search_path = public as $$
declare rep reports := officer_report(p_id);
begin
  if rep.status not in ('Submitted', 'Under review') then raise exception 'You cannot ask a question now.'; end if;
  if char_length(trim(coalesce(p_question, ''))) < 5 then raise exception 'Write your question.'; end if;
  update reports set status = 'More information needed', officer_id = auth.uid(),
         question = left(trim(p_question), 1000), farmer_reply = null where id = p_id;
  perform log_activity(auth.uid(), 'report_question', 'report ' || p_id);
end $$;

create or replace function public.officer_answer(p_id bigint, p_diagnosis text, p_actions text, p_prevention text)
returns void language plpgsql security definer set search_path = public as $$
declare rep reports := officer_report(p_id);
begin
  if rep.status in ('Answered', 'Closed') then raise exception 'This report is already answered.'; end if;
  if char_length(trim(coalesce(p_diagnosis, ''))) < 3 or char_length(trim(coalesce(p_actions, ''))) < 5 then
    raise exception 'Write the diagnosis and what the farmer should do.';
  end if;
  update reports set status = 'Answered', officer_id = auth.uid(), diagnosis = left(trim(p_diagnosis), 500),
         actions = left(trim(p_actions), 2000), prevention = left(nullif(trim(p_prevention), ''), 2000),
         answered_at = now() where id = p_id;
  perform log_activity(auth.uid(), 'report_answer', 'report ' || p_id);
end $$;

create or replace function public.farmer_reply(p_id bigint, p_reply text) returns void
language plpgsql security definer set search_path = public as $$
declare rep reports;
begin
  perform require_role(array['farmer']);
  select * into rep from reports where id = p_id and farmer_id = auth.uid();
  if not found then raise exception 'Report not found.'; end if;
  if rep.status <> 'More information needed' then raise exception 'The officer has not asked a question.'; end if;
  if char_length(trim(coalesce(p_reply, ''))) < 2 then raise exception 'Write your answer.'; end if;
  update reports set status = 'Under review', farmer_reply = left(trim(p_reply), 1000) where id = p_id;
end $$;

create or replace function public.farmer_feedback(p_id bigint, p_rating int, p_solved boolean) returns void
language plpgsql security definer set search_path = public as $$
declare rep reports;
begin
  perform require_role(array['farmer']);
  select * into rep from reports where id = p_id and farmer_id = auth.uid();
  if not found then raise exception 'Report not found.'; end if;
  if rep.status <> 'Answered' then raise exception 'You can rate the advice once it is answered.'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5.'; end if;
  update reports set status = 'Closed', rating = p_rating, solved = p_solved where id = p_id;
end $$;

-- ----- Farmer groups -----
create or replace function public.create_group(p_name text) returns bigint
language plpgsql security definer set search_path = public as $$
declare gid bigint;
begin
  perform require_role(array['farmer']);
  if char_length(trim(coalesce(p_name, ''))) < 3 then raise exception 'Give the group a name of at least 3 letters.'; end if;
  insert into farmer_groups (name, district, owner_id) values (left(trim(p_name), 80), my_district(), auth.uid())
    returning id into gid;
  insert into group_members (group_id, user_id, can_create, can_update) values (gid, auth.uid(), true, true);
  perform log_activity(auth.uid(), 'group_create', 'group ' || gid);
  return gid;
end $$;

create or replace function public.owned_group(p_group bigint) returns farmer_groups
language plpgsql security definer set search_path = public as $$
declare g farmer_groups;
begin
  perform require_role(array['farmer']);
  select * into g from farmer_groups where id = p_group;
  if not found or not is_group_member(p_group) then raise exception 'Group not found.'; end if;
  if g.owner_id <> auth.uid() then raise exception 'Only the group owner can manage members.'; end if;
  return g;
end $$;

create or replace function public.add_group_member(p_group bigint, p_mobile text, p_can_create boolean, p_can_update boolean)
returns void language plpgsql security definer set search_path = public as $$
declare g farmer_groups := owned_group(p_group); target profiles;
begin
  select * into target from profiles where mobile = trim(p_mobile);
  if not found or target.role <> 'farmer' or target.banned then
    raise exception 'No active farmer is registered with this mobile number.';
  end if;
  if exists (select 1 from group_members where group_id = p_group and user_id = target.id) then
    raise exception 'This farmer is already in the group.';
  end if;
  insert into group_members (group_id, user_id, can_create, can_update)
    values (p_group, target.id, coalesce(p_can_create, false), coalesce(p_can_update, false));
  perform log_activity(auth.uid(), 'group_add_member', 'group ' || p_group || ', ' || target.mobile);
end $$;

create or replace function public.set_member_permissions(p_group bigint, p_user uuid, p_can_create boolean, p_can_update boolean)
returns void language plpgsql security definer set search_path = public as $$
declare g farmer_groups := owned_group(p_group);
begin
  if p_user = g.owner_id then raise exception 'The owner always has every permission.'; end if;
  update group_members set can_create = coalesce(p_can_create, false), can_update = coalesce(p_can_update, false)
   where group_id = p_group and user_id = p_user;
  if not found then raise exception 'Member not found.'; end if;
end $$;

create or replace function public.remove_group_member(p_group bigint, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g farmer_groups;
begin
  perform require_role(array['farmer']);
  select * into g from farmer_groups where id = p_group;
  if not found or not is_group_member(p_group) then raise exception 'Group not found.'; end if;
  if p_user = g.owner_id then raise exception 'The owner cannot leave. Delete the group instead.'; end if;
  if g.owner_id <> auth.uid() and p_user <> auth.uid() then
    raise exception 'Only the group owner can remove other members.';
  end if;
  delete from group_members where group_id = p_group and user_id = p_user;
  perform log_activity(auth.uid(), 'group_remove_member', 'group ' || p_group);
end $$;

-- Member list with names and mobile numbers, for members of that group only.
create or replace function public.group_member_list(p_group bigint)
returns table (user_id uuid, name text, mobile text, upazila text, can_create boolean, can_update boolean, is_owner boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_group_member(p_group) or is_admin()) then raise exception 'Group not found.'; end if;
  return query
    select p.id, p.name, p.mobile, p.upazila, m.can_create, m.can_update, p.id = g.owner_id
    from group_members m join profiles p on p.id = m.user_id join farmer_groups g on g.id = m.group_id
    where m.group_id = p_group order by (p.id = g.owner_id) desc, p.name;
end $$;

-- ----- Forum -----
create or replace function public.verify_answer(p_answer bigint, p_verified boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_role(array['officer', 'admin']);
  update forum_answers set verified = coalesce(p_verified, true) where id = p_answer;
  if not found then raise exception 'Answer not found.'; end if;
  perform log_activity(auth.uid(), 'answer_verify', 'answer ' || p_answer);
end $$;

-- ----- Outbreak warnings: 3 or more scans of the same disease in one district in 7 days -----
create or replace function public.get_outbreaks(p_district text default null)
returns table (district text, disease text, crop text, cases bigint, last_case timestamptz)
language sql stable security definer set search_path = public as $$
  select d.district, d.disease, min(d.crop), count(*), max(d.created_at)
  from detections d
  where d.created_at >= now() - interval '7 days' and d.disease <> 'Healthy leaf'
    and (p_district is null or d.district = p_district)
  group by d.district, d.disease
  having count(*) >= 3
  order by count(*) desc
$$;

-- ----- Admin dashboard -----
create or replace function public.admin_target(p_user uuid) returns profiles
language plpgsql security definer set search_path = public as $$
declare t profiles;
begin
  perform require_role(array['admin']);
  if p_user = auth.uid() then raise exception 'You cannot do this to your own account.'; end if;
  select * into t from profiles where id = p_user;
  if not found then raise exception 'User not found.'; end if;
  return t;
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare t profiles := admin_target(p_user);
begin
  if p_role not in ('farmer', 'officer', 'admin') then raise exception 'Unknown role.'; end if;
  if p_role = 'officer' and t.employee_id is null then
    raise exception 'Only staff with an employee ID can become officers.';
  end if;
  update profiles set role = p_role, approved = true where id = p_user;
  perform log_activity(auth.uid(), 'role_change', t.mobile || ': ' || t.role || ' -> ' || p_role);
end $$;

create or replace function public.admin_ban(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare t profiles := admin_target(p_user);
begin
  if t.role = 'admin' then raise exception 'An admin cannot ban another admin.'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Give a reason for the ban.'; end if;
  update profiles set banned = true, ban_reason = left(trim(p_reason), 255) where id = p_user;
  perform log_activity(auth.uid(), 'ban', t.mobile || ': ' || trim(p_reason));
end $$;

create or replace function public.admin_unban(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t profiles := admin_target(p_user);
begin
  update profiles set banned = false, ban_reason = null where id = p_user;
  perform log_activity(auth.uid(), 'unban', t.mobile);
end $$;

create or replace function public.admin_approve_officer(p_user uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare t profiles := admin_target(p_user);
begin
  if t.role <> 'officer' or t.approved then raise exception 'This officer is not waiting for approval.'; end if;
  if p_approve then
    update profiles set approved = true where id = p_user;
    perform log_activity(auth.uid(), 'officer_approve', t.mobile);
  else
    update profiles set banned = true, ban_reason = 'Officer application was not approved.' where id = p_user;
    perform log_activity(auth.uid(), 'officer_reject', t.mobile);
  end if;
end $$;

create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_role(array['admin']);
  return json_build_object(
    'users', (select count(*) from profiles),
    'farmers', (select count(*) from profiles where role = 'farmer'),
    'officers', (select count(*) from profiles where role = 'officer' and approved),
    'admins', (select count(*) from profiles where role = 'admin'),
    'pending_officers', (select count(*) from profiles where role = 'officer' and not approved and not banned),
    'banned', (select count(*) from profiles where banned),
    'reports', (select count(*) from reports),
    'reports_by_status', (select coalesce(json_object_agg(status, n), '{}'::json)
                            from (select status, count(*) n from reports group by status) s),
    'scans_7_days', (select count(*) from detections where created_at >= now() - interval '7 days'),
    'outbreaks', (select count(*) from get_outbreaks(null)),
    'forum_posts', (select count(*) from forum_posts),
    'groups', (select count(*) from farmer_groups));
end $$;

-- Functions are callable only by signed-in users, except the public outbreak list.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.get_outbreaks(text) to anon;
-- Internal helpers: only the checked functions above may call these.
revoke execute on function public.log_activity(uuid, text, text), public.admin_target(uuid),
  public.owned_group(bigint), public.officer_report(bigint), public.handle_new_user(),
  public.reports_before_write(), public.detections_before_insert(), public.profiles_before_update() from authenticated;

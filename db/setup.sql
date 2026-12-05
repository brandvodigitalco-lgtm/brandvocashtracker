-- Brandvo Cash Manager: run once in the Supabase SQL Editor.
create table public.profiles(id uuid primary key references auth.users on delete cascade, email text not null, role text not null default 'pending' check(role in('pending','staff','admin')));
create table public.categories(name text primary key check(length(trim(name)) between 1 and 60), position int not null default 100);
create table public.settings(id int primary key check(id=1), opening numeric(14,2) not null default 0);
create table public.transactions(id uuid primary key default gen_random_uuid(), ref text not null unique default gen_random_uuid()::text,
 date date not null, type text not null check(type in('Income','Expense')), amount numeric(14,2) not null check(amount>0),
 category text not null, description text not null, notes text not null default '',
 created_by uuid default auth.uid() references auth.users on delete set null, created_at timestamptz not null default clock_timestamp());

create function public.my_role() returns text language sql stable security definer set search_path=public as $$ select role from profiles where id=auth.uid() $$;
create function public.new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into profiles(id,email) values(new.id,coalesce(new.email,'')) on conflict do nothing; return new; end $$;
create trigger on_new_user after insert on auth.users for each row execute function public.new_user();
insert into public.profiles(id,email) select id,coalesce(email,'') from auth.users on conflict do nothing;
create function public.keep_an_admin() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if old.role='admin' and new.role<>'admin' and not exists(select 1 from profiles where role='admin' and id<>old.id) then raise exception 'At least one admin is required'; end if; return new; end $$;
create trigger keep_an_admin before update on public.profiles for each row execute function public.keep_an_admin();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.settings enable row level security;
alter table public.transactions enable row level security;
revoke all on public.profiles,public.categories,public.settings,public.transactions from anon,authenticated;
grant select,update(role) on public.profiles to authenticated;
grant select,insert,delete on public.categories to authenticated;
grant select,update(opening) on public.settings to authenticated;
grant select,insert,update,delete on public.transactions to authenticated;

create policy p_read on public.profiles for select to authenticated using(id=auth.uid() or my_role()='admin');
create policy p_admin on public.profiles for update to authenticated using(my_role()='admin') with check(my_role()='admin');
create policy c_read on public.categories for select to authenticated using(my_role() in('staff','admin'));
create policy c_add on public.categories for insert to authenticated with check(my_role()='admin');
create policy c_del on public.categories for delete to authenticated using(my_role()='admin');
create policy s_read on public.settings for select to authenticated using(my_role() in('staff','admin'));
create policy s_admin on public.settings for update to authenticated using(my_role()='admin') with check(my_role()='admin');
create policy t_read on public.transactions for select to authenticated using(my_role() in('staff','admin'));
create policy t_add on public.transactions for insert to authenticated with check(my_role()='admin' or (my_role()='staff' and created_by=auth.uid()));
create policy t_edit on public.transactions for update to authenticated using(my_role()='admin' or (my_role()='staff' and created_by=auth.uid())) with check(my_role()='admin' or (my_role()='staff' and created_by=auth.uid()));
create policy t_del on public.transactions for delete to authenticated using(my_role()='admin' or (my_role()='staff' and created_by=auth.uid()));

insert into public.settings(id) values(1);
insert into public.categories(name,position) select n,i from unnest(array['Client Retainer','Project Fee','Ad Spend Reimbursement','Other Income','Salaries','Freelancer/Contractor','Software & Tools','Ad Spend (Client)','Office Rent','Utilities','Marketing & Promotion','Travel','Bank/Card Fees','Taxes','Miscellaneous']) with ordinality as t(n,i);

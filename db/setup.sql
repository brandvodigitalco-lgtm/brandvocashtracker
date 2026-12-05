-- Brandvo Cash Manager: run once in the Neon SQL Editor (Vercel > Storage > your database > Open in Neon).
-- Access rules (pending / staff / admin) are enforced by the API in app/api/.
create table users(id uuid primary key default gen_random_uuid(), email text not null unique check(email=lower(email) and length(email) between 3 and 254),
 pass_hash text not null, role text not null default 'pending' check(role in('pending','staff','admin')), created_at timestamptz not null default now());
create table sessions(token_hash text primary key, user_id uuid not null references users on delete cascade, expires_at timestamptz not null);
create index sessions_user on sessions(user_id);
create table login_failures(email text not null, at timestamptz not null default now());
create index login_failures_email on login_failures(email, at);
create table categories(name text primary key check(length(trim(name)) between 1 and 60), position int not null default 100);
create table settings(id int primary key check(id=1), opening numeric(14,2) not null default 0);
create table transactions(id uuid primary key default gen_random_uuid(), ref text not null unique default gen_random_uuid()::text,
 date date not null, type text not null check(type in('Income','Expense')), amount numeric(14,2) not null check(amount>0),
 category text not null, description text not null, notes text not null default '',
 created_by uuid references users on delete set null, created_at timestamptz not null default clock_timestamp());

-- The last admin cannot be demoted or deleted.
create function keep_an_admin() returns trigger language plpgsql as $$ begin
 if old.role='admin' and (tg_op='DELETE' or new.role<>'admin') and not exists(select 1 from users where role='admin' and id<>old.id)
 then raise exception 'At least one admin is required'; end if; return coalesce(new, old); end $$;
create trigger keep_an_admin before update or delete on users for each row execute function keep_an_admin();

insert into settings(id) values(1);
insert into categories(name,position) select n,i from unnest(array['Client Retainer','Project Fee','Ad Spend Reimbursement','Other Income','Salaries','Freelancer/Contractor','Software & Tools','Ad Spend (Client)','Office Rent','Utilities','Marketing & Promotion','Travel','Bank/Card Fees','Taxes','Miscellaneous']) with ordinality as t(n,i);

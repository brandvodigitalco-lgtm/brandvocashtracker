insert into auth.users values('00000000-0000-0000-0000-00000000000a','admin@x'),('00000000-0000-0000-0000-00000000000b','staff@x'),('00000000-0000-0000-0000-00000000000c','new@x');
update profiles set role='admin' where email='admin@x'; update profiles set role='staff' where email='staff@x';
select count(*) seeded, sum(case when type='Income' then amount else -amount end) cash from transactions;
set role authenticated;
set app.uid='00000000-0000-0000-0000-00000000000c';
select 'pending sees' k, count(*) from transactions;
update profiles set role='admin' where email='new@x';
\echo -- pending insert (expect error)
insert into transactions(date,type,amount,category,description) values(now(),'Income',1,'x','x');
set app.uid='00000000-0000-0000-0000-00000000000b';
select 'staff sees' k, count(*) from transactions;
insert into transactions(date,type,amount,category,description) values(now(),'Income',1,'x','mine') returning description;
with u as (update transactions set amount=5 where ref='s0' returning 1) select 'staff edits others' k,count(*) from u;
with u as (delete from transactions where description='mine' returning 1) select 'staff deletes own' k,count(*) from u;
with u as (update settings set opening=9 returning 1) select 'staff opening' k,count(*) from u;
with u as (update profiles set role='admin' where email='staff@x' returning 1) select 'staff self-promote' k,count(*) from u;
set app.uid='00000000-0000-0000-0000-00000000000a';
with u as (update profiles set role='staff' where email='new@x' returning 1) select 'admin approves' k,count(*) from u;
\echo -- last admin demote (expect error)
update profiles set role='staff' where email='admin@x';
insert into transactions(ref,date,type,amount,category,description) values('s0',now(),'Income',1,'x','dup') on conflict(ref) do nothing;
set role anon;
\echo -- anon read (expect error)
select count(*) from transactions;

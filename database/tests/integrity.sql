-- Run after both demo scripts, before any application writes.
begin read only;
do $$
begin
  if (select count(*) from users) <> 15
     or (select count(*) from tweets where parent_id is null) <> 90
     or (select count(*) from tweets where parent_id is not null) <> 55
     or (select count(*) from tweets where deleted_at is not null) <> 3
     or not exists (select from likes)
     or not exists (select from follows)
     or exists (select from likes l join tweets t on t.id = l.tweet_id where t.deleted_at is not null)
  then raise exception 'Unexpected social demo data'; end if;

  if (select count(*) from messages) <> 47
     or (select count(*) from messages where read_at is null) <> 7
     or (select count(distinct (least(sender_id,recipient_id), greatest(sender_id,recipient_id)))
         from messages) <> 10
     or (select count(distinct sender_id) from messages m join users u on u.id = m.recipient_id
         where u.username = 'ayse_kaya' and m.read_at is null) <> 2
     or exists (select from users u join messages m on u.id in (m.sender_id, m.recipient_id)
                where u.username = 'yeni_uye')
  then raise exception 'Unexpected conversation or unread counts'; end if;

  -- Compare both directions so missing and spurious notifications are caught.
  if exists (
    with expected as (
      select t.user_id, l.user_id as actor, 'like' as kind, t.id
      from likes l join tweets t on t.id = l.tweet_id where t.user_id <> l.user_id
      union all
      select p.user_id, r.user_id, 'reply', r.id
      from tweets r join tweets p on p.id = r.parent_id
      where r.deleted_at is null and r.user_id <> p.user_id
      union all
      select following_id, follower_id, 'follow', null from follows
    ), actual as (select recipient_id, actor_id, type, tweet_id from notifications)
    (table expected except all table actual) union all (table actual except all table expected)
  ) then raise exception 'Notifications do not match the source events'; end if;

  if (select count(*) from pg_tables where schemaname = 'public' and rowsecurity) <> 6
     or exists (select from pg_policies where schemaname = 'public')
     or exists (
       select from pg_tables cross join (values ('anon'), ('authenticated')) as roles(role_name)
       where schemaname = 'public' and has_table_privilege(role_name, 'public.' || tablename,
         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
     )
  then raise exception 'RLS or role grants differ from the schema contract'; end if;
end $$;
rollback;

-- Permissions are tested separately so the fixture checks remain read-only.
\ir access.sql
\echo OK: 96 ACL and RLS checks

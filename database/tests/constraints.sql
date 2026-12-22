-- Negative tests must hit the intended named constraint, not just any SQL error.
begin;
create function pg_temp.expect_violation(expected text, statement text)
returns void language plpgsql as $$
declare actual text;
begin
  execute statement;
  raise exception 'Missing violation for %', expected;
exception when check_violation or unique_violation or foreign_key_violation then
  get stacked diagnostics actual = constraint_name;
  if actual is distinct from expected then raise; end if;
end $$;

-- Check both writes, including ASCII I under Turkish locale settings.
select pg_temp.expect_violation('users_username_not_reserved',
  format('update users set username = %L where username = ''yeni_uye''', candidate))
from (values ('search'), ('SeaRch'), ('suggestions'), ('SUGGESTIONS')) names(candidate);

select pg_temp.expect_violation('users_username_not_reserved', $$
  insert into users(username, display_name, email, password_hash)
  select 'SEARCH', display_name, 'reserved@example.org', password_hash
  from users where username = 'yeni_uye'
$$);
update users set username = 'search_1' where username = 'yeni_uye';
update users set username = 'suggestions2' where username = 'search_1';
update users set username = 'yeni_uye' where username = 'suggestions2';

select pg_temp.expect_violation(name, command)
from (values
  ('users_username_key', $$update users set username = 'AYSE_KAYA' where username = 'yeni_uye'$$),
  ('users_email_key', $$update users set email = 'AYSE_KAYA@EXAMPLE.COM' where username = 'yeni_uye'$$),
  ('users_username_format', $$update users set username = 'x!' where username = 'yeni_uye'$$),
  ('users_password_hash_bcrypt', $$update users set password_hash = 'invalid'$$),
  ('users_website_http', $$update users set website = 'ftp://example.org'$$),
  ('tweets_content_state', $$update tweets set deleted_at = now() where deleted_at is null$$),
  ('tweets_content_state', $$update tweets set content = null where deleted_at is null$$),
  ('tweets_not_own_parent', $$update tweets set parent_id = id$$),
  ('tweets_user_id_fkey', $$update tweets set user_id = gen_random_uuid()$$),
  ('likes_pkey', $$insert into likes select * from likes limit 1$$),
  ('follows_pkey', $$insert into follows select * from follows limit 1$$),
  ('follows_not_self', $$insert into follows(follower_id,following_id) select id,id from users limit 1$$),
  ('messages_not_self', $$update messages set recipient_id = sender_id$$),
  ('messages_content_not_blank', $$update messages set content = '  '$$),
  ('messages_read_after_created', $$update messages set read_at = created_at - interval '1 second'$$),
  -- Both type checks reject this row. PostgreSQL evaluates the alphabetically first one.
  ('notifications_tweet_by_type', $$update notifications set type = 'unknown'$$),
  ('notifications_not_self', $$update notifications set actor_id = recipient_id$$),
  ('notifications_tweet_by_type', $$update notifications set tweet_id = null where type = 'like'$$),
  ('notifications_read_after_created', $$update notifications set read_at = created_at - interval '1 second'$$),
  ('notifications_unique_event', $$insert into notifications(recipient_id,actor_id,type,tweet_id)
     select recipient_id,actor_id,type,tweet_id from notifications where type = 'follow' limit 1$$)
) as cases(name,command);

-- Physical deletes cascade; soft deletes preserve replies.
do $$
declare author uuid; parent uuid; child uuid;
begin
  select id into strict author from users where username = 'yeni_uye';
  insert into tweets(user_id,content) values(author, repeat('🙂',280)) returning id into parent;
  insert into tweets(user_id,content,parent_id) values(author,'reply',parent) returning id into child;
  update tweets set content = null, deleted_at = now() where id = parent;
  if not exists (select from tweets where id = child and parent_id = parent)
    then raise exception 'Soft delete lost reply'; end if;
  delete from tweets where id = parent;
  if exists (select from tweets where id = child)
    then raise exception 'Cascade left an orphan'; end if;
end $$;
rollback;

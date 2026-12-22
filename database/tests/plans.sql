-- Only for the disposable test cluster. Every synthetic row and trial index is rolled back.
begin;
insert into users (username, display_name, email, password_hash)
select 'bench_' || n, 'Demo ' || n, 'bench' || n || '@example.org', u.password_hash
from generate_series(1,10000) n cross join users u where u.username = 'ayse_kaya';

insert into tweets(user_id, content, created_at)
select u.id, 'Benchmark ' || n, now() - n * interval '1 minute'
from users u cross join generate_series(1,5) n where u.username::text like 'bench%';

\set a '00000000-0000-0000-0000-000000000001'
\set b '00000000-0000-0000-0000-000000000002'
insert into messages(sender_id, recipient_id, content, created_at)
select u.id, :'a', 'Demo', now() - n * interval '1 minute'
from users u cross join generate_series(1,2) n where u.username::text like 'bench%';
insert into notifications(recipient_id,actor_id,type)
select id, :'a','follow' from users where username::text like 'bench%';
analyze users;
analyze tweets;
analyze messages;
analyze notifications;

\echo public_feed
explain (analyze, buffers)
select id, content from tweets where deleted_at is null and parent_id is null
order by created_at desc, id desc limit 21;

\echo profile
explain (analyze, buffers)
select id, content from tweets where deleted_at is null and parent_id is null and user_id = :'a'
order by created_at desc, id desc limit 21;

\echo conversation
explain (analyze, buffers)
select id, content from messages
where (sender_id = :'a' and recipient_id = :'b') or (sender_id = :'b' and recipient_id = :'a')
order by created_at desc, id desc limit 21;

\echo unread
explain (analyze, buffers)
select count(*) from notifications where recipient_id = :'a' and read_at is null;

\echo search_baseline
prepare find_user(text) as
select id, username, display_name from users
where lower(username) like $1 or lower(display_name) like $1
order by username limit 10;
explain (analyze, buffers) execute find_user('%9999%');

\echo search_trial
create extension if not exists pg_trgm with schema extensions;
create index trial_username on users using gin (lower(username) extensions.gin_trgm_ops);
create index trial_display on users using gin (lower(display_name) extensions.gin_trgm_ops);
analyze users;
explain (analyze, buffers) execute find_user('%9999%');
select pg_size_pretty(pg_relation_size('trial_username') + pg_relation_size('trial_display')) as trial_size;
rollback;

-- Each trial starts with only the original fixture and rolls back independently.
\set scale 2000
\ir benchmark.sql
\set scale 20000
\ir benchmark.sql

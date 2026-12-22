-- psql input: scale (number of users). Each run starts from the same seed.
begin;
create temporary table timings (scenario text, sample integer, ms double precision);
insert into users(username, display_name, email, password_hash)
select 'perf_' || n, 'Demo ' || n, 'perf' || n || '@example.org', u.password_hash
from generate_series(1, :scale) n cross join users u where u.username = 'ayse_kaya';

insert into tweets(user_id, content, created_at)
select u.id, 'page ' || n, now() - n * interval '1 hour'
from users u cross join generate_series(1,5) n where u.username::text like 'perf\_%';
analyze users;
analyze tweets;

-- Two warm-ups followed by 25 timed samples. Interleave the two query shapes.
create function pg_temp.page_samples(depth integer) returns void language plpgsql as $$
declare
  anchor tweets%rowtype;
  a uuid[];
  b uuid[];
  started timestamptz;
begin
  select * into strict anchor from tweets where parent_id is null and deleted_at is null
    order by created_at desc, id desc offset (depth-1) limit 1;
  for i in -1..25 loop
    started := clock_timestamp();
    select array(select id from tweets where parent_id is null and deleted_at is null
                 order by created_at desc, id desc offset depth limit 20) into a;
    insert into timings values ('offset', i, 1000*extract(epoch from clock_timestamp()-started));
    started := clock_timestamp();
    select array(select id from tweets where parent_id is null and deleted_at is null
                 and (created_at,id) < (anchor.created_at,anchor.id)
                 order by created_at desc, id desc limit 20) into b;
    insert into timings values ('cursor', i, 1000*extract(epoch from clock_timestamp()-started));
    if cardinality(a) <> 20 or a is distinct from b then
      raise exception 'Different page at offset %', depth;
    end if;
  end loop;
end $$;

create function pg_temp.search_samples(stage text) returns void language plpgsql as $$
declare
  started timestamptz;
  matches uuid[];
  pattern text;
begin
  for i in -1..25 loop
    foreach pattern in array array['%1999%', '%demo%'] loop
      started := clock_timestamp();
      select array(select id from users where lower(username) like pattern or lower(display_name) like pattern
                   order by username limit 10) into matches;
      insert into timings values (stage || ' ' || pattern, i, 1000*extract(epoch from clock_timestamp()-started));
      if cardinality(matches) = 0 then raise exception 'No search matches'; end if;
    end loop;
    started := clock_timestamp();
    update users set display_name = 'Revision ' || i
      where username in (select ('perf_' || n)::citext from generate_series(1,25) n);
    if not found then raise exception 'No benchmark rows changed'; end if;
    insert into timings values (stage || ' update', i, 1000*extract(epoch from clock_timestamp()-started));
  end loop;
end $$;

select pg_temp.page_samples(:scale * 4);
select pg_temp.search_samples('base');
create extension if not exists pg_trgm with schema extensions;
create index bench_user on users using gin (lower(username) extensions.gin_trgm_ops);
create index bench_display on users using gin (lower(display_name) extensions.gin_trgm_ops);
analyze users;
select pg_temp.search_samples('gin');
select :scale as extra_users, scenario, count(*) as samples,
       round(percentile_cont(0.5) within group (order by ms)::numeric,3) as median_ms,
       round(percentile_cont(0.95) within group (order by ms)::numeric,3) as p95_ms
from timings where sample > 0 group by scenario order by scenario;
rollback;

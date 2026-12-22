-- Read-only postconditions for the numbered changes. No migration is applied here.
begin read only;
do $$
declare
  expected record;
  actual text;
  required text;
begin
  if (select count(*) from pg_tables where schemaname = 'public'
      and tablename in ('messages','notifications') and rowsecurity) <> 2 then
    raise exception '001: expected messages and notifications with RLS';
  end if;
  -- PostgreSQL deparses these definitions in canonical form. Compare the
  -- table, method, key order, direction and predicate, even for same-name indexes.
  for expected in
    select * from (values
      ('ix_messages_pair_created', 'messages', '(sender_id, recipient_id, created_at DESC, id DESC)'),
      ('ix_messages_recipient_created', 'messages', '(recipient_id, created_at DESC, id DESC)'),
      ('ix_notifications_recipient_created', 'notifications', '(recipient_id, created_at DESC, id DESC)'),
      ('ix_notifications_recipient_unread', 'notifications', '(recipient_id) WHERE (read_at IS NULL)'),
      ('ix_notifications_actor', 'notifications', '(actor_id)'),
      ('ix_notifications_tweet', 'notifications', '(tweet_id) WHERE (tweet_id IS NOT NULL)'),
      ('notifications_unique_event', 'notifications',
       '(recipient_id, actor_id, type, tweet_id) NULLS NOT DISTINCT')
    ) as definitions(index_name, table_name, keys)
  loop
    select pg_get_indexdef(i.indexrelid) into actual
    from pg_index i
    where i.indexrelid = to_regclass('public.' || expected.index_name)
      and i.indisvalid and i.indisready and i.indislive;

    if actual is null then
      raise exception '001: missing or invalid index %', expected.index_name;
    end if;
    required := format('CREATE %sINDEX %I ON public.%I USING btree %s',
      case when expected.index_name = 'notifications_unique_event' then 'UNIQUE ' else '' end,
      expected.index_name, expected.table_name, expected.keys);
    if actual <> required then
      raise exception '001: wrong definition for %', expected.index_name
        using detail = format('Expected %s, found %s', required, actual);
    end if;
  end loop;
  raise notice '001: version checks passed';
end $$;
do $$
begin
  if not exists (select from pg_constraint
                 where conrelid = 'public.users'::regclass and contype = 'c'
                   and conname = 'users_username_not_reserved' and convalidated) then
    raise exception '002: reserved username constraint missing or not validated';
  end if;
end $$;
rollback;

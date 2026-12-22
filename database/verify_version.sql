-- Read-only postconditions for the numbered changes. No migration is applied here.
begin read only;
do $$
declare
  required_index text;
begin
  if (select count(*) from pg_tables where schemaname = 'public'
      and tablename in ('messages','notifications') and rowsecurity) <> 2 then
    raise exception '001: expected messages and notifications with RLS';
  end if;
  if not exists (select from pg_index
                 where indrelid = 'public.notifications'::regclass
                   and indexrelid = to_regclass('public.notifications_unique_event')
                   and indisunique and indnullsnotdistinct and indisvalid) then
    raise exception '001: notification uniqueness is missing or invalid';
  end if;
  foreach required_index in array array[
    'ix_messages_pair_created', 'ix_messages_recipient_created',
    'ix_notifications_recipient_created', 'ix_notifications_recipient_unread',
    'ix_notifications_actor', 'ix_notifications_tweet'
  ] loop
    if not exists (select from pg_index where indexrelid = to_regclass('public.' || required_index)
                   and indisvalid) then
      raise exception '001: missing or invalid index %', required_index;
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

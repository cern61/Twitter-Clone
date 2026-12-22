-- Only on a disposable seeded database. No grant or data change may persist.
begin;
set local row_security = on;
grant usage on schema public to anon, authenticated;

do $$
declare
  tbl text;
  client_role text;
  operation text;
  affected bigint;
  seeded bigint;
  rls_only boolean;
begin
  foreach tbl in array array['users', 'tweets', 'likes', 'follows', 'messages', 'notifications'] loop
    execute format('select count(*) from public.%I', tbl) into seeded;
    if seeded = 0 then
      raise exception 'Empty fixture for %', tbl;
    end if;

    foreach rls_only in array array[false, true] loop
      if rls_only then
        -- Isolate the RLS default-deny behavior from the normal table ACLs.
        execute format('grant select, insert, update, delete on public.%I to anon, authenticated', tbl);
      end if;
      foreach client_role in array array['anon', 'authenticated'] loop
        execute format('set local role %I', client_role);
        foreach operation in array array[
          format('select 1 from public.%I limit 1', tbl),
          format('insert into public.%I default values', tbl),
          format('update public.%I set created_at = now()', tbl),
          format('delete from public.%I', tbl)
        ] loop
          begin
            execute operation;
            get diagnostics affected = row_count;
            -- With grants, reads and mutations of existing rows see zero rows.
            if not rls_only or operation like 'insert %' or affected <> 0 then
              raise exception 'Unexpected success for %: % (% rows, RLS only: %)',
                client_role, operation, affected, rls_only;
            end if;
          exception when insufficient_privilege then
            -- Without grants every operation fails. With grants only INSERT
            -- raises 42501 (RLS WITH CHECK runs before NOT NULL constraints).
            if rls_only and operation not like 'insert %' then
              raise;
            end if;
          end;
        end loop;
        reset role;
      end loop;
    end loop;
  end loop;
end $$;
rollback;

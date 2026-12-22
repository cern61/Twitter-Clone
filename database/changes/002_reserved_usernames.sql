-- Eski bir hesapla çakışırsa doğrulama işlemi durdurur. Hesap adı değiştirilmez.
begin;
alter table public.users add constraint users_username_not_reserved
    check (lower(username::text collate "C") not in ('search', 'suggestions'));
commit;

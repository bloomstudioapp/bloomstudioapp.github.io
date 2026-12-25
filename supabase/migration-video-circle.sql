-- Видеосообщения-кружки (video note) в чате
alter table public.messages add column if not exists video_url text;
alter table public.messages add column if not exists video_dur integer;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'public.messages'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%image_url%' loop
    execute 'alter table public.messages drop constraint ' || quote_ident(c.conname);
  end loop;
  alter table public.messages add constraint messages_content_check check (text <> '' or image_url is not null or audio_url is not null or video_url is not null or ref_id is not null);
end $$;
notify pgrst, 'reload schema';

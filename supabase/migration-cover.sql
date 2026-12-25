-- Обложка профиля (фото за аватаром)
alter table public.profiles add column if not exists cover_url text;
notify pgrst, 'reload schema';

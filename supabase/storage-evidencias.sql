-- Bucket público para las imágenes de evidencia (el link de acceso
-- no requiere sesión, así se puede pegar directo en el PDF de reportes)
insert into storage.buckets (id, name, public)
values ('evidencias', 'evidencias', true)
on conflict (id) do nothing;

create policy "lectura publica evidencias"
on storage.objects for select
using (bucket_id = 'evidencias');

create policy "subida evidencias usuarios autenticados"
on storage.objects for insert
with check (bucket_id = 'evidencias' and auth.role() = 'authenticated');

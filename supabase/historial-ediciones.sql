-- Historial de ediciones: cada cambio a una solicitud queda registrado,
-- en vez de simplemente bloquearse. Esto es MÁS fuerte como evidencia
-- que el bloqueo total: nada se esconde, todo cambio queda con nombre y fecha.

create table solicitudes_historial (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid references solicitudes(id) on delete cascade,
  campo text not null,
  valor_anterior text,
  valor_nuevo text,
  editado_por uuid references profiles(id),
  editado_en timestamptz default now()
);

alter table solicitudes_historial enable row level security;
create policy "acceso por cliente" on solicitudes_historial
for all using (
  exists (
    select 1 from solicitudes s
    join client_members cm on cm.client_id = s.client_id
    where s.id = solicitudes_historial.solicitud_id and cm.user_id = auth.uid()
  )
);

-- Se reemplaza el trigger anterior (que bloqueaba todo) por uno que:
-- 1. Sigue bloqueando el origen para siempre (creado_por_rol, creado_por,
--    en_representacion_cliente) — eso es lo que nunca se debe poder tocar.
-- 2. Registra en el historial cualquier cambio a título, descripción, tipo,
--    costo adicional, fecha de solicitud o estado.
drop trigger if exists trg_lock_origen on solicitudes;
drop function if exists lock_origen_solicitud();

create or replace function log_edicion_solicitud()
returns trigger as $$
begin
  if old.creado_por_rol is distinct from new.creado_por_rol
     or old.creado_por is distinct from new.creado_por
     or old.en_representacion_cliente is distinct from new.en_representacion_cliente then
    raise exception 'El origen de la solicitud no puede modificarse';
  end if;

  if old.titulo is distinct from new.titulo then
    insert into solicitudes_historial (solicitud_id, campo, valor_anterior, valor_nuevo, editado_por)
    values (new.id, 'titulo', old.titulo, new.titulo, auth.uid());
  end if;

  if old.descripcion is distinct from new.descripcion then
    insert into solicitudes_historial (solicitud_id, campo, valor_anterior, valor_nuevo, editado_por)
    values (new.id, 'descripcion', old.descripcion, new.descripcion, auth.uid());
  end if;

  if old.tipo is distinct from new.tipo then
    insert into solicitudes_historial (solicitud_id, campo, valor_anterior, valor_nuevo, editado_por)
    values (new.id, 'tipo', old.tipo, new.tipo, auth.uid());
  end if;

  if old.costo_adicional is distinct from new.costo_adicional then
    insert into solicitudes_historial (solicitud_id, campo, valor_anterior, valor_nuevo, editado_por)
    values (new.id, 'costo_adicional', old.costo_adicional::text, new.costo_adicional::text, auth.uid());
  end if;

  if old.fecha_solicitud is distinct from new.fecha_solicitud then
    insert into solicitudes_historial (solicitud_id, campo, valor_anterior, valor_nuevo, editado_por)
    values (new.id, 'fecha_solicitud', old.fecha_solicitud::text, new.fecha_solicitud::text, auth.uid());
  end if;

  if old.estado is distinct from new.estado then
    insert into solicitudes_historial (solicitud_id, campo, valor_anterior, valor_nuevo, editado_por)
    values (new.id, 'estado', old.estado, new.estado, auth.uid());
  end if;

  return new;
end;
$$ language plpgsql;

create trigger trg_log_edicion
before update on solicitudes
for each row execute function log_edicion_solicitud();

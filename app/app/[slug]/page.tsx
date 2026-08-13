"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const MAGENTA = "#E5006D";

const Logo = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <path d="M20 15 L45 50 L20 85 L38 85 L63 50 L38 15 Z" fill={MAGENTA} />
    <rect x="62" y="15" width="14" height="70" fill={MAGENTA} />
  </svg>
);

const estadoConfig: Record<string, { label: string; color: string; bg: string }> = {
  solicitado: { label: "Solicitado", color: "#5F5E5A", bg: "#F1EFE8" },
  en_proceso: { label: "En proceso", color: "#B5750B", bg: "#FCEFDA" },
  entregado: { label: "Entregado", color: "#185FA5", bg: "#E6F1FB" },
  aprobado: { label: "Aprobado", color: "#0F6E56", bg: "#E1F5EE" },
  observado: { label: "Observado", color: "#A32D2D", bg: "#FCEBEB" },
};

type Solicitud = {
  id: string;
  titulo: string;
  descripcion: string | null;
  tipo: "estrategico" | "adicional";
  estado: string;
  creado_por_rol: "cliente" | "agencia";
  en_representacion_cliente: boolean;
  fecha_solicitud: string;
  fecha_entrega: string | null;
  costo_adicional: number | null;
  evidencias: { tipo: string; url: string }[];
  solicitudes_historial: {
    id: string;
    campo: string;
    valor_anterior: string | null;
    valor_nuevo: string | null;
    editado_en: string;
  }[];
};

const CAMPO_LABEL: Record<string, string> = {
  titulo: "Título",
  descripcion: "Descripción",
  tipo: "Tipo",
  costo_adicional: "Costo adicional",
  fecha_solicitud: "Fecha de solicitud",
  estado: "Estado",
};

function toDatetimeLocal(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ClientAppPage() {
  const params = useParams();
  const slug = params.slug as string;
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [role, setRole] = useState<"ceo_agencia" | "ceo_cliente" | null>(null);
  const [tab, setTab] = useState("bitacora");
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [expandidoHistorial, setExpandidoHistorial] = useState<string | null>(null);
  const [entregaModal, setEntregaModal] = useState<{ id: string; link: string } | null>(null);
  const [entregando, setEntregando] = useState(false);
  const [adsModalOpen, setAdsModalOpen] = useState(false);
  const [adsForm, setAdsForm] = useState({ nombre: "", monto: "", fechaInicio: "" });
  const [adsError, setAdsError] = useState("");
  const [adsSaving, setAdsSaving] = useState(false);
  const [dmModalOpen, setDmModalOpen] = useState(false);
  const [dmForm, setDmForm] = useState({ servicioMedularId: "", atendidos: "", pasadosWhatsapp: "" });
  const [dmError, setDmError] = useState("");
  const [dmSaving, setDmSaving] = useState(false);
  const [servicios, setServicios] = useState<{ id: string; nombre: string }[]>([]);
  const [form, setForm] = useState({
    titulo: "",
    tipo: "estrategico",
    costoAdicional: "",
    enRepresentacionCliente: false,
    evidenciaUrl: "",
    fechaSolicitud: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function cargarDatos() {
    setLoading(true);
    setErrorMsg("");
    try {
      const [resSolicitudes, resDashboard, resServicios] = await Promise.all([
        fetch(`/api/solicitudes?client=${slug}`),
        fetch(`/api/dashboard/${slug}`),
        fetch(`/api/servicios-medulares?client=${slug}`),
      ]);

      if (resSolicitudes.status === 401 || resDashboard.status === 401) {
        router.push("/login");
        return;
      }

      const dataSolicitudes = await resSolicitudes.json();
      const dataDashboard = await resDashboard.json();
      const dataServicios = await resServicios.json();

      if (dataSolicitudes.error) throw new Error(dataSolicitudes.error);
      if (dataDashboard.error) throw new Error(dataDashboard.error);

      setSolicitudes(dataSolicitudes.data || []);
      setRole(dataSolicitudes.role);
      setDashboard(dataDashboard);
      setServicios(dataServicios.data || []);
    } catch (e: any) {
      setErrorMsg(e.message || "No se pudo cargar la información.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarDatos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  async function submitSolicitud() {
    const errs: Record<string, string> = {};
    if (!form.titulo.trim()) errs.titulo = "Escribe un título para la solicitud.";
    if (form.tipo === "adicional" && !form.costoAdicional) {
      errs.costoAdicional = "Indica el costo de este adicional.";
    }
    if (Object.keys(errs).length) {
      setFormErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const esEdicion = !!editandoId;
      const url = esEdicion ? `/api/solicitudes/${editandoId}` : "/api/solicitudes";
      const method = esEdicion ? "PATCH" : "POST";
      const bodyPayload: Record<string, unknown> = {
        titulo: form.titulo,
        tipo: form.tipo,
        costoAdicional: form.costoAdicional ? Number(form.costoAdicional) : null,
        fechaSolicitud: form.fechaSolicitud ? new Date(form.fechaSolicitud).toISOString() : undefined,
      };
      if (!esEdicion) {
        bodyPayload.clientSlug = slug;
        bodyPayload.enRepresentacionCliente = form.enRepresentacionCliente;
        bodyPayload.evidencia = form.evidenciaUrl ? { tipo: "link", url: form.evidenciaUrl } : null;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setForm({ titulo: "", tipo: "estrategico", costoAdicional: "", enRepresentacionCliente: false, evidenciaUrl: "", fechaSolicitud: "" });
      setFormErrors({});
      setModalOpen(false);
      setEditandoId(null);
      cargarDatos();
    } catch (e: any) {
      setFormErrors({ general: e.message || "No se pudo guardar la solicitud." });
    } finally {
      setSaving(false);
    }
  }

  function abrirEdicion(s: Solicitud) {
    setForm({
      titulo: s.titulo,
      tipo: s.tipo,
      costoAdicional: s.costo_adicional ? String(s.costo_adicional) : "",
      enRepresentacionCliente: s.en_representacion_cliente,
      evidenciaUrl: "",
      fechaSolicitud: toDatetimeLocal(s.fecha_solicitud),
    });
    setEditandoId(s.id);
    setFormErrors({});
    setModalOpen(true);
  }

  function abrirNueva() {
    setForm({ titulo: "", tipo: "estrategico", costoAdicional: "", enRepresentacionCliente: false, evidenciaUrl: "", fechaSolicitud: toDatetimeLocal(new Date().toISOString()) });
    setEditandoId(null);
    setFormErrors({});
    setModalOpen(true);
  }

  async function cambiarEstado(id: string, estado: string) {
    try {
      const res = await fetch(`/api/solicitudes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      cargarDatos();
    } catch (e: any) {
      setErrorMsg(e.message || "No se pudo actualizar el estado.");
    }
  }

  async function confirmarEntrega() {
    if (!entregaModal) return;
    setEntregando(true);
    try {
      // 1. Se adjunta el link de lo publicado (ahora sí existe)
      if (entregaModal.link.trim()) {
        const fd = new FormData();
        fd.append("solicitudId", entregaModal.id);
        fd.append("link", entregaModal.link.trim());
        const resEvidencia = await fetch("/api/evidencias", { method: "POST", body: fd });
        const dataEvidencia = await resEvidencia.json();
        if (dataEvidencia.error) throw new Error(dataEvidencia.error);
      }
      // 2. Se marca como entregado
      const res = await fetch(`/api/solicitudes/${entregaModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "entregado" }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setEntregaModal(null);
      cargarDatos();
    } catch (e: any) {
      setErrorMsg(e.message || "No se pudo confirmar la entrega.");
    } finally {
      setEntregando(false);
    }
  }

  async function guardarAds() {
    if (!adsForm.nombre.trim() || !adsForm.monto) {
      setAdsError("Escribe el nombre de la campaña y el monto.");
      return;
    }
    setAdsSaving(true);
    setAdsError("");
    try {
      const res = await fetch("/api/ads-campanas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSlug: slug,
          nombre: adsForm.nombre,
          monto: Number(adsForm.monto),
          fechaInicio: adsForm.fechaInicio || null,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setAdsForm({ nombre: "", monto: "", fechaInicio: "" });
      setAdsModalOpen(false);
      cargarDatos();
    } catch (e: any) {
      setAdsError(e.message || "No se pudo registrar la campaña.");
    } finally {
      setAdsSaving(false);
    }
  }

  async function guardarDmLead() {
    if (!dmForm.servicioMedularId || !dmForm.atendidos) {
      setDmError("Selecciona el servicio e indica cuántos leads se atendieron.");
      return;
    }
    setDmSaving(true);
    setDmError("");
    try {
      const res = await fetch("/api/dm-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSlug: slug,
          servicioMedularId: dmForm.servicioMedularId,
          atendidos: Number(dmForm.atendidos),
          pasadosWhatsapp: Number(dmForm.pasadosWhatsapp || 0),
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setDmForm({ servicioMedularId: "", atendidos: "", pasadosWhatsapp: "" });
      setDmModalOpen(false);
      cargarDatos();
    } catch (e: any) {
      setDmError(e.message || "No se pudo registrar el lead.");
    } finally {
      setDmSaving(false);
    }
  }

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui" }}>
        Cargando...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", gap: 12, alignItems: "center", justifyContent: "center", fontFamily: "system-ui", padding: 20, textAlign: "center" }}>
        <div style={{ color: "#A32D2D", fontWeight: 600 }}>{errorMsg}</div>
        <button onClick={cargarDatos} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #DDD", background: "#fff", cursor: "pointer" }}>
          Reintentar
        </button>
      </div>
    );
  }

  const adicionales = solicitudes.filter((s) => s.tipo === "adicional");
  const totalAdicionales = dashboard?.totalAdicionales ?? 0;
  const feeMensual = dashboard?.plan?.fee_monthly ?? 0;
  const publicacionesHechas = dashboard?.publicacionesHechas ?? 0;
  const publicacionesIncluidas = dashboard?.publicacionesIncluidas ?? 0;
  const ads = dashboard?.ads ?? [];
  const totalAds = dashboard?.totalAds ?? 0;
  const leads = dashboard?.leads ?? [];

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", background: "#FFFFFF", minHeight: "100vh", color: "#1A1A1A" }}>
      <div style={{ borderBottom: "1px solid #EDEDED", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Logo size={26} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: 0.3 }}>REFRESKITO PROOF</div>
            <div style={{ fontSize: 12, color: "#8A8A8A" }}>Cliente: {dashboard?.client?.name || slug}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 12, padding: "4px 10px", borderRadius: 999, background: "#F1EFE8", color: "#5F5E5A", fontWeight: 600 }}>
            {role === "ceo_agencia" ? "CEO Agencia" : "CEO Cliente"}
          </span>
          <button onClick={handleLogout} style={{ border: "1px solid #DDD", background: "#fff", padding: "6px 12px", borderRadius: 8, fontSize: 12, cursor: "pointer" }}>
            Salir
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 4, padding: "0 24px", borderBottom: "1px solid #EDEDED", overflowX: "auto" }}>
        {[
          { id: "bitacora", label: "Bitácora de solicitudes" },
          { id: "estrategica", label: "Área estratégica" },
          { id: "adicionales", label: "Actividades adicionales" },
          { id: "resumen", label: "Resumen del mes" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: "12px 6px",
              marginRight: 20,
              border: "none",
              background: "transparent",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
              color: tab === t.id ? MAGENTA : "#8A8A8A",
              borderBottom: tab === t.id ? `2px solid ${MAGENTA}` : "2px solid transparent",
              whiteSpace: "nowrap",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ padding: 24, maxWidth: 900, margin: "0 auto" }}>
        {tab === "bitacora" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: "#8A8A8A" }}>{solicitudes.length} solicitudes registradas</div>
              <button
                onClick={abrirNueva}
                style={{ background: MAGENTA, color: "#fff", border: "none", padding: "9px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                + Nueva solicitud
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {solicitudes.length === 0 && (
                <div style={{ color: "#8A8A8A", fontSize: 13, textAlign: "center", padding: 40 }}>
                  Todavía no hay solicitudes registradas.
                </div>
              )}
              {solicitudes.map((s) => {
                const cfg = estadoConfig[s.estado] || estadoConfig.solicitado;
                return (
                  <div key={s.id} style={{ border: "1px solid #EDEDED", borderRadius: 12, padding: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>{s.titulo}</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, background: s.tipo === "estrategico" ? "#FBEAF0" : "#EEEDFE", color: s.tipo === "estrategico" ? "#993556" : "#3C3489", fontWeight: 600 }}>
                            {s.tipo === "estrategico" ? "Estratégico" : `Adicional${s.costo_adicional ? ` · $${s.costo_adicional}` : ""}`}
                          </span>
                          <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, background: "#F1EFE8", color: "#5F5E5A", fontWeight: 600 }}>
                            {s.creado_por_rol === "cliente" ? "Solicitado por el cliente" : "Registrado por la agencia"}
                          </span>
                          {s.en_representacion_cliente && (
                            <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, background: "#FAEEDA", color: "#854F0B", fontWeight: 600 }}>
                              En representación del cliente
                            </span>
                          )}
                        </div>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999, background: cfg.bg, color: cfg.color }}>
                        {cfg.label}
                      </span>
                    </div>
                    <div style={{ marginTop: 12, display: "flex", gap: 20, flexWrap: "wrap", fontSize: 12, color: "#8A8A8A" }}>
                      <div>Solicitado: {new Date(s.fecha_solicitud).toLocaleString("es-VE")}</div>
                      <div>Entregado: {s.fecha_entrega ? new Date(s.fecha_entrega).toLocaleString("es-VE") : "— pendiente"}</div>
                    </div>
                    {s.evidencias?.length > 0 && (
                      <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {s.evidencias.map((e, i) => (
                          <a key={i} href={e.url} target="_blank" rel="noreferrer" style={{ fontSize: 12, padding: "4px 8px", borderRadius: 6, background: "#F7F7F7", color: MAGENTA, textDecoration: "none" }}>
                            {e.tipo === "imagen" ? "Imagen" : "Link"}: {e.url}
                          </a>
                        ))}
                      </div>
                    )}

                    {role === "ceo_agencia" && s.estado === "solicitado" && (
                      <button onClick={() => cambiarEstado(s.id, "en_proceso")} style={{ marginTop: 10, marginRight: 8, fontSize: 12, border: "1px solid #DDD", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                        Pasar a en proceso
                      </button>
                    )}
                    {role === "ceo_agencia" && s.estado === "en_proceso" && (
                      <button onClick={() => setEntregaModal({ id: s.id, link: "" })} style={{ marginTop: 10, marginRight: 8, fontSize: 12, border: "1px solid #DDD", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                        Marcar como entregado
                      </button>
                    )}
                    {role === "ceo_agencia" && (
                      <button onClick={() => abrirEdicion(s)} style={{ marginTop: 10, fontSize: 12, border: "1px solid #DDD", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                        Editar
                      </button>
                    )}
                    {role === "ceo_cliente" && s.estado === "entregado" && (
                      <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
                        <button onClick={() => cambiarEstado(s.id, "aprobado")} style={{ fontSize: 12, border: "1px solid #0F6E56", color: "#0F6E56", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                          Aprobar
                        </button>
                        <button onClick={() => cambiarEstado(s.id, "observado")} style={{ fontSize: 12, border: "1px solid #A32D2D", color: "#A32D2D", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                          Observar
                        </button>
                      </div>
                    )}

                    {s.solicitudes_historial?.length > 0 && (
                      <div style={{ marginTop: 10 }}>
                        <button
                          onClick={() => setExpandidoHistorial(expandidoHistorial === s.id ? null : s.id)}
                          style={{ fontSize: 11, color: "#8A8A8A", background: "transparent", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline" }}
                        >
                          {expandidoHistorial === s.id ? "Ocultar" : "Ver"} historial de cambios ({s.solicitudes_historial.length})
                        </button>
                        {expandidoHistorial === s.id && (
                          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
                            {s.solicitudes_historial
                              .slice()
                              .sort((a, b) => new Date(b.editado_en).getTime() - new Date(a.editado_en).getTime())
                              .map((h) => (
                                <div key={h.id} style={{ fontSize: 11, color: "#8A8A8A", background: "#F7F7F7", borderRadius: 6, padding: "6px 8px" }}>
                                  <strong>{CAMPO_LABEL[h.campo] || h.campo}</strong>: "{h.valor_anterior ?? "—"}" → "{h.valor_nuevo ?? "—"}"
                                  {" · "}{new Date(h.editado_en).toLocaleString("es-VE")}
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "estrategica" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ border: "1px solid #EDEDED", borderRadius: 12, padding: 18, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 12, color: "#8A8A8A", fontWeight: 600 }}>Fee mensual</div>
                <div style={{ fontSize: 26, fontWeight: 700, color: MAGENTA }}>${feeMensual} USD</div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Publicaciones del mes</div>
              <div style={{ background: "#F7F7F7", borderRadius: 8, height: 10, overflow: "hidden", marginBottom: 6 }}>
                <div style={{ width: `${publicacionesIncluidas ? (publicacionesHechas / publicacionesIncluidas) * 100 : 0}%`, background: MAGENTA, height: "100%" }} />
              </div>
              <div style={{ fontSize: 12, color: "#8A8A8A" }}>{publicacionesHechas} de {publicacionesIncluidas} incluidas en el fee</div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>Gestión de ADS</div>
                {role === "ceo_agencia" && (
                  <button onClick={() => setAdsModalOpen(true)} style={{ fontSize: 12, border: "1px solid #DDD", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                    + Registrar campaña
                  </button>
                )}
              </div>
              <div style={{ border: "1px solid #EDEDED", borderRadius: 10, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#F7F7F7" }}>
                      <th style={{ textAlign: "left", padding: "8px 12px", fontSize: 12, color: "#8A8A8A" }}>Campaña</th>
                      <th style={{ textAlign: "left", padding: "8px 12px", fontSize: 12, color: "#8A8A8A" }}>Fecha</th>
                      <th style={{ textAlign: "right", padding: "8px 12px", fontSize: 12, color: "#8A8A8A" }}>Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ads.map((a: any, i: number) => (
                      <tr key={i} style={{ borderTop: "1px solid #EDEDED" }}>
                        <td style={{ padding: "8px 12px" }}>{a.nombre}</td>
                        <td style={{ padding: "8px 12px", color: "#8A8A8A" }}>{a.fecha_inicio}</td>
                        <td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 600 }}>${a.monto}</td>
                      </tr>
                    ))}
                    {ads.length === 0 && (
                      <tr><td colSpan={3} style={{ padding: 12, textAlign: "center", color: "#8A8A8A" }}>Sin campañas registradas todavía.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ fontSize: 12, color: "#8A8A8A", marginTop: 6 }}>Total invertido: <strong style={{ color: "#1A1A1A" }}>${totalAds}</strong></div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>Gestión de DM</div>
                {role === "ceo_agencia" && (
                  <button onClick={() => setDmModalOpen(true)} style={{ fontSize: 12, border: "1px solid #DDD", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                    + Registrar leads
                  </button>
                )}
              </div>
              <div style={{ border: "1px solid #EDEDED", borderRadius: 10, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#F7F7F7" }}>
                      <th style={{ textAlign: "left", padding: "8px 12px", fontSize: 12, color: "#8A8A8A" }}>Servicio</th>
                      <th style={{ textAlign: "right", padding: "8px 12px", fontSize: 12, color: "#8A8A8A" }}>Atendidos</th>
                      <th style={{ textAlign: "right", padding: "8px 12px", fontSize: 12, color: "#8A8A8A" }}>A WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((d: any, i: number) => (
                      <tr key={i} style={{ borderTop: "1px solid #EDEDED" }}>
                        <td style={{ padding: "8px 12px" }}>{d.servicio}</td>
                        <td style={{ padding: "8px 12px", textAlign: "right" }}>{d.atendidos}</td>
                        <td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 600 }}>{d.pasados_whatsapp}</td>
                      </tr>
                    ))}
                    {leads.length === 0 && (
                      <tr><td colSpan={3} style={{ padding: 12, textAlign: "center", color: "#8A8A8A" }}>Sin leads registrados todavía.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "adicionales" && (
          <div>
            <div style={{ border: "1px solid #EDEDED", borderRadius: 10, overflow: "hidden", marginBottom: 12 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: "#F7F7F7" }}>
                    <th style={{ textAlign: "left", padding: "10px 14px", fontSize: 12, color: "#8A8A8A" }}>Servicio adicional</th>
                    <th style={{ textAlign: "left", padding: "10px 14px", fontSize: 12, color: "#8A8A8A" }}>Fecha</th>
                    <th style={{ textAlign: "right", padding: "10px 14px", fontSize: 12, color: "#8A8A8A" }}>Costo</th>
                  </tr>
                </thead>
                <tbody>
                  {adicionales.map((a) => (
                    <tr key={a.id} style={{ borderTop: "1px solid #EDEDED" }}>
                      <td style={{ padding: "10px 14px" }}>{a.titulo}</td>
                      <td style={{ padding: "10px 14px", color: "#8A8A8A" }}>{new Date(a.fecha_solicitud).toLocaleDateString("es-VE")}</td>
                      <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 600 }}>${a.costo_adicional}</td>
                    </tr>
                  ))}
                  {adicionales.length === 0 && (
                    <tr><td colSpan={3} style={{ padding: 16, textAlign: "center", color: "#8A8A8A" }}>Sin adicionales este mes.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: 13, color: "#8A8A8A" }}>Total adicional este mes: <strong style={{ color: MAGENTA, fontSize: 15 }}>${totalAdicionales}</strong></div>
          </div>
        )}

        {tab === "resumen" && (
          <div>
            <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 160, background: "#F7F7F7", borderRadius: 10, padding: 16 }}>
                <div style={{ fontSize: 11, color: "#8A8A8A" }}>Fee mensual</div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>${feeMensual}</div>
              </div>
              <div style={{ flex: 1, minWidth: 160, background: "#FBEAF0", borderRadius: 10, padding: 16 }}>
                <div style={{ fontSize: 11, color: "#993556" }}>Total adicionales</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#993556" }}>${totalAdicionales}</div>
              </div>
              <div style={{ flex: 1, minWidth: 160, background: "#1A1A1A", borderRadius: 10, padding: 16 }}>
                <div style={{ fontSize: 11, color: "#C9C9C9" }}>Total a pagar</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#fff" }}>${feeMensual + totalAdicionales}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 50 }}>
          <div style={{ background: "#fff", borderRadius: 12, padding: 24, width: "100%", maxWidth: 420 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{editandoId ? "Editar solicitud" : "Nueva solicitud"}</div>
              <button onClick={() => { setModalOpen(false); setEditandoId(null); }} style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>

            {formErrors.general && <div style={{ color: "#A32D2D", fontSize: 12, marginBottom: 10 }}>{formErrors.general}</div>}

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Título</label>
            <input
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              placeholder="Ej. Publicación promoción de agosto"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: formErrors.titulo ? 2 : 12, fontSize: 13, boxSizing: "border-box" }}
            />
            {formErrors.titulo && <div style={{ color: "#A32D2D", fontSize: 12, marginBottom: 10 }}>{formErrors.titulo}</div>}

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Tipo</label>
            <select
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 12, fontSize: 13 }}
            >
              <option value="estrategico">Estratégico (dentro del fee)</option>
              <option value="adicional">Adicional (con costo aparte)</option>
            </select>

            {form.tipo === "adicional" && (
              <>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Costo del adicional (USD)</label>
                <input
                  type="number"
                  min="0"
                  value={form.costoAdicional}
                  onChange={(e) => setForm({ ...form, costoAdicional: e.target.value })}
                  placeholder="15"
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: formErrors.costoAdicional ? 2 : 12, fontSize: 13, boxSizing: "border-box" }}
                />
                {formErrors.costoAdicional && <div style={{ color: "#A32D2D", fontSize: 12, marginBottom: 10 }}>{formErrors.costoAdicional}</div>}
              </>
            )}

            {role === "ceo_agencia" && (
              <>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Fecha de la solicitud</label>
                <input
                  type="datetime-local"
                  value={form.fechaSolicitud}
                  onChange={(e) => setForm({ ...form, fechaSolicitud: e.target.value })}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 4, fontSize: 13, boxSizing: "border-box" }}
                />
                <div style={{ fontSize: 11, color: "#8A8A8A", marginBottom: 12 }}>
                  Usa la fecha real en que ocurrió (ej. si te llamaron el lunes y lo registras el miércoles), no necesariamente ahora.
                </div>
              </>
            )}

            {!editandoId && (
              <>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Evidencia (opcional al crear — se pide al marcar como entregado)</label>
                <input
                  value={form.evidenciaUrl}
                  onChange={(e) => setForm({ ...form, evidenciaUrl: e.target.value })}
                  placeholder="Déjalo vacío si aún no se ha publicado"
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 12, fontSize: 13, boxSizing: "border-box" }}
                />
              </>
            )}

            {!editandoId && role === "ceo_agencia" && (
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, marginBottom: 16, color: "#5F5E5A" }}>
                <input
                  type="checkbox"
                  checked={form.enRepresentacionCliente}
                  onChange={(e) => setForm({ ...form, enRepresentacionCliente: e.target.checked })}
                />
                Registrada en representación del cliente
              </label>
            )}

            <button
              onClick={submitSolicitud}
              disabled={saving}
              style={{ width: "100%", background: MAGENTA, color: "#fff", border: "none", padding: "10px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: saving ? "default" : "pointer", opacity: saving ? 0.7 : 1 }}
            >
              {saving ? "Guardando..." : editandoId ? "Guardar cambios" : "Guardar solicitud"}
            </button>
          </div>
        </div>
      )}

      {entregaModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 50 }}>
          <div style={{ background: "#fff", borderRadius: 12, padding: 24, width: "100%", maxWidth: 400 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Marcar como entregada</div>
              <button onClick={() => setEntregaModal(null)} style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Link de lo publicado</label>
            <input
              value={entregaModal.link}
              onChange={(e) => setEntregaModal({ ...entregaModal, link: e.target.value })}
              placeholder="instagram.com/p/..."
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 4, fontSize: 13, boxSizing: "border-box" }}
            />
            <div style={{ fontSize: 11, color: "#8A8A8A", marginBottom: 16 }}>
              Puedes dejarlo vacío y agregarlo después editando la solicitud, pero lo ideal es pegarlo aquí mismo apenas se publique.
            </div>

            <button
              onClick={confirmarEntrega}
              disabled={entregando}
              style={{ width: "100%", background: MAGENTA, color: "#fff", border: "none", padding: "10px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: entregando ? "default" : "pointer", opacity: entregando ? 0.7 : 1 }}
            >
              {entregando ? "Confirmando..." : "Confirmar entrega"}
            </button>
          </div>
        </div>
      )}

      {adsModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 50 }}>
          <div style={{ background: "#fff", borderRadius: 12, padding: 24, width: "100%", maxWidth: 400 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Registrar campaña de ADS</div>
              <button onClick={() => setAdsModalOpen(false)} style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>

            {adsError && <div style={{ color: "#A32D2D", fontSize: 12, marginBottom: 10 }}>{adsError}</div>}

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Nombre de la campaña</label>
            <input
              value={adsForm.nombre}
              onChange={(e) => setAdsForm({ ...adsForm, nombre: e.target.value })}
              placeholder="Ej. Promoción agosto - Detox"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 12, fontSize: 13, boxSizing: "border-box" }}
            />

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Monto invertido (USD)</label>
            <input
              type="number"
              min="0"
              value={adsForm.monto}
              onChange={(e) => setAdsForm({ ...adsForm, monto: e.target.value })}
              placeholder="45"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 12, fontSize: 13, boxSizing: "border-box" }}
            />

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Fecha de inicio</label>
            <input
              type="date"
              value={adsForm.fechaInicio}
              onChange={(e) => setAdsForm({ ...adsForm, fechaInicio: e.target.value })}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 16, fontSize: 13, boxSizing: "border-box" }}
            />

            <button
              onClick={guardarAds}
              disabled={adsSaving}
              style={{ width: "100%", background: MAGENTA, color: "#fff", border: "none", padding: "10px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: adsSaving ? "default" : "pointer", opacity: adsSaving ? 0.7 : 1 }}
            >
              {adsSaving ? "Guardando..." : "Guardar campaña"}
            </button>
          </div>
        </div>
      )}

      {dmModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 50 }}>
          <div style={{ background: "#fff", borderRadius: 12, padding: 24, width: "100%", maxWidth: 400 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Registrar leads del día</div>
              <button onClick={() => setDmModalOpen(false)} style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>

            {dmError && <div style={{ color: "#A32D2D", fontSize: 12, marginBottom: 10 }}>{dmError}</div>}

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Servicio medular</label>
            <select
              value={dmForm.servicioMedularId}
              onChange={(e) => setDmForm({ ...dmForm, servicioMedularId: e.target.value })}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 12, fontSize: 13 }}
            >
              <option value="">Selecciona un servicio...</option>
              {servicios.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </select>

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Leads atendidos</label>
            <input
              type="number"
              min="0"
              value={dmForm.atendidos}
              onChange={(e) => setDmForm({ ...dmForm, atendidos: e.target.value })}
              placeholder="3"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 12, fontSize: 13, boxSizing: "border-box" }}
            />

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>De esos, ¿cuántos pasaron a WhatsApp?</label>
            <input
              type="number"
              min="0"
              value={dmForm.pasadosWhatsapp}
              onChange={(e) => setDmForm({ ...dmForm, pasadosWhatsapp: e.target.value })}
              placeholder="2"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 16, fontSize: 13, boxSizing: "border-box" }}
            />

            <button
              onClick={guardarDmLead}
              disabled={dmSaving}
              style={{ width: "100%", background: MAGENTA, color: "#fff", border: "none", padding: "10px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: dmSaving ? "default" : "pointer", opacity: dmSaving ? 0.7 : 1 }}
            >
              {dmSaving ? "Guardando..." : "Guardar registro"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

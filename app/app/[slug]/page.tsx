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
  tipo: "estrategico" | "adicional";
  estado: string;
  creado_por_rol: "cliente" | "agencia";
  en_representacion_cliente: boolean;
  fecha_solicitud: string;
  fecha_entrega: string | null;
  costo_adicional: number | null;
  evidencias: { tipo: string; url: string }[];
};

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
  const [form, setForm] = useState({
    titulo: "",
    tipo: "estrategico",
    costoAdicional: "",
    enRepresentacionCliente: false,
    evidenciaUrl: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function cargarDatos() {
    setLoading(true);
    setErrorMsg("");
    try {
      const [resSolicitudes, resDashboard] = await Promise.all([
        fetch(`/api/solicitudes?client=${slug}`),
        fetch(`/api/dashboard/${slug}`),
      ]);

      if (resSolicitudes.status === 401 || resDashboard.status === 401) {
        router.push("/login");
        return;
      }

      const dataSolicitudes = await resSolicitudes.json();
      const dataDashboard = await resDashboard.json();

      if (dataSolicitudes.error) throw new Error(dataSolicitudes.error);
      if (dataDashboard.error) throw new Error(dataDashboard.error);

      setSolicitudes(dataSolicitudes.data || []);
      setRole(dataSolicitudes.role);
      setDashboard(dataDashboard);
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
      const res = await fetch("/api/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSlug: slug,
          titulo: form.titulo,
          tipo: form.tipo,
          costoAdicional: form.costoAdicional ? Number(form.costoAdicional) : null,
          enRepresentacionCliente: form.enRepresentacionCliente,
          evidencia: form.evidenciaUrl ? { tipo: "link", url: form.evidenciaUrl } : null,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setForm({ titulo: "", tipo: "estrategico", costoAdicional: "", enRepresentacionCliente: false, evidenciaUrl: "" });
      setFormErrors({});
      setModalOpen(false);
      cargarDatos();
    } catch (e: any) {
      setFormErrors({ general: e.message || "No se pudo guardar la solicitud." });
    } finally {
      setSaving(false);
    }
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
                onClick={() => setModalOpen(true)}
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
                      <button onClick={() => cambiarEstado(s.id, "en_proceso")} style={{ marginTop: 10, fontSize: 12, border: "1px solid #DDD", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                        Pasar a en proceso
                      </button>
                    )}
                    {role === "ceo_agencia" && s.estado === "en_proceso" && (
                      <button onClick={() => cambiarEstado(s.id, "entregado")} style={{ marginTop: 10, fontSize: 12, border: "1px solid #DDD", background: "#fff", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
                        Marcar como entregado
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
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Gestión de ADS</div>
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
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Gestión de DM</div>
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
                        <td style={{ padding: "8px 12px" }}>{d.servicios_medulares?.nombre || "Sin especificar"}</td>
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
              <div style={{ fontWeight: 700, fontSize: 15 }}>Nueva solicitud</div>
              <button onClick={() => setModalOpen(false)} style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 16 }}>✕</button>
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

            <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Evidencia (link)</label>
            <input
              value={form.evidenciaUrl}
              onChange={(e) => setForm({ ...form, evidenciaUrl: e.target.value })}
              placeholder="instagram.com/p/..."
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #DDD", marginTop: 4, marginBottom: 12, fontSize: 13, boxSizing: "border-box" }}
            />

            {role === "ceo_agencia" && (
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
              {saving ? "Guardando..." : "Guardar solicitud"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

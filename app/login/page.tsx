"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const MAGENTA = "#E5006D";

function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <path d="M20 15 L45 50 L20 85 L38 85 L63 50 L38 15 Z" fill={MAGENTA} />
      <rect x="62" y="15" width="14" height="70" fill={MAGENTA} />
    </svg>
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Ingresa tu correo y contraseña.");
      return;
    }

    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (authError) {
      setError("Correo o contraseña incorrectos.");
      return;
    }

    router.push("/app/green-hair");
    router.refresh();
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#FFFFFF",
        padding: 20,
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: "100%",
          maxWidth: 360,
          border: "1px solid #EDEDED",
          borderRadius: 16,
          padding: 32,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 28 }}>
          <Logo size={36} />
          <div style={{ fontWeight: 700, fontSize: 16, marginTop: 10, letterSpacing: 0.3 }}>
            REFRESKITO PROOF
          </div>
          <div style={{ fontSize: 13, color: "#8A8A8A", marginTop: 2 }}>Inicia sesión para continuar</div>
        </div>

        <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Correo</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tucorreo@ejemplo.com"
          style={{
            width: "100%",
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid #DDD",
            marginTop: 4,
            marginBottom: 14,
            fontSize: 14,
            boxSizing: "border-box",
          }}
        />

        <label style={{ fontSize: 12, fontWeight: 600, color: "#8A8A8A" }}>Contraseña</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          style={{
            width: "100%",
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid #DDD",
            marginTop: 4,
            marginBottom: 8,
            fontSize: 14,
            boxSizing: "border-box",
          }}
        />

        {error && (
          <div style={{ color: "#A32D2D", fontSize: 13, marginBottom: 10 }}>{error}</div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            background: MAGENTA,
            color: "#fff",
            border: "none",
            padding: "11px",
            borderRadius: 8,
            fontSize: 14,
            fontWeight: 700,
            cursor: loading ? "default" : "pointer",
            opacity: loading ? 0.7 : 1,
            marginTop: 8,
          }}
        >
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}

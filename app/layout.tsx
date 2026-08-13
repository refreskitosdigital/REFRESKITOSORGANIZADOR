export const metadata = {
  title: "REFRESKITO PROOF",
  description: "Bitácora de solicitudes y evidencia de entregables",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}

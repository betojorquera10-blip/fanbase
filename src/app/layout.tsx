import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { permitirIndexacion, URL_SITIO } from "@/lib/indexacion";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FanBase — Música en vivo",
  description: "Encuentra conciertos y bares con música en vivo por artista, género, comuna o fecha.",
  // En staging: <meta name="robots" content="noindex, nofollow"> (ver src/lib/indexacion.ts).
  robots: permitirIndexacion ? undefined : { index: false, follow: false },
  // Dirección oficial para Google, aunque se entre por otra (fanbase.cl, el dominio de prueba).
  metadataBase: new URL(URL_SITIO),
  alternates: permitirIndexacion ? { canonical: "/" } : undefined,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}

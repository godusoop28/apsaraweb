import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { DemoProvider } from "@/lib/store";
import { ConfirmProvider, ToastProvider } from "@/components/overlay";

// Fuentes incluidas en el proyecto (licencia OFL): el build no depende de descargar Google Fonts.
const inter = localFont({ src: "./fonts/inter-latin-wght-normal.woff2", weight: "100 900", variable: "--font-inter", display: "swap" });
const lora = localFont({
  src: [
    { path: "./fonts/lora-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/lora-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/lora-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-lora",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Apsara — Gestión Financiera",
  description: "Sistema de gestión financiera de APSARA y ASHIR.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-MX" className={`${inter.variable} ${lora.variable}`}>
      <body>
        <DemoProvider>
          <ToastProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </ToastProvider>
        </DemoProvider>
      </body>
    </html>
  );
}

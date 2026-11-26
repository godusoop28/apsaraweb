import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";
import { DemoProvider } from "@/lib/store";
import { ToastProvider } from "@/components/overlay";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const lora = Lora({ subsets: ["latin"], variable: "--font-lora", weight: ["500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: "Apsara — Gestión Financiera (demo)",
  description: "Prototipo visual navegable con datos ficticios para la modernización del sistema de Apsara.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-MX" className={`${inter.variable} ${lora.variable}`}>
      <body>
        <DemoProvider>
          <ToastProvider>{children}</ToastProvider>
        </DemoProvider>
      </body>
    </html>
  );
}

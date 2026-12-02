import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { AppProviders } from "@/lib/providers";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Raksaka: Peta Posko Evakuasi dan Prakiraan AQI",
  description:
    "Raksaka (Radar Atmosfer, Kawasan Siaga, dan Akses Keselamatan Anak Krakatau): pemetaan posko evakuasi Selat Sunda dan prakiraan AQI H+1 sampai H+3 berbasis LSTM.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id" className={dmSans.variable}>
      <body className="min-h-screen antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

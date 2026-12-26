import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CloudWise — Intelligent Cloud Service Model & Cost Advisor",
    template: "%s | CloudWise",
  },
  description:
    "Enterprise-grade cloud advisor helping startups select the optimal service model (IaaS, PaaS, CaaS, FaaS), deployment architecture, and pricing strategy.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#f4f7fb] text-slate-900 antialiased">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Toaster } from "sonner";
import { RouteTransitionCurtain } from "@/components/motion/RouteTransitionCurtain";
import { BRAND } from "@/config/brand";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND.name} — Signal-Grounded Founder Outreach`,
  description: BRAND.tagline,
  icons: {
    icon: BRAND.logoMark,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="bg-[#f8f4ec] text-[#1e2421]" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} bg-[#f8f4ec] text-[#1e2421] font-sans antialiased`}
        suppressHydrationWarning
      >
        {children}
        <RouteTransitionCurtain />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#fdfbf7",
              color: "#1e2421",
              border: "1px solid rgba(30, 36, 33, 0.14)",
              boxShadow: "0 14px 36px -12px rgba(30, 36, 33, 0.16)",
              borderRadius: "12px",
              fontSize: "13px",
            },
          }}
        />
      </body>
    </html>
  );
}

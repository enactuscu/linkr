import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: "LINKR — " + BRAND.tagline, template: "%s · LINKR" },
  description:
    "LINKR is a student-powered business marketplace. Businesses get customers and student talent. Students get income and real-world experience.",
};

export const viewport: Viewport = {
  themeColor: "#0A1128",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

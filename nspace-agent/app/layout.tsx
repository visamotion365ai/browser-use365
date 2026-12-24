import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "NSpace Browser Agent",
  description:
    "NSpace Browser Agent — give the agent a task and watch a real browser work through it, step by step.",
  applicationName: "NSpace Browser Agent",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "NSpace Agent",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAFAFA",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-canvas font-sans text-gray-900 antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}

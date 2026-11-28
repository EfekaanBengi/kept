import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { OnboardingRedirect } from "@/components/auth";
import { Header } from "@/components/header";
import { BottomNav } from "@/components/nav";
import { Providers } from "@/components/providers";
import { THEME_SCRIPT } from "@/components/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Kept",
  description: "Keep your promise, split the pot.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <Providers>
          {/* These read the URL, which Cache Components only allows inside Suspense. */}
          <Suspense fallback={<div className="h-14 border-b border-line bg-surface" />}>
            <Header />
          </Suspense>
          <Suspense>
            <OnboardingRedirect />
          </Suspense>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 md:pb-10">
            <Suspense fallback={<p className="text-muted">Loading…</p>}>{children}</Suspense>
          </main>
          <Suspense>
            <BottomNav />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}

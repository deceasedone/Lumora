import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import "@/styles/themes.css"

import { Providers } from "./providers"
import { siteUrl } from "@/lib/site"
import { ThemedToaster } from "@/components/themed-toaster"
import { Analytics } from "@vercel/analytics/react"

const DARK_THEMES = ["dark","dracula","nord","cyberpunk","neon","matrix","monokai","espresso","forest","noctis","vscode","brutalism","starship-hud","art-deco","twilight-indigo","blueprint","canyon-glow","pixel-arcade","aurora-dusk"]

// Stamps data-scheme before paint so color-scheme and dark: variants never flash.
const schemeScript = `(function(){try{var t=localStorage.getItem("theme")||"dark";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.scheme=${JSON.stringify(DARK_THEMES)}.indexOf(t)>-1?"dark":"light"}catch(e){}})()`

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

const description =
  "Lofi streams, focus timers, todos and a journal in one calm workspace. Pick from 40 themes, mix ambient sounds, and focus alongside friends."

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Lumora — Focus, Music & Journal",
    template: "%s · Lumora",
  },
  description,
  applicationName: "Lumora",
  keywords: ["lofi", "pomodoro", "focus timer", "journal", "todo", "ambient sounds", "study"],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "Lumora",
    title: "Lumora — Focus, Music & Journal",
    description,
    url: siteUrl,
    images: [{ url: "/dashboardpic.png", width: 1200, height: 630, alt: "The Lumora dashboard" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lumora — Focus, Music & Journal",
    description,
    images: ["/dashboardpic.png"],
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1211" },
  ],
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: schemeScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased transition-colors duration-500`}
      >
        <Providers>
          {children}
          <ThemedToaster />
        </Providers>
        <Analytics />
        
      </body>
    </html>
  )
}
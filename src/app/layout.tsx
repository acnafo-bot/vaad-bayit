import type { Metadata } from "next";
import { SHCHENIM_WATERMARK } from "@/lib/watermark";
import "./globals.css";

export const metadata: Metadata = {
  title: "ארבע ארצות 37 — ניהול ועד הבית",
  description:
    "אפליקציית ווב מודרנית בעברית מלאה (RTL) לניהול ועד הבית ארבע ארצות 37 תל אביב.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ארבע ארצות 37",
  },
  icons: {
    icon: "/building-logo.jpg",
    apple: "/building-logo.jpg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <meta name="shchenim-fp" content={SHCHENIM_WATERMARK.fingerprintId} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#f3eee2] text-[#182e38] antialiased">
        {children}
      </body>
    </html>
  );
}

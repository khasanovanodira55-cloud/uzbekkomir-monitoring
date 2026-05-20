import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Uzbekko'mir — AI Monitoring",
  description: "Industrial AI vehicle monitoring dashboard",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Director's Deck | CutClip AI Video Studio",
  description:
    "AI-powered multi-platform video editor: silence removal, 9:16 reframing, kinetic captions, and 4K platform-bifurcated exports.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta name="color-scheme" content="dark light" />
      </head>
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}

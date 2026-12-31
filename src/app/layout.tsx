import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Universal Research Agent",
  description:
    "Ask about any topic. The agent plans research, discovers live APIs via Produck, gathers real data, cross-checks sources, and writes an adapted report.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-[#FFF4D2] text-[#5B1A03] min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}

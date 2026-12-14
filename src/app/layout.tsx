import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AstroTrade — Compliance-Gated Astrology & Market Analytics (DEMO)',
  description:
    'Educational Vedic astrology, Muhurat calendar, and synthetic NSE/BSE market analytics prototype. Not a broker, not investment advice, and not live trading.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}

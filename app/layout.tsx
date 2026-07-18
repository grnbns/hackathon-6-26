import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VC Brain',
  description: 'Investor pipeline copilot',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="font-mono bg-bg text-gray-200 min-h-screen">{children}</body>
    </html>
  );
}

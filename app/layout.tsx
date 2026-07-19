import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VC BRAIN — investment terminal',
  description: 'One funnel from first signal to a $100K decision, in under 24 hours.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="font-mono bg-bg text-[#e6edf3] min-h-screen antialiased">{children}</body>
    </html>
  );
}

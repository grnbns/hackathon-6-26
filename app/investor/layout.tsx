import { TopBar } from '@/components/TopBar';

export default function InvestorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen overflow-hidden">
      <TopBar />
      <main className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 lg:px-10">{children}</main>
    </div>
  );
}

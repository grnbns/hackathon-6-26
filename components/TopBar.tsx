'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/investor', label: 'Startups' },
  { href: '/investor/sourcing', label: 'Builders' },
  { href: '/investor/thesis', label: 'Thesis' },
];

export function TopBar() {
  const path = usePathname();
  const isActive = (href: string) => (href === '/investor' ? path === '/investor' || path.startsWith('/investor/opportunity') : path.startsWith(href));
  return (
    <header className="sticky top-0 z-30 px-4 pt-4 sm:px-6">
      <div className="mx-auto flex h-[68px] max-w-[1400px] items-center gap-5 rounded-full border border-white/70 bg-white/78 px-5 shadow-[0_18px_50px_-32px_rgba(11,27,69,0.45)] backdrop-blur-xl sm:px-7">
        <Link href="/investor" className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-white shadow-[0_6px_18px_-8px_rgba(11,27,69,0.75)]">
            <span className="text-[16px]">✦</span>
          </span>
          <span className="text-[13px] font-bold tracking-[0.18em] text-ink">VC BRAIN</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-md px-3 py-1.5 text-[12px] transition-colors ${
                isActive(n.href) ? 'bg-[#ece9ff] text-accent' : 'text-muted hover:bg-[#f2f1f8] hover:text-ink'
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-muted sm:flex">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-pos" /> live
          </span>
          <Link
            href="/apply"
            className="rounded-full bg-ink px-4 py-2.5 text-[12px] font-semibold text-white transition-transform hover:-translate-y-0.5"
          >
            Founder apply <span className="ml-1 text-accent">→</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

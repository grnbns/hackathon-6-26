'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/investor', label: 'Pipeline' },
  { href: '/investor/sourcing', label: 'Sourcing' },
  { href: '/investor/thesis', label: 'Thesis' },
];

export function TopBar() {
  const path = usePathname();
  const isActive = (href: string) => (href === '/investor' ? path === '/investor' || path.startsWith('/investor/opportunity') : path.startsWith(href));
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-6">
        <Link href="/investor" className="flex items-center gap-2.5">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-accent/15 text-accent text-[13px]">◈</span>
          <span className="text-[13px] font-semibold tracking-[0.2em] text-[#e6edf3]">VC BRAIN</span>
        </Link>
        <nav className="flex items-center gap-1">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-md px-3 py-1.5 text-[12px] transition-colors ${
                isActive(n.href) ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-white/5 hover:text-[#e6edf3]'
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[11px] text-faint sm:flex">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-pos" /> live
          </span>
          <Link
            href="/apply"
            className="rounded-md border border-accent/30 bg-accent/10 px-3 py-1.5 text-[12px] text-accent transition-colors hover:bg-accent/20"
          >
            Founder apply →
          </Link>
        </div>
      </div>
    </header>
  );
}

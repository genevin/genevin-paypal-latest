import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { PHONE, SUPPORT_EMAIL } from '#/lib/site'
import { Icon } from '#/components/Icons'

const NAV = [
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/whats-included', label: "What's Included" },
  { to: '/pricing', label: 'Pricing' },

  { to: '/download-report', label: 'Download Report' },
  { to: '/contact', label: 'Contact Us' },
] as const

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  return (
    <header
      className="sticky top-0 z-40 border-b border-[#e5e9f0]"
      style={{ background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(10px)' }}
    >
      <div className="container-x flex h-[93px] items-center justify-between max-md:h-[72px]">
        <Link to="/" aria-label="GeneVin home" className="flex items-center">
          <img src="/optimized/genevin-logo.webp" alt="GeneVin" width={128} height={56} className="h-[56px] w-auto max-md:h-[36px]" />
        </Link>
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="text-[15px] font-medium text-[var(--ink)] hover:text-[var(--navy)]"
              activeProps={{ style: { color: 'var(--navy)' } }}
            >
              {n.label}
            </Link>
          ))}
          <Link
            to="/order-now"
            className="rounded-lg border border-[var(--accent)] px-4 py-2 text-[15px] font-semibold text-[var(--accent)] hover:bg-[var(--tint)]"
          >
            Order Now
          </Link>
        </nav>
        <button
          className="md:hidden rounded-md border border-[var(--line)] p-2 text-[var(--ink)]"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? 'x' : 'menu'} size={22} />
        </button>
      </div>
      {open && (
        <nav className="container-x flex flex-col gap-1 pb-4 md:hidden" aria-label="Mobile">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="py-2 font-medium text-[var(--ink)]">
              {n.label}
            </Link>
          ))}
          <Link
            to="/order-now"
            onClick={() => setOpen(false)}
            className="mt-2 rounded-lg border border-[var(--accent)] px-4 py-2 text-center font-semibold text-[var(--accent)]"
          >
            Order Now
          </Link>
        </nav>
      )}
    </header>
  )
}

export function SiteFooter() {
  const link = 'text-[15px] text-white/80 hover:text-white'
  return (
    <footer style={{ background: 'var(--navy-dark)' }} className="text-white">
      <div className="genevin-footer-grid container-x grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <h3 className="mb-5 text-[16px] font-bold !text-white">Company Info</h3>
          <Link to="/about" className="text-[15px] text-white/80 hover:text-white">About GeneVin</Link>
          <a
            href="tel:+17537271020"
            className="mt-3 flex items-center gap-2 text-[15px] text-white/80 hover:text-white"
          >
            <Icon name="phone" size={16} /> {PHONE}
          </a>
          <a
            href="https://www.google.com/maps/search/?api=1&query=2544%20Weston%20Rd%2C%20North%20York%2C%20ON%20M9N%202A6%2C%20Canada"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex items-start gap-2 text-[15px] leading-6 text-white/80 hover:text-white"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-1 shrink-0"
              aria-hidden="true"
            >
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span>
              2544 Weston Rd<br />
              North York, ON M9N 2A6<br />
              Canada
            </span>
          </a>
          <p className="mt-2 flex items-center gap-2 text-[15px] text-white/80">
            <Icon name="mail" size={16} /> {SUPPORT_EMAIL}
          </p>
        </div>
        <div>
          <h3 className="mb-5 text-[16px] font-bold !text-white">Navigation</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            <li><Link to="/" className={link}>Home</Link></li>
            <li><Link to="/order-now" className={link}>Vehicle History Report</Link></li>
            <li><Link to="/how-it-works" className={link}>How It Works</Link></li>
            <li><Link to="/whats-included" className={link}>What's Included</Link></li>

            <li><Link to="/pricing" className={link}>Pricing</Link></li>
            <li><Link to="/contact" className={link}>Contact Us</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-5 text-[16px] font-bold !text-white">Other</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            <li><Link to="/faq" className={link}>FAQ</Link></li>
            <li><Link to="/vehicle-coverage" className={link}>Vehicle Coverage &amp; VIN Guide</Link></li>
            <li><Link to="/refund-policy" className={link}>Refund Policy</Link></li>
            <li><Link to="/terms" className={link}>Terms of Service</Link></li>
            <li><Link to="/privacy-policy" className={link}>Privacy Policy</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-5 text-[16px] font-bold !text-white">Need Help?</h3>
          <p className="text-[15px] leading-6 text-white/80">
            Questions about a report or your order? Our support team is ready to help.
          </p>
          <Link
            to="/contact"
            className="mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-3 text-[15px] font-semibold text-white"
            style={{ background: 'var(--navy)' }}
          >
            <Icon name="mail" size={16} /> Contact Us
          </Link>
        </div>
      </div>
      <div className="border-t border-white/25 py-5 text-center text-[15px] text-white/80">
        © 2026 GeneVin. All rights reserved.
      </div>
    </footer>
  )
}

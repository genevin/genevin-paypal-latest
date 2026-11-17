import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '#/components/Icons'
import { checkVinAvailability } from '#/lib/site'
import type { VehicleCheck } from '#/lib/provider.server'

export const FEATURES = [
  { icon: 'filesearch', title: 'Title History', text: 'Current and historical title records.' },
  { icon: 'shield', title: 'Salvage & Junk', text: 'Salvage, junk, and rebuilt checks.' },
  { icon: 'gauge', title: 'Odometer Check', text: 'Reading and rollback indicators.' },
  { icon: 'bank', title: 'Lien & Loan Info', text: 'Potential liens and loans.' },
  { icon: 'alert', title: 'Accident History', text: 'Reported accident information.' },
  { icon: 'siren', title: 'Theft Records', text: 'Reported theft and recovery records.' },
  { icon: 'receipt', title: 'Safety Recalls', text: 'Open manufacturer safety recalls.' },
  { icon: 'drops', title: 'Flood Damage', text: 'Flood-related title and event checks.' },
  { icon: 'dollar', title: 'Market Value', text: 'Vehicle-value context when available.' },
  { icon: 'wrench', title: 'Service Records', text: 'Available maintenance record history.' },
  { icon: 'alert', title: 'Lemon Status', text: 'Lemon-law title designation checks.' },
  { icon: 'dollar', title: 'Ownership Cost', text: 'Ownership and maintenance context.' },
]

export function FeatureGrid({ items }: { items: typeof FEATURES }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((f) => (
        <div key={f.title} className="card flex min-h-[240px] max-sm:min-h-[150px] pb-6 flex-col items-center px-6 pt-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-lg text-[var(--navy)]" style={{ background: 'var(--tint-2)' }}>
            <Icon name={f.icon} size={22} />
          </span>
          <h3 className="mt-5 text-[18px] font-bold">{f.title}</h3>
          <p className="mt-2 text-[15px] leading-6 text-[var(--muted)]">{f.text}</p>
        </div>
      ))}
    </div>
  )
}

export function SectionHead({ title, text, dark }: { title: string; text: string; dark?: boolean }) {
  return (
    <div className="text-center">
      <h2 className="text-[32px] font-bold max-sm:text-[26px]" style={dark ? { color: '#fff' } : undefined}>
        {title}
      </h2>
      <p className="mx-auto mt-4 max-w-3xl text-[17px]" style={{ color: dark ? 'rgba(255,255,255,.75)' : 'var(--body)' }}>
        {text}
      </p>
    </div>
  )
}

export function TrustRow({ tone = 'body' }: { tone?: 'body' | 'navy' }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-8 gap-y-3 ${tone === 'navy' ? 'text-[17px] font-bold text-[var(--navy)]' : 'text-[15px] text-[var(--body)]'}`}>
      <span className={`flex items-center gap-2 ${tone === 'navy' ? 'rounded-xl border border-white/70 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-sm' : ''}`}><Icon name="lock" size={tone === 'navy' ? 19 : 16} className="text-[var(--navy)]" /> Encrypted HTTPS Connection</span>
      <span className={`flex items-center gap-2 ${tone === 'navy' ? 'rounded-xl border border-white/70 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-sm' : ''}`}><Icon name="check" size={tone === 'navy' ? 19 : 16} className="text-[var(--navy)]" /> Guaranteed Secure Checkout</span>
    </div>
  )
}

export function VinForm({ buttonLabel, owner, center }: { buttonLabel: string; owner?: boolean; center?: boolean }) {
  const [vin, setVin] = useState('')
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [vehicle, setVehicle] = useState<VehicleCheck | null>(null)
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)
  useEffect(() => { setPortalTarget(document.body) }, [])
  const navigate = useNavigate()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const v = vin.trim().toUpperCase()

    if (!/^[A-HJ-NPR-Z0-9]{11,17}$/.test(v)) {
      setError('Please enter a valid Vehicle Identification Number (VIN).')
      return
    }

    if (owner && !checked) {
      setError('Please confirm you are the owner of the vehicle.')
      return
    }

    setError('')
    setBusy(true)

    try {
      const result = await checkVinAvailability(v)
      setVehicle(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check this VIN. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <form onSubmit={submit} noValidate>
        <div className={`flex gap-4 max-sm:flex-col ${center ? 'mx-auto max-w-[672px]' : 'max-w-[536px]'}`}>
          <input className="input !h-[60px] shrink-0 flex-1 !border-[#dfe5ee] shadow-sm max-sm:flex-none" placeholder="Enter your VIN number" aria-label="Vehicle Identification Number (VIN)" value={vin} maxLength={17} onChange={(e) => setVin(e.target.value.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, ''))} disabled={busy} />
          <button type="submit" disabled={busy} className="h-[60px] rounded-lg px-6 text-[16px] font-semibold text-white disabled:opacity-70" style={{ background: 'var(--navy)' }}>
            {busy ? 'Checking VIN…' : buttonLabel}
          </button>
        </div>

        {owner && <label className="mt-4 flex items-center gap-3 text-[15px] font-medium text-[var(--ink)]"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="h-4 w-4" />Yes, I am the owner of the vehicle</label>}

        {error && <p role="alert" className="mt-3 text-[14px] text-red-600">{error}</p>}
      </form>

      {vehicle && portalTarget && createPortal((
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="vin-result-title" onMouseDown={(e) => { if (e.target === e.currentTarget) setVehicle(null) }}>
          <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <h2 id="vin-result-title" className="flex-1 text-center text-2xl font-bold text-[var(--navy)]">We found a record for your vehicle</h2>
              <button type="button" onClick={() => setVehicle(null)} className="-mt-1 grid size-11 place-items-center rounded-lg text-[var(--muted)] hover:bg-slate-100" aria-label="Close vehicle result">
                <Icon name="x" size={22} />
              </button>
            </div>

            <div className="mt-6 rounded-lg border border-[#d8e3f2] bg-[#f5f8fc] p-4">
              <h3 className="text-xl font-bold text-[var(--navy)]">{vehicle.vehicle}</h3>
              <p className="mt-3 text-sm text-[var(--muted)]">VIN: <strong className="text-[#0877ee]">{vehicle.vin}</strong></p>
            </div>

            <div className="mt-3 flex gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-green-950">
              <Icon name="check" size={22} className="shrink-0 text-green-600" />
              <div>
                <strong className="block">Report available</strong>
                <p>View available vehicle history information including accidents, title information, service records, and more.</p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg border bg-white p-3">
                <p className="text-xs text-slate-500">AutoCheck Records</p>
                <p className="text-2xl font-bold text-[var(--navy)]">{vehicle.autocheck}</p>
              </div>
              <div className="rounded-lg border bg-white p-3">
                <p className="text-xs text-slate-500">Carfax Records</p>
                <p className="text-2xl font-bold text-[var(--navy)]">{vehicle.carfax}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
              <button type="button" onClick={() => setVehicle(null)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#6b7280] px-6 font-semibold text-white hover:bg-[#4b5563]">
                <Icon name="search" size={18} />Search again
              </button>
              <button type="button" onClick={() => navigate({ to: '/payment', search: { vin: vehicle.vin, payment: '', vehicle: vehicle.vehicle } })} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0877ee] px-6 font-semibold text-white hover:bg-blue-700">
                <Icon name="file" size={18} />Get full report
              </button>
            </div>
          </div>
        </div>
      ), portalTarget)}
    </>
  )
}

const CUSTOMER_TESTIMONIALS = [
  {
    id: 'review-toronto',
    name: 'Liam Thompson',
    location: 'Toronto, ON',
    initials: 'LT',
    quote: 'I was considering a used SUV and wanted to understand its history before making a decision. The report made it easier to review the available accident, title, and mileage information.',
  },
  {
    id: 'review-vancouver',
    name: 'Olivia Chen',
    location: 'Vancouver, BC',
    initials: 'OC',
    quote: 'I wanted to look beyond what was mentioned in the vehicle listing. Having the available history information organized in one report made my research much easier.',
  },
  {
    id: 'review-montreal',
    name: 'Noah Tremblay',
    location: 'Montreal, QC',
    initials: 'NT',
    quote: 'The report gave me useful information to review before contacting the seller. I especially liked being able to look at the available title and accident history details.',
  },
  {
    id: 'review-calgary',
    name: 'Emma Campbell',
    location: 'Calgary, AB',
    initials: 'EC',
    quote: 'Before arranging an inspection, I wanted to review the vehicle background first. The report helped me prepare better questions and understand what information was available.',
  },
  {
    id: 'review-ottawa',
    name: 'Ethan Singh',
    location: 'Ottawa, ON',
    initials: 'ES',
    quote: 'I was comparing a couple of used vehicles and wanted another source of information. The report brought several important history details together in an easy-to-read format.',
  },
  {
    id: 'review-halifax',
    name: 'Sophie MacDonald',
    location: 'Halifax, NS',
    initials: 'SM',
    quote: 'Checking the available vehicle history was an important step for me before moving forward. The report was straightforward and helped me know what to look into next.',
  },
]

export function CtaBand() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [cardsPerView, setCardsPerView] = useState(3)
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    const updateCardsPerView = () => {
      if (window.innerWidth <= 640) {
        setCardsPerView(1)
      } else if (window.innerWidth <= 1024) {
        setCardsPerView(2)
      } else {
        setCardsPerView(3)
      }
    }

    updateCardsPerView()
    window.addEventListener('resize', updateCardsPerView)

    return () => {
      window.removeEventListener('resize', updateCardsPerView)
    }
  }, [])

  useEffect(() => {
    if (isPaused) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (
        (current + 1) % CUSTOMER_TESTIMONIALS.length
      ))
    }, 7000)

    return () => window.clearInterval(timer)
  }, [isPaused])

  const showPrevious = () => {
    setActiveIndex((current) => (
      (current - 1 + CUSTOMER_TESTIMONIALS.length) %
      CUSTOMER_TESTIMONIALS.length
    ))
  }

  const showNext = () => {
    setActiveIndex((current) => (
      (current + 1) % CUSTOMER_TESTIMONIALS.length
    ))
  }

  const visibleTestimonials = Array.from(
    { length: cardsPerView },
    (_, offset) => (
      CUSTOMER_TESTIMONIALS[
        (activeIndex + offset) % CUSTOMER_TESTIMONIALS.length
      ]
    )
  )

  return (
    <section
      className="genevin-testimonials-cta"
      aria-label="Customer feedback and vehicle history call to action"
    >
      <div className="container-x genevin-testimonials-cta__inner">
        <header className="genevin-testimonials__heading">
          <h2>
            What our customers think about{' '}
            <span>GeneVin</span>?
          </h2>

          <p>
            Explore how GeneVin helps buyers review available vehicle history information.
          </p>

          <span className="genevin-testimonials__heading-line" />
        </header>

        <div
          className="genevin-testimonials__carousel"
          role="region"
          aria-roledescription="carousel"
          aria-label="Customer review examples"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={() => setIsPaused(false)}
        >
          <button
            type="button"
            className="genevin-testimonials__arrow genevin-testimonials__arrow--left"
            onClick={showPrevious}
            aria-label="Previous review"
          >
            &#8249;
          </button>

          <div
            className="genevin-testimonials__grid"
            style={{
              gridTemplateColumns: `repeat(${cardsPerView}, minmax(0, 1fr))`,
            }}
            aria-live="off"
          >
            {visibleTestimonials.map((item) => (
              <article
                className="genevin-testimonial-card"
                key={item.id}
              >
                <div className="genevin-testimonial-card__rating">
                  <span aria-hidden="true">★★★★★</span>
                </div>

                <span
                  className="genevin-testimonial-card__quote-mark"
                  aria-hidden="true"
                >
                  &#8221;
                </span>

                <blockquote>
                  {item.quote}
                </blockquote>

                <div className="genevin-testimonial-card__footer">
                  <span className="genevin-testimonial-card__avatar">
                    {item.initials}
                  </span>

                  <div>
                    <strong>{item.name}</strong>
                    <small>{item.location}</small>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <button
            type="button"
            className="genevin-testimonials__arrow genevin-testimonials__arrow--right"
            onClick={showNext}
            aria-label="Next review"
          >
            &#8250;
          </button>
        </div>

        <nav
          className="genevin-testimonials__pagination"
          aria-label="Choose review"
        >
          {CUSTOMER_TESTIMONIALS.map((item, index) => (
            <button
              type="button"
              key={item.id}
              className={`genevin-testimonials__dot ${activeIndex === index ? 'is-active' : ''}`}
              aria-label={`Show review ${index + 1}`}
              aria-current={activeIndex === index ? 'true' : undefined}
              onClick={() => setActiveIndex(index)}
            />
          ))}
        </nav>

        <div className="genevin-testimonials__cta">
          <h2>Ready to Check Your Vehicle's History?</h2>

          <p>
            Get access to detailed vehicle history information for your vehicle.
          </p>

          <Link
            to="/order-now"
            className="genevin-testimonials__cta-button"
          >
            Check VIN Now
            <span aria-hidden="true">&#8594;</span>
          </Link>
        </div>
      </div>
    </section>
  )
}

const INCLUDES = [
  'Vehicle specifications',
  'Title information',
  'Accident history',
  'Service records',
  'Odometer readings',
  'Recall information',
  'Vehicle value',
  'Clear report summary',
]

const INCLUDE_ICONS = [
  'car',
  'filesearch',
  'alert',
  'wrench',
  'gauge',
  'siren',
  'dollar',
  'receipt',
]

export function PricingCard() {
  return (
    <div className="home-pricing-card">
      <div className="home-pricing-card__top">
        <div className="home-pricing-card__content">
          <span className="home-pricing-card__eyebrow">
            Vehicle report
          </span>

          <h3>Vehicle history report</h3>

          <p className="home-pricing-card__price">
            <span>$42.99</span>
            <small>/report</small>
          </p>

          <p className="home-pricing-card__description">
            Detailed vehicle history information with a clear report summary.
          </p>

          <div className="home-pricing-card__actions">
            <Link
              to="/order-now"
              className="home-pricing-card__button home-pricing-card__button--primary"
            >
              Get vehicle report
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        <div className="home-pricing-card__visual">
          <img
            src="/optimized/vehicle-coverage/convertibles.webp"
            alt="Modern sedan on a mountain road"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>

      <div className="home-pricing-card__features">
        <h4>What the report may include</h4>

        <ul>
          {INCLUDES.map((item, index) => (
            <li key={item}>
              <span className="home-pricing-card__feature-icon">
                <Icon name={INCLUDE_ICONS[index] ?? 'check'} size={19} />
              </span>

              <span className="home-pricing-card__feature-check">
                <Icon name="check" size={16} />
              </span>

              <span className="home-pricing-card__feature-label">
                {item}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
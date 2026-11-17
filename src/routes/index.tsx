import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { CtaBand, FEATURES, PricingCard, TrustRow, VinForm } from '#/components/Shared'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      {
        title: 'Vehicle History Report & VIN Check | GeneVin',
      },
      {
        name: 'description',
        content:
          'Get a GeneVin vehicle history report with available title, accident, odometer, theft, recall, and service records for your VIN.',
      },
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: 'Vehicle History Report & VIN Check | GeneVin' },
      {
        property: 'og:description',
        content:
          'Review available vehicle history records before buying or selling a vehicle with a GeneVin report.',
      },
      { property: 'og:url', content: 'https://genevin.com/' },
      { property: 'og:image', content: 'https://genevin.com/hero.png' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/' }],
  }),
  component: Home,
})

const VEHICLE_COVERAGE = [
  {
    label: 'SUVs',
    image: '/optimized/vehicle-coverage/suvs.webp',
  },
  {
    label: 'Sedans',
    image: '/optimized/vehicle-coverage/sedans.webp',
  },
  {
    label: 'Trucks',
    image: '/optimized/vehicle-coverage/trucks.webp',
  },
  {
    label: 'Coupes',
    image: '/optimized/vehicle-coverage/coupes.webp',
  },
  {
    label: 'RVs',
    image: '/optimized/vehicle-coverage/rvs.webp',
  },
  {
    label: 'Motorcycles',
    image: '/optimized/vehicle-coverage/motorcycles.webp',
  },
  {
    label: 'ATVs',
    image: '/optimized/vehicle-coverage/atvs.webp',
  },
  {
    label: 'Convertibles',
    image: '/optimized/vehicle-coverage/convertibles.webp',
  },
]
const FEATURE_IMAGES = [
  '/optimized/feature-cards/title-history.webp',
  '/optimized/feature-cards/salvage-junk.webp',
  '/optimized/feature-cards/odometer-check.webp',
  '/feature-cards/lien-loan.jpg',
  '/optimized/feature-cards/accident-history.webp',
  '/optimized/feature-cards/theft-records.webp',
  '/optimized/feature-cards/safety-recalls.webp',
  '/optimized/feature-cards/flood-damage.webp',
  '/optimized/feature-cards/market-value.webp',
  '/optimized/feature-cards/service-records.webp',
  '/feature-cards/lemon-status.jpg',
  '/feature-cards/ownership-cost.jpg',
]
const HERO_SLIDES = [
  {
    image: '/optimized/feature-cards/accident-history.webp',
    alt: 'Vehicle showing visible accident damage',
    category: 'ACCIDENT HISTORY',
    title: 'Hidden Accident Damage',
    description: 'A vehicle may look perfect on the outside, but its accident history could tell another story.',
    solution: 'Review available accident history records.',
  },
  {
    image: '/optimized/feature-cards/odometer-check.webp',
    alt: 'Modern vehicle odometer and dashboard',
    category: 'ODOMETER CHECK',
    title: 'Is the Mileage Accurate?',
    description: 'Low mileage claims deserve a closer look before you make a purchase.',
    solution: 'Review available mileage and odometer records.',
  },
  {
    image: '/optimized/feature-cards/salvage-junk.webp',
    alt: 'Vehicle with significant collision damage',
    category: 'TITLE & SALVAGE',
    title: 'A Hidden Title History',
    description: 'Previous salvage or rebuilt records can affect a vehicle’s history and value.',
    solution: 'Check available title, salvage, and rebuilt records.',
  },
  {
    image: '/feature-cards/lien-loan.jpg',
    alt: 'Vehicle ownership and financing documents',
    category: 'LIEN & LOAN',
    title: 'Unexpected Financial Risks',
    description: 'Outstanding financial interests may be associated with a vehicle.',
    solution: 'Review available lien and loan information.',
  },
  {
    image: '/optimized/feature-cards/theft-records.webp',
    alt: 'Vehicle in a parking facility',
    category: 'THEFT RECORDS',
    title: 'Check Its Theft History',
    description: 'A vehicle’s past may include theft or recovery events worth reviewing.',
    solution: 'Check available theft and recovery records.',
  },
]

function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  const slide = HERO_SLIDES[activeIndex]

  useEffect(() => {
    if (isPaused) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % HERO_SLIDES.length)
    }, 6000)

    return () => window.clearInterval(timer)
  }, [isPaused])

  const showSlide = (index: number) => {
    setActiveIndex((index + HERO_SLIDES.length) % HERO_SLIDES.length)
  }

  return (
    <div
      className="home-hero-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Vehicle history risks and GeneVin solutions"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      <img
        key={slide.image}
        src={slide.image}
        alt={slide.alt}
        className="home-hero-carousel__image"
        loading="eager"
        decoding="async"
      />

      <div className="home-hero-carousel__shade" />

      <div className="home-hero-carousel__content" aria-live="polite">
        <span className="home-hero-carousel__category">
          {slide.category}
        </span>
        <div className="home-hero-carousel__body">

        <h2>{slide.title}</h2>

        <p>{slide.description}</p>

        <div className="home-hero-carousel__solution">
          <span className="home-hero-carousel__solution-mark" aria-hidden="true">
            ✓
          </span>
          <span>
            <strong>GeneVin:</strong> {slide.solution}
          </span>
        </div>
        </div>
      </div>

      <button
        type="button"
        className="home-hero-carousel__arrow home-hero-carousel__arrow--previous"
        aria-label="Previous slide"
        onClick={() => showSlide(activeIndex - 1)}
      >
        ‹
      </button>

      <button
        type="button"
        className="home-hero-carousel__arrow home-hero-carousel__arrow--next"
        aria-label="Next slide"
        onClick={() => showSlide(activeIndex + 1)}
      >
        ›
      </button>

      <div className="home-hero-carousel__pagination">
        <div className="home-hero-carousel__dots">
          {HERO_SLIDES.map((item, index) => (
            <button
              type="button"
              key={item.category}
              className={`home-hero-carousel__dot ${activeIndex === index ? 'is-active' : ''}`}
              aria-label={`Go to slide ${index + 1}: ${item.title}`}
              aria-pressed={activeIndex === index}
              onClick={() => showSlide(index)}
            />
          ))}
        </div>

        <span className="home-hero-carousel__count">
          {activeIndex + 1} / {HERO_SLIDES.length}
        </span>
      </div>
    </div>
  )
}
function Home() {
  return (
    <>
            <section className="home-hero home-page-hero relative">
        <div className="container-x home-hero__container flex min-h-[520px] items-start pt-8 pb-8 max-md:min-h-0 max-md:pt-8 max-md:pb-8">
          <div className="home-hero__content w-full max-w-[520px]">

            <div className="mb-4 flex w-full max-w-[540px] justify-center">
              <img
                src="/trust-rating-23000.svg"
                alt="Trusted by 23,000+ car buyers. Excellent rating."
                className="h-auto w-full max-w-[480px]"
                width="500"
                height="48"
              />
            </div>

            <h1 className="text-center text-[52px] font-bold leading-[1.1] max-lg:text-[44px] max-md:text-[32px]">
              <span style={{ color: '#39A9E8' }}>Check</span>{' '}
              <span style={{ color: 'var(--navy)' }}>vehicle history</span>{' '}
              <span style={{ color: '#F4C542' }}>before you buy</span><span style={{ color: 'var(--navy)' }}>.</span>
            </h1>

            <p className="home-hero__description mt-5 w-full rounded-2xl border border-white/80 bg-white/85 px-5 py-3 text-center text-[14px] font-bold leading-6 text-[var(--navy)] shadow-sm backdrop-blur-md max-sm:px-4 max-sm:text-[13px]">
              Review available vehicle history information for a VIN in minutes.
            </p>

            <div className="home-hero__form mt-4 w-full rounded-2xl border border-white/80 bg-white/85 p-5 shadow-md backdrop-blur-md max-sm:p-4">
              <VinForm buttonLabel="Buy Now" owner />
            </div>

            <p className="home-hero__recaptcha mt-4 w-full rounded-xl border border-white/80 bg-white/85 px-4 py-3 text-center text-[11px] leading-relaxed text-[var(--navy)] shadow-sm backdrop-blur-md">
              This site is protected by reCAPTCHA and the Google <span className="text-blue-600 underline">Privacy Policy</span> and{' '}
              <span className="text-blue-600 underline">Terms of Service</span> apply.
            </p>

            <div className="home-hero__trust mt-4 w-full">
              <TrustRow tone="navy" />
            </div>

          </div>
          <HeroCarousel /></div>
      </section>

      <section className="home-partner-logos" aria-label="Vehicle history data partners">
        <div className="container-x">
          <img
            src="/optimized/partner-logos.webp"
            alt="GeneVin vehicle history data partners"
            className="home-partner-logos__image"
            loading="eager"
            decoding="async"
          />
        </div>
      </section>

      <section className="home-feature-section">
        <div className="container-x">
          <header className="home-feature-heading">
            <p className="home-feature-eyebrow text-[52px] font-bold leading-[1.1] max-lg:text-[44px] max-md:text-[32px]">
              <span style={{ color: '#39A9E8' }}>Discover</span>{' '}
              <span style={{ color: 'var(--navy)' }}>the Details Sellers May</span>{' '}
              <span style={{ color: '#F4C542' }}>Hide.</span>
            </p>

            <h2 className="home-feature-title">
              Detailed Vehicle History Information
            </h2>

            <p className="home-feature-description">
              Access available vehicle history information through our third-party data providers. Coverage varies by VIN and source.
            </p>
          </header>

          <div className="home-feature-grid mt-10">
            {FEATURES.map((feature, index) => (
              <article key={feature.title} className="home-feature-card">
                <img
                  src={FEATURE_IMAGES[index]}
                  alt={feature.title}
                  className="home-feature-card__image"
                  loading="lazy"
                  decoding="async"
                />
                <div className="home-feature-card__body">
                  <h3 className="home-feature-card__title">
                    {feature.title}
                  </h3>
                  <p className="home-feature-card__description">
                    {feature.text}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
            <section className="vehicle-coverage-section">
        <div className="container-x vehicle-coverage-inner">
          <header className="vehicle-coverage-heading">
            <p className="vehicle-coverage-eyebrow">
              <span>Every Vehicle</span>{' '}
              <span>Has a</span>{' '}
              <span>Story.</span>
            </p>

            <h2 className="vehicle-coverage-title">
              Vehicle History Coverage
            </h2>

            <p className="vehicle-coverage-description">
              Explore vehicle categories and review available history information.
            </p>
          </header>

          <div className="vehicle-coverage-grid">
            {VEHICLE_COVERAGE.map((item) => (
              <article
                className="vehicle-coverage-card"
                key={item.label}
              >
<img
                  src={item.image}
                  alt={`${item.label} vehicle`}
                  className="vehicle-coverage-card__image"
                  loading="lazy"
                  decoding="async"
                />
                <div className="vehicle-coverage-card__overlay" />
                <h3 className="vehicle-coverage-card__label">
                  {item.label}
                </h3>
              </article>
            ))}
          </div>
        </div>
      </section>
<section className="home-pricing-section">
        <div className="container-x">
          <header className="home-pricing-heading">
            <h2 className="home-pricing-title">
              <span className="home-pricing-title__blue">Why pay more</span>{' '}
              <span className="home-pricing-title__navy">for the same</span>{' '}
              <span className="home-pricing-title__gold">vehicle history report?</span>
            </h2>
            <p className="home-pricing-kicker">Report pricing</p>

            <p className="home-pricing-subtitle">
              Clear pricing, electronic delivery, and customer support are provided with every order.
            </p>
          </header>

          <div className="home-pricing-card-wrap">
            <PricingCard />
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  )
}



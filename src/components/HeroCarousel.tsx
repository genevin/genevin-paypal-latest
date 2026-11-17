import { useEffect, useState } from 'react'

const HERO_SLIDES = [
  {
    image: '/optimized/feature-cards/accident-history.webp',
    alt: 'Vehicle showing visible accident damage',
    category: 'ACCIDENT HISTORY',
    title: "Review the Vehicle's Damage History",
    description: "Look beyond the seller's description with reported collision and damage details when available.",
    solution: 'Use available records to prepare for an independent vehicle inspection.',
  },
  {
    image: '/optimized/feature-cards/odometer-check.webp',
    alt: 'Modern vehicle odometer and dashboard',
    category: 'ODOMETER CHECK',
    title: 'Understand Recorded Mileage',
    description: 'Compare recorded odometer entries with the mileage shown in the vehicle listing.',
    solution: 'Check available mileage entries for details worth reviewing.',
  },
  {
    image: '/optimized/feature-cards/salvage-junk.webp',
    alt: 'Vehicle with significant collision damage',
    category: 'TITLE & SALVAGE',
    title: 'Check for Branded Titles',
    description: "Salvage, rebuilt, or other title brands can affect a vehicle's history and value.",
    solution: 'Look for title history records returned for this VIN.',
  },
  {
    image: '/feature-cards/lien-loan.jpg',
    alt: 'Vehicle ownership and financing documents',
    category: 'LIEN & LOAN',
    title: 'Look for Lien Information',
    description: 'A vehicle may have financing or lien records that deserve attention before a sale.',
    solution: 'Review available lien and loan details before completing a purchase.',
  },
  {
    image: '/optimized/feature-cards/theft-records.webp',
    alt: 'Vehicle in a parking facility',
    category: 'THEFT RECORDS',
    title: 'Review Theft and Recovery Records',
    description: 'Check whether available records show a theft report or a later recovery event.',
    solution: 'Include available theft and recovery information in your vehicle review.',
  },
]

export function HeroCarousel() {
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
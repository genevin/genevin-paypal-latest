import { useEffect, useState } from 'react'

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
import { createFileRoute } from '@tanstack/react-router'
import { TrustRow, VinForm } from '#/components/Shared'
import { HeroCarousel } from '#/components/HeroCarousel'

export const Route = createFileRoute('/order-now')({
  head: () => ({
    meta: [
      { title: 'Order a Vehicle History Report | GeneVin' },
      { name: 'description', content: 'Start your GeneVin vehicle history report by entering a VIN and checking the available report options for your vehicle.' },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/order-now' }],
  }),
  component: OrderNow,
})

function OrderNow() {
  return (
    <>
      <section className="home-hero order-now-hero relative">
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
              <span style={{ color: '#39A9E8' }}>Get your</span>{' '}
              <span style={{ color: 'var(--navy)' }}>vehicle history</span>{' '}
              <span style={{ color: '#F4C542' }}>report.</span>
            </h1>

            <p className="home-hero__description mt-5 w-full rounded-2xl border border-white/80 bg-white/85 px-5 py-3 text-center text-[14px] font-bold leading-6 text-[var(--navy)] shadow-sm backdrop-blur-md max-sm:px-4 max-sm:text-[13px]">
              Enter your VIN below to get started with your vehicle history report.
            </p>

            <div className="home-hero__form mt-4 w-full rounded-2xl border border-white/80 bg-white/85 p-5 shadow-md backdrop-blur-md max-sm:p-4">
              <VinForm buttonLabel="GET FULL REPORT" center />
            </div>

            <p className="home-hero__recaptcha mt-4 w-full rounded-xl border border-white/80 bg-white/85 px-4 py-3 text-center text-[11px] leading-relaxed text-[var(--navy)] shadow-sm backdrop-blur-md">
              This site is protected by reCAPTCHA and the Google <span className="text-blue-600 underline">Privacy Policy</span> and{' '}
              <span className="text-blue-600 underline">Terms of Service</span> apply.
            </p>

            <div className="home-hero__trust mt-4 w-full">
              <TrustRow tone="navy" />
            </div>
          </div>

          <HeroCarousel />
        </div>
      </section>
    </>
  )
}
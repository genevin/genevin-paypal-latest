import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/whats-included')({
  head: () => ({
    meta: [
      { title: "What's Included in a Vehicle History Report | GeneVin" },
      {
        name: 'description',
        content:
          'See which vehicle history details may appear in a GeneVin report, including title, accident, odometer, theft, recall, and service records.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/whats-included' }],
  }),
  component: WhatsIncluded,
})

const categories = [
  {
    image: '/optimized/feature-cards/accident-history.webp',
    title: 'Accident & Damage History',
    description: 'Review reported accident, collision, and damage events when records are available.',
  },
  {
    image: '/optimized/feature-cards/title-history.webp',
    title: 'Title & Ownership',
    description: 'Explore available title history, vehicle brands, and ownership-related records.',
  },
  {
    image: '/optimized/feature-cards/odometer-check.webp',
    title: 'Odometer Records',
    description: 'Review recorded mileage entries that may help explain a vehicle\'s mileage history.',
  },
  {
    image: '/optimized/feature-cards/salvage-junk.webp',
    title: 'Salvage & Rebuilt Records',
    description: 'Check for available salvage, junk, or rebuilt title indicators.',
  },
  {
    image: '/feature-cards/lien-loan.jpg',
    title: 'Lien & Loan Information',
    description: 'Review reported lien or loan-related information where available.',
  },
  {
    image: '/optimized/feature-cards/theft-records.webp',
    title: 'Theft & Recovery Records',
    description: 'Look for available theft or recovery records associated with the vehicle.',
  },
  {
    image: '/optimized/feature-cards/flood-damage.webp',
    title: 'Flood Damage',
    description: 'Review reported flood or water-damage indicators when present in available records.',
  },
  {
    image: '/optimized/feature-cards/safety-recalls.webp',
    title: 'Safety Recalls',
    description: 'Explore recall-related information that may be available for the vehicle.',
  },
  {
    image: '/optimized/feature-cards/service-records.webp',
    title: 'Service Records',
    description: 'Review available service or maintenance history entries.',
  },
  {
    image: '/optimized/feature-cards/market-value.webp',
    title: 'Market Value',
    description: 'Explore market-value information where supplied by available data sources.',
  },
  {
    image: '/feature-cards/lemon-status.jpg',
    title: 'Lemon Status',
    description: 'Check for reported buyback or lemon-related indicators where available.',
  },
  {
    image: '/feature-cards/ownership-cost.jpg',
    title: 'Ownership Cost',
    description: 'Review ownership cost-related information when included in available report data.',
  },
]

function WhatsIncluded() {
  return (
    <>
      <section className="relative flex min-h-[calc(100svh-94px)] items-center overflow-hidden bg-[#EAF5FF]">
  <div className="absolute inset-0 bg-gradient-to-br from-[#DCEEFF] via-[#F4FAFF] to-white" />
  <div className="container-x relative py-16 text-center max-sm:py-12">
    <span className="inline-flex rounded-full border border-[#B9D9F8] bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.13em] text-[#087DF3]">
      Explore report information
    </span>
    <h1 className="mx-auto mt-5 max-w-[780px] text-[clamp(34px,4.2vw,54px)] font-extrabold leading-[1.1] tracking-tight text-[#073F86]">
      What's Included in a <span className="text-[#168CE0]">Vehicle History Report?</span>
    </h1>
    <p className="mx-auto mt-5 max-w-[650px] text-base leading-7 text-[#526B8A]">
      Discover the different types of vehicle information that may be available in a GeneVin report. Review important records and make more informed vehicle research decisions.
    </p>
    <Link
      to="/order-now"
      className="mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#087DF3] px-7 py-3 text-sm font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-[#066DDA]"
    >
      Check Your VIN <span className="ml-2">→</span>
    </Link>
  </div>
</section>

      <section className="bg-white py-16 max-sm:py-10">
        <div className="container-x">
          <div className="mx-auto max-w-[850px] text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              Report categories
            </p>

            <h2 className="mt-3 text-[clamp(27px,3vw,38px)] font-extrabold leading-tight text-[#073F86]">
              Explore Available Vehicle History Information
            </h2>

            <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
              A vehicle history report may contain information across
              several categories. Available records depend on the
              individual vehicle and underlying data sources.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-5 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {categories.map((item) => (
              <article
                key={item.title}
                className="overflow-hidden rounded-2xl border border-[#E1EDF8] bg-white shadow-[0_8px_28px_rgba(27,82,137,0.07)] transition hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(27,82,137,0.12)]"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-[190px] w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />

                <div className="p-5">
                  <h3 className="text-lg font-bold text-[#073F86]">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-[#647C9A]">
                    {item.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#F2F8FF] py-16 max-sm:py-10">
        <div className="container-x">
          <div className="mx-auto max-w-[850px] rounded-2xl border border-[#D9E9F8] bg-white p-8 shadow-[0_8px_28px_rgba(27,82,137,0.06)] max-sm:p-5">
            <h2 className="text-2xl font-extrabold text-[#073F86]">
              Important Information About Report Coverage
            </h2>

            <div className="mt-4 space-y-4 text-[15px] leading-7 text-[#647C9A]">
              <p>
                The categories shown above describe types of information
                that may be available. They do not guarantee that every
                category will contain records for every vehicle.
              </p>

              <p>
                Actual report coverage varies by VIN, vehicle history,
                geographic availability, and records supplied by
                underlying data sources.
              </p>

              <p>
                A vehicle history report is an information resource,
                not a substitute for an independent mechanical inspection,
                service documentation, or other appropriate due diligence.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-14 max-sm:py-10">
        <div className="container-x">
          <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#073F86] to-[#087DF3] px-10 py-10 text-center shadow-lg max-sm:px-5">
            <h2 className="text-3xl font-extrabold text-white max-sm:text-2xl">
              Ready to Learn More About a Vehicle?
            </h2>

            <p className="mx-auto mt-3 max-w-[620px] text-sm leading-6 text-blue-100">
              Start with a VIN and explore the vehicle history
              information available for your vehicle.
            </p>

            <Link
              to="/order-now"
              className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-7 py-3 text-sm font-bold text-[#0756B9] shadow transition hover:bg-[#EAF4FF]"
            >
              Check Your VIN <span className="ml-2">&#8594;</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}






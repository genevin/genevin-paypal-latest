import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Icon } from '#/components/Icons'

export const Route = createFileRoute('/faq')({
  head: () => ({
    meta: [
      { title: 'Vehicle History Report FAQs | GeneVin' },
      { name: 'description', content: 'Get answers about vehicle history reports, VINs, available accident and title records, report access, and digital delivery.' },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/faq' }],
  }),
  component: Faq,
})

const CATS = ['All Questions', 'Reports', 'VIN Information', 'Usage & Sharing'] as const

const FAQS: { q: string; a: string; c: (typeof CATS)[number] }[] = [
  {
    q: 'What is the source of information provided by this website?',
    a: 'Our reports may include vehicle-history information obtained through third-party data providers. Coverage varies by VIN and by the records available from the underlying sources, so not every vehicle will have records in every category.',
    c: 'Reports',
  },
  {
    q: 'How is a Vehicles Report helpful?',
    a: 'It helps identify history signals worth investigating before a purchase, such as title brands, accidents, odometer events, recalls, and ownership changes.',
    c: 'Reports',
  },
  {
    q: 'How Long is a Vehicles Report valid for?',
    a: 'A report reflects records available when it is generated. Run a fresh report before a transaction because new records can appear over time.',
    c: 'Reports',
  },
  {
    q: 'Is it safe to share a vehicle history report?',
    a: 'You can share a report with prospective buyers or advisors, but avoid sharing personal order or payment details.',
    c: 'Usage & Sharing',
  },
  {
    q: 'How quickly can I get my vehicle history report?',
    a: 'Most orders are processed within minutes after payment is completed. Your report is delivered electronically to the email address provided with the purchase.',
    c: 'Reports',
  },
  {
    q: 'What information is included in a vehicle history report?',
    a: 'Typical coverage may include specifications, title history, accident and damage indicators, odometer records, recalls, service records, and ownership context where available.',
    c: 'Reports',
  },
  {
    q: 'Where can I find the VIN on my vehicle?',
    a: 'Common locations include the driver-side dashboard near the windshield, driver door jamb, vehicle title, registration, or insurance documents.',
    c: 'VIN Information',
  },
  {
    q: 'How do I interpret the information in my vehicle history report?',
    a: 'Use the report as a screening tool, then compare it with physical inspection, service documentation, and a qualified mechanic\'s evaluation.',
    c: 'Usage & Sharing',
  },
  {
    q: 'How does your service compare to other vehicle history report providers?',
    a: 'Coverage, refresh timing, source relationships, and presentation differ by provider. Compare report scope and read each provider\'s limitations before relying on a report.',
    c: 'Reports',
  },
]

function Faq() {
  const [cat, setCat] = useState<(typeof CATS)[number]>('All Questions')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const list = FAQS.filter(
    (f) =>
      (cat === 'All Questions' || f.c === cat) &&
      (f.q + ' ' + f.a).toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <>
      <section className="relative grid min-h-[calc(100svh-94px)] grid-cols-1 items-center overflow-hidden bg-[#EAF4FF] md:grid-cols-2">
        <div className="mx-auto w-full max-w-[680px] px-6 py-12 md:px-12 lg:px-16">
          <span className="inline-flex rounded-full border border-[#B8D8FA] bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0756B9]">
            GeneVin Help Center
          </span>
          <h1 className="mt-6 text-[40px] font-extrabold leading-tight tracking-tight text-[#073F86] md:text-[54px] lg:text-[60px]">
            Frequently Asked Questions
          </h1>
          <p className="mt-5 max-w-[540px] text-[17px] leading-8 text-[#526B8A] md:text-[19px]">
            Find helpful answers about vehicle history reports, VIN information, and using GeneVin.
          </p>
        </div>

        <div className="relative h-[380px] w-full overflow-hidden md:h-full md:min-h-[calc(100svh-94px)]">
          <img
            src="/images/faq-hero.png"
            alt="Laptop displaying a frequently asked questions help center"
            className="absolute inset-0 h-full w-full object-cover object-[65%_center]"
          />
        </div>
      </section>

      <section className="bg-[#F5F9FE] px-6 pt-8 pb-14 md:pt-10 md:pb-20">
        <div className="mx-auto max-w-[920px]">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              Help & Information
            </p>
            <h2 className="mt-2 text-[30px] font-extrabold text-[#073F86] md:text-[36px]">
              How can we help you?
            </h2>
            <p className="mt-3 text-[15px] leading-6 text-[#647C9A]">
              Search for a topic or browse questions by category.
            </p>
          </div>

          <div className="relative mx-auto mt-8 max-w-[700px]">
            <Icon name="search" size={19} className="absolute left-5 top-1/2 -translate-y-1/2 text-[#8095AE]" />
            <input
              className="input !h-[56px] !rounded-xl !border-[#D8E6F5] !bg-white !pl-12 !pr-5 shadow-[0_5px_20px_rgba(27,82,137,0.06)]"
              placeholder="Search questions..."
              aria-label="Search questions"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setOpen(null)
              }}
            />
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            {CATS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCat(c)
                  setOpen(null)
                }}
                className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                  cat === c
                    ? 'border-[#0756B9] bg-[#0756B9] text-white shadow-md shadow-blue-200'
                    : 'border-[#D8E6F5] bg-white text-[#45617F] hover:border-[#8DBCEB] hover:bg-[#F0F7FF]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="mb-4 mt-9 flex items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-[#073F86]">
              {cat === 'All Questions' ? 'Common Questions' : cat}
            </h3>
            <span className="text-sm font-medium text-[#7890AA]">
              {list.length} {list.length === 1 ? 'question' : 'questions'}
            </span>
          </div>

          <div className="space-y-3">
            {list.map((f, i) => {
              const isOpen = open === f.q

              return (
                <article
                  key={f.q}
                  className={`overflow-hidden rounded-xl border bg-white transition duration-200 ${
                    isOpen
                      ? 'border-[#9CC9F5] shadow-[0_10px_28px_rgba(27,82,137,0.09)]'
                      : 'border-[#E0EAF5] shadow-[0_4px_16px_rgba(27,82,137,0.04)] hover:border-[#BED8F2]'
                  }`}
                >
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left md:px-6"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : f.q)}
                  >
                    <span className="flex min-w-0 items-center gap-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FF] text-xs font-extrabold text-[#0756B9]">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[15px] font-bold leading-6 text-[#173C6B] md:text-base">
                        {f.q}
                      </span>
                    </span>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                      isOpen ? 'rotate-180 bg-[#0756B9] text-white' : 'bg-[#F0F6FD] text-[#0756B9]'
                    }`}>
                      <Icon name="chevron" size={18} />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[#EAF0F7] px-5 pb-5 pt-4 md:px-6 md:pl-[76px]">
                      <p className="text-[15px] leading-7 text-[#5B718B]">{f.a}</p>
                    </div>
                  )}
                </article>
              )
            })}

            {list.length === 0 && (
              <div className="rounded-2xl border border-[#E0EAF5] bg-white px-6 py-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF4FF] text-[#0756B9]">
                  <Icon name="search" size={24} />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#073F86]">No matching questions</h3>
                <p className="mt-2 text-sm text-[#647C9A]">
                  Try another search term or select a different category.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setCat('All Questions')
                    setOpen(null)
                  }}
                  className="mt-5 font-semibold text-[#087DF3] hover:underline"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>

          <div className="mt-12 overflow-hidden rounded-2xl bg-gradient-to-r from-[#073F86] to-[#087DF3] p-7 text-white shadow-[0_14px_35px_rgba(7,63,134,0.16)] md:flex md:items-center md:justify-between md:gap-8 md:p-9">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-100">Need More Help?</p>
              <h2 className="mt-2 text-2xl font-extrabold text-[#55B8FF]">We're here to help.</h2>
              <p className="mt-2 max-w-[520px] text-sm leading-6 text-blue-100">
                Can't find the answer you're looking for? Contact our support team.
              </p>
            </div>
            <Link
              to="/contact"
              className="mt-6 inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-6 py-3 font-bold text-[#0756B9] transition hover:bg-blue-50 md:mt-0"
            >
              Contact Support <span className="ml-2">&#8594;</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}





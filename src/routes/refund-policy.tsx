import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/refund-policy')({
  head: () => ({
    meta: [
      { title: 'Refund Policy for Digital Reports | GeneVin' },
      { name: 'description', content: "Review refund eligibility, digital report access issues, and how to contact GeneVin about a purchase." },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/refund-policy' }],
  }),
  component: Refund,
})

const sections = [
  {
    number: '01',
    title: 'Refund Eligibility',
    paragraphs: [
      'Refund requests may be considered if the purchased digital product has not been successfully delivered or if a technical issue prevents the customer from accessing or using the product.',
      'Because our products are delivered digitally, refunds may not be available once the product has been successfully delivered and accessed.',
    ],
  },
  {
    number: '02',
    title: 'Technical Issues',
    paragraphs: [
      'If you experience a technical problem with your purchase, please contact our support team. We will make reasonable efforts to resolve the issue or provide access to the purchased product.',
      'If the issue cannot be resolved, we may issue a refund.',
    ],
  },
  {
    number: '03',
    title: 'Incorrect Information',
    paragraphs: [
      'Customers are responsible for providing accurate information when placing an order. Refunds may not be available when the product was generated or delivered based on incorrect information provided by the customer.',
    ],
  },
  {
    number: '04',
    title: 'How to Request a Refund',
    paragraphs: [
      'To request a refund, please contact our support team and provide:',
    ],
    items: [
      'Order or transaction information',
      'The email address used for the purchase',
      'A brief explanation of the reason for the refund request',
    ],
    ending: 'Each request will be reviewed individually.',
  },
  {
    number: '05',
    title: 'Refund Processing',
    paragraphs: [
      'If a refund is approved, the refund will be issued to the original payment method used for the purchase.',
      'Processing times may vary depending on the payment provider or financial institution.',
    ],
  },
  {
    number: '06',
    title: 'Contact Us',
    paragraphs: [
      'If you have any questions regarding this Refund Policy or need assistance with your order, please contact our support team through the contact information provided on our website.',
    ],
  },
]

function Refund() {
  return (
    <>
      <section className="overflow-hidden bg-[#EAF4FF]">
        <div className="mx-auto grid min-h-[480px] max-w-[1440px] grid-cols-1 md:min-h-[calc(100svh-95px)] md:grid-cols-2">
          <div className="flex flex-col justify-center px-6 py-14 md:px-12 lg:px-20">
            <span className="inline-flex w-fit rounded-full border border-[#B8D8FA] bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0756B9]">
              GeneVin Customer Information
            </span>
            <h1 className="mt-5 text-[38px] font-extrabold tracking-tight text-[#073F86] md:text-[46px] lg:text-[50px]">
              Refund Policy
            </h1>
            <p className="mt-4 max-w-[560px] text-[16px] leading-7 text-[#526B8A] md:text-[18px]">
              Clear information about refund eligibility, digital delivery, and how to request assistance with your purchase.
            </p>
            <p className="mt-5 text-sm font-semibold text-[#66809F]">
              Last Updated: October 3, 2026
            </p>
          </div>

          <div className="relative min-h-[320px] overflow-hidden md:min-h-[calc(100svh-95px)]">
            <img
              src="/images/Refund-Policy-Hero.png"
              alt="Hands exchanging US dollar bills"
              className="absolute inset-0 h-full w-full object-contain object-center bg-white"
            />
          </div>
        </div>
      </section>

      <section className="bg-[#F5F9FE] px-6 py-14 md:py-20">
        <div className="mx-auto max-w-[1000px]">
          <div className="mb-8 rounded-2xl border border-[#D9E9FA] bg-white p-6 shadow-[0_8px_30px_rgba(27,82,137,0.06)] md:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E7F2FF] text-xl text-[#0756B9]">
                ↗
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#073F86]">
                  Our Commitment to Clear Service
                </h2>
                <p className="mt-2 text-[15px] leading-7 text-[#526B8A] md:text-base">
                  We want our customers to have a clear and positive experience when purchasing our digital products.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {sections.map((section) => (
              <article
                key={section.number}
                className="rounded-2xl border border-[#E0EAF5] bg-white p-6 shadow-[0_8px_28px_rgba(27,82,137,0.055)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_35px_rgba(27,82,137,0.10)] md:p-7"
              >
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F2FF] text-sm font-extrabold text-[#0756B9]">
                    {section.number}
                  </span>
                  <div className="h-px flex-1 bg-[#E5EEF8]" />
                </div>

                <h2 className="text-[21px] font-bold leading-tight text-[#073F86]">
                  {section.title}
                </h2>

                <div className="mt-4 space-y-4 text-[15px] leading-7 text-[#526B8A]">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}

                  {section.items && (
                    <ul className="space-y-3">
                      {section.items.map((item) => (
                        <li key={item} className="flex items-start gap-3">
                          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#1685F8]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.ending && <p>{section.ending}</p>}
                </div>
              </article>
            ))}
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl bg-gradient-to-r from-[#073F86] to-[#087DF3] p-7 text-white shadow-[0_14px_35px_rgba(7,63,134,0.18)] md:flex md:items-center md:justify-between md:gap-8 md:p-9">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-100">
                Need Assistance?
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-[#8CC8FF]">
                We're here to help.
              </h2>
              <p className="mt-2 max-w-[520px] text-sm leading-6 text-blue-100">
                Contact our support team if you have questions about a purchase or refund request.
              </p>
            </div>
            <Link
              to="/contact"
              className="mt-6 inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-6 py-3 font-bold text-[#0756B9] transition hover:bg-blue-50 md:mt-0"
            >
              Contact Support <span className="ml-2">→</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}

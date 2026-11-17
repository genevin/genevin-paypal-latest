import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/terms')({
  head: () => ({
    meta: [
      { title: 'Terms of Service | GeneVin Vehicle History Reports' },
      {
        name: 'description',
        content: 'Read the terms governing GeneVin website use, digital vehicle history reports, orders, delivery, and refunds.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/terms' }],
  }),
  component: Terms,
})

const sections = [
  {
    number: '01',
    title: 'About GeneVin',
    paragraphs: [
      'GeneVin provides digital vehicle history reports and related vehicle information services. Reports are generated using information available from relevant data sources at the time a report is requested.',
      'By accessing our website or purchasing a report, you agree to these Terms of Service. Please read them before using our services.',
    ],
  },
  {
    number: '02',
    title: 'Report Information and Availability',
    paragraphs: [
      'Vehicle history information depends on records made available by external data sources. The information available may differ from one vehicle to another.',
      'A report may not contain every event or record associated with a vehicle. Records may be incomplete, delayed, unavailable, or subject to updates by their original sources. GeneVin does not guarantee that every VIN will return the same information or that every report will contain a particular record.',
      'GeneVin presents information available to us for the requested VIN. We do not guarantee that all information is complete, current, or free from errors.',
    ],
  },
  {
    number: '03',
    title: 'Customer Responsibilities',
    paragraphs: [
      'You are responsible for entering the correct Vehicle Identification Number (VIN) and providing an accurate email address and other information requested during the order process.',
      'Please review the VIN before submitting your order. An incorrect VIN or email address may affect report generation or delivery.',
      'You agree to use GeneVin lawfully and not to interfere with the operation, security, or availability of our website or services.',
    ],
  },
  {
    number: '04',
    title: 'Digital Delivery',
    paragraphs: [
      'GeneVin reports are digital products. Reports are provided electronically, such as through an email, access link, or other electronic delivery method made available for the order. No physical product is shipped.',
      'Please check that the email address submitted with your order is correct, and check your spam or junk folder if you cannot find a delivery message.',
      'Delivery or access may occasionally be delayed by technical issues, email services, or third-party platforms outside our direct control.',
    ],
  },
  {
    number: '05',
    title: 'Orders, Payments, and Refunds',
    paragraphs: [
      'Prices and applicable order details are displayed during the purchase process. Your order is subject to the checkout and payment process presented when you make the purchase.',
      'Refund requests are handled according to our separate Refund Policy. Please review that policy before purchasing.',
    ],
  },
  {
    number: '06',
    title: 'Informational Purpose',
    paragraphs: [
      'GeneVin reports are provided for informational purposes. They are not a substitute for an independent vehicle inspection, a qualified mechanic’s assessment, or verification with relevant official authorities and record holders.',
      'Before purchasing or operating a vehicle, you should independently verify important details such as its condition, title status, ownership information, and any other matters relevant to your decision.',
    ],
  },
  {
    number: '07',
    title: 'Disclaimer and Limitation of Liability',
    paragraphs: [
      'To the extent permitted by applicable law, the website and reports are provided on an “as available” basis. GeneVin does not warrant uninterrupted access or that every report will contain all information a customer may expect.',
      'To the extent permitted by applicable law, GeneVin will not be responsible for indirect, incidental, special, or consequential losses arising from the use of the website or a report. Nothing in these Terms excludes or limits rights or liabilities that cannot lawfully be excluded or limited.',
    ],
  },
  {
    number: '08',
    title: 'Changes to These Terms',
    paragraphs: [
      'We may update these Terms of Service from time to time. Any updated version will be published on this page with a revised last-updated date. Your continued use of the service after an update means that you acknowledge the updated Terms, subject to applicable law.',
    ],
  },
]

function Terms() {
  return (
    <>
      <section className="overflow-hidden bg-gradient-to-br from-[#F2F8FF] via-[#F8FBFF] to-[#EAF4FF]">
        <div className="mx-auto grid min-h-[calc(100svh-94px)] max-w-[1200px] grid-cols-1 items-center gap-10 px-6 py-12 md:grid-cols-2 md:gap-12 lg:px-10">
          <div className="flex flex-col justify-center px-6 py-14 md:px-12 lg:px-20">
            <span className="inline-flex w-fit rounded-full border border-[#B8D8FA] bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0756B9]">
              GeneVin Customer Information
            </span>
            <h1 className="mt-5 text-[38px] font-extrabold tracking-tight text-[#073F86] md:text-[46px] lg:text-[50px]">
              Terms of Service
            </h1>
            <p className="mt-4 max-w-[560px] text-[16px] leading-7 text-[#526B8A] md:text-[18px]">
              Please review the terms that apply when using GeneVin and purchasing our digital vehicle history reports.
            </p>
            <p className="mt-5 text-sm font-semibold text-[#66809F]">
              Last Updated: October 31, 2026
            </p>
          </div>

          <div className="relative aspect-[2/1] w-full overflow-hidden rounded-[24px] border border-white bg-white shadow-[0_20px_50px_rgba(27,82,137,0.12)]">
            <img
              src="/images/Terms-of-Service-Hero.png"
              alt="Terms of Service"
              className="h-full w-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      <section className="bg-[#F5F9FE] px-6 py-14 md:py-20">
        <div className="mx-auto max-w-[1000px]">
          <div className="mb-8 rounded-2xl border border-[#D9E9FA] bg-white p-6 shadow-[0_8px_30px_rgba(27,82,137,0.06)] md:p-8">
            <h2 className="text-xl font-bold text-[#073F86]">
              Important Information
            </h2>
            <p className="mt-2 text-[15px] leading-7 text-[#526B8A] md:text-base">
              Vehicle history reports depend on the records available from external data sources. The information and coverage may vary by VIN, and a report should not replace an independent vehicle inspection.
            </p>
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
                  {section.number === '05' && (
                    <p>
                      Read our{' '}
                      <Link
                        to="/refund-policy"
                        className="font-semibold text-[#0756B9] underline underline-offset-4"
                      >
                        Refund Policy
                      </Link>
                      {' '}for more information.
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl bg-gradient-to-r from-[#073F86] to-[#087DF3] p-7 text-white shadow-[0_14px_35px_rgba(7,63,134,0.18)] md:flex md:items-center md:justify-between md:gap-8 md:p-9">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-100">
                Need Assistance?
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-[#29A8F0]">
                Questions about these terms?
              </h2>
              <p className="mt-2 max-w-[520px] text-sm leading-6 text-blue-100">
                Contact our support team if you need clarification about using GeneVin.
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
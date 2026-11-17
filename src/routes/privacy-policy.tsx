import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/privacy-policy')({
  head: () => ({
    meta: [
      { title: 'Privacy Policy | GeneVin' },
      {
        name: 'description',
        content: 'Read how GeneVin handles personal information, VIN submissions, order details, and data used to provide vehicle history reports.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/privacy-policy' }],
  }),
  component: PrivacyPolicy,
})

const sections = [
  {
    number: '01',
    title: 'Introduction',
    paragraphs: [
      'GeneVin respects your privacy. This Privacy Policy explains how information may be collected, used, and shared when you visit our website, purchase a vehicle history report, or contact our support team.',
      'By using our website or services, you acknowledge the practices described in this policy.',
    ],
  },
  {
    number: '02',
    title: 'Information We Collect',
    paragraphs: [
      'Information you provide may include your name, email address, Vehicle Identification Number (VIN), order details, and information you include when contacting our support team.',
      'Information related to a purchase may include order references, transaction status, and details needed to support or verify your order.',
      'When you visit or use the website, technical information may also be processed by the website or service providers to operate, maintain, and protect the service.',
    ],
  },
  {
    number: '03',
    title: 'How We Use Information',
    paragraphs: [
      'We may use information to process orders, request available vehicle history information, generate and deliver reports, provide customer support, respond to questions, and communicate about a purchase.',
      'We may also use relevant information to maintain website functionality, protect the service, detect suspected misuse or fraud, resolve technical issues, and meet applicable legal obligations.',
    ],
  },
  {
    number: '04',
    title: 'Vehicle Identification Numbers and Data Sources',
    paragraphs: [
      'When you submit a VIN for a report, that VIN may be shared with relevant external vehicle-data providers as needed to retrieve available vehicle history information.',
      'Information returned by those providers may be used to prepare your report. The availability and accuracy of vehicle records depend on the information maintained by the relevant sources.',
    ],
  },
  {
    number: '05',
    title: 'When Information May Be Shared',
    paragraphs: [
      'GeneVin may share relevant information with service providers that help operate the service, such as website hosting, checkout and payment services, report-data providers, email delivery, and technical support providers.',
      'Information may also be disclosed when reasonably necessary to respond to lawful requests, protect rights and security, investigate suspected misuse, or comply with applicable legal requirements.',
      'We do not describe these service providers as owners of your information. They may process information as needed to provide their services and under their own applicable terms and privacy practices.',
    ],
  },
  {
    number: '06',
    title: 'Payments',
    paragraphs: [
      'Purchases are completed through the checkout process presented on our website. Payment-related information may be collected and processed by the payment or checkout provider under its own privacy policy and terms.',
      'Please review the applicable provider information during checkout for details about how payment information is handled.',
    ],
  },
  {
    number: '07',
    title: 'Data Retention',
    paragraphs: [
      'We retain information for as long as reasonably necessary for the purposes described in this policy, including order processing, report delivery, customer support, recordkeeping, security, and applicable legal obligations.',
      'The period of retention may vary depending on the type of information and the reason it was collected.',
    ],
  },
  {
    number: '08',
    title: 'Data Security',
    paragraphs: [
      'We use reasonable measures designed to protect information handled through our services. However, no website, electronic transmission, or storage method can be guaranteed to be completely secure.',
      'Please contact our support team if you believe information associated with your order or account has been used improperly.',
    ],
  },
  {
    number: '09',
    title: 'Your Choices and Privacy Requests',
    paragraphs: [
      'You may contact us to ask about personal information associated with your use of GeneVin or to request access, correction, or deletion where applicable.',
      'We may need to verify your identity and may retain certain information when required or permitted for legitimate business, security, or legal purposes. The availability of specific privacy rights depends on applicable law.',
    ],
  },
  {
    number: '10',
    title: 'Third-Party Services and Links',
    paragraphs: [
      'Our website or checkout process may involve services operated by third parties. Those services may have their own privacy policies and terms, which apply to their handling of information.',
      'GeneVin is not responsible for the privacy practices of independent third-party websites or services. We encourage you to review their policies when using them.',
    ],
  },
  {
    number: '11',
    title: 'Changes to This Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time. Changes will be published on this page together with a revised last-updated date. Please review this page periodically for the latest information.',
    ],
  },
]

function PrivacyPolicy() {
  return (
    <>
      <section className="overflow-hidden bg-gradient-to-br from-[#F5F9FE] via-[#EAF4FF] to-[#E1F0FF] px-6 py-14 md:py-16">
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 md:grid-cols-2 lg:gap-14">
          <div className="flex flex-col justify-center">
            <span className="inline-flex w-fit rounded-full border border-[#B8D8FA] bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0756B9]">
              GeneVin Customer Information
            </span>
            <h1 className="mt-6 text-[38px] font-extrabold tracking-tight text-[#073F86] md:text-[50px]">
              Privacy Policy
            </h1>
            <p className="mt-4 max-w-[540px] text-[16px] leading-7 text-[#526B8A] md:text-[18px]">
              Learn how information is handled when you visit GeneVin, purchase a report, or contact our team.
            </p>
            <p className="mt-5 text-sm font-semibold text-[#66809F]">
              Last Updated: October 31, 2026
            </p>
          </div>

          <div className="w-full overflow-hidden rounded-[24px] border border-white bg-white shadow-[0_20px_50px_rgba(27,82,137,0.12)]">
            <img
              src="/images/Privacy-Policy-Hero.png"
              alt="Privacy Policy and information security"
              className="aspect-[16/9] h-auto w-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      <section className="bg-[#F5F9FE] px-6 py-14 md:py-20">
        <div className="mx-auto max-w-[1000px]">
          <div className="mb-8 rounded-2xl border border-[#D9E9FA] bg-white p-6 shadow-[0_8px_30px_rgba(27,82,137,0.06)] md:p-8">
            <h2 className="text-xl font-bold text-[#073F86]">
              Your Privacy Matters
            </h2>
            <p className="mt-2 text-[15px] leading-7 text-[#526B8A] md:text-base">
              We use relevant information to provide vehicle history reports, support purchases, and operate our services. This policy explains the main ways information may be handled.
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
                </div>
              </article>
            ))}
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl bg-gradient-to-r from-[#073F86] to-[#087DF3] p-7 text-white shadow-[0_14px_35px_rgba(7,63,134,0.18)] md:flex md:items-center md:justify-between md:gap-8 md:p-9">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-100">
                Privacy Questions?
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-[#2AA8E0]">
                We're here to help.
              </h2>
              <p className="mt-2 max-w-[520px] text-sm leading-6 text-blue-100">
                Contact our support team for questions or requests concerning information associated with your use of GeneVin.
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
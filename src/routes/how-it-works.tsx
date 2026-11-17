import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/how-it-works')({
  head: () => ({
    meta: [
      { title: 'How to Get a Vehicle History Report | GeneVin' },
      {
        name: 'description',
        content:
          'See how to request a GeneVin vehicle history report: enter your VIN, complete checkout, and receive your digital report.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/how-it-works' }],
  }),
  component: HowItWorks,
})

const steps = [
  {
    number: '01',
    title: 'Enter Your VIN',
    description:
      'Start by entering the vehicle identification number (VIN) on the GeneVin order page. This helps identify the vehicle associated with your report.',
  },
  {
    number: '02',
    title: 'Complete Your Order',
    description:
      'Review the information you provide and follow the on-screen instructions to submit your order.',
  },
  {
    number: '03',
    title: 'We Process Your Request',
    description:
      'After your order is successfully submitted, your report request is processed using vehicle history information available from the underlying data sources.',
  },
  {
    number: '04',
    title: 'Receive Your Report',
    description:
      'Your report is delivered electronically to the email address provided with your order. You can then open it and review the available vehicle information.',
  },
]

function HowItWorks() {
  return (
    <>
      <section className="relative flex min-h-[calc(100svh-94px)] items-center overflow-hidden bg-[#EAF5FF]">
  <div className="absolute inset-0 bg-gradient-to-br from-[#DCEEFF] via-[#F4FAFF] to-white" />
  <div className="container-x relative py-16 text-center max-sm:py-12">
    <span className="inline-flex rounded-full border border-[#B9D9F8] bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.13em] text-[#087DF3]">
      Simple and convenient
    </span>
    <h1 className="mx-auto mt-5 max-w-[780px] text-[clamp(38px,4.5vw,58px)] font-extrabold leading-[1.08] tracking-tight text-[#073F86]">
      How GeneVin <span className="text-[#168CE0]">Works</span>
    </h1>
    <p className="mx-auto mt-5 max-w-[650px] text-base leading-8 text-[#526B8A]">
      Getting vehicle history information is straightforward. Follow a few simple steps to order your report and receive it electronically.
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
          <div className="mx-auto max-w-[900px] text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              The process
            </p>

            <h2 className="mt-3 text-[clamp(27px,3vw,38px)] font-extrabold leading-tight text-[#073F86]">
              Four steps to your vehicle history report
            </h2>

            <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
              From your vehicle identification number to your digital report,
              here is what to expect.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-4 gap-5 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {steps.map((step) => (
              <article
                key={step.number}
                className="rounded-2xl border border-[#E1EDF8] bg-white p-6 shadow-[0_8px_28px_rgba(27,82,137,0.07)]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF4FF] text-lg font-extrabold text-[#087DF3]">
                  {step.number}
                </div>

                <h3 className="mt-5 text-lg font-bold text-[#073F86]">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-[#647C9A]">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#F2F8FF] py-16 max-sm:py-10">
        <div className="container-x grid grid-cols-2 items-center gap-10 max-md:grid-cols-1">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              Before you begin
            </p>

            <h2 className="mt-3 text-[clamp(27px,3vw,38px)] font-extrabold leading-tight text-[#073F86]">
              A few things to keep in mind
            </h2>

            <p className="mt-4 text-[15px] leading-7 text-[#647C9A]">
              Have your vehicle's VIN ready and provide an email address
              that you can access. Your report is delivered digitally,
              so there is no physical shipment.
            </p>
          </div>

          <div className="rounded-2xl border border-[#D9E9F8] bg-white p-7 shadow-[0_8px_28px_rgba(27,82,137,0.06)]">
            <h3 className="text-lg font-bold text-[#073F86]">
              Report availability
            </h3>

            <p className="mt-3 text-sm leading-7 text-[#647C9A]">
              The information included in a vehicle history report depends
              on the VIN and the records available from the underlying
              data sources. Some vehicles may have more available records
              than others.
            </p>

            <p className="mt-4 text-sm leading-7 text-[#647C9A]">
              A vehicle history report is an information resource. It
              should be considered together with an independent vehicle
              inspection, service records, and other appropriate due
              diligence.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white py-14 max-sm:py-10">
        <div className="container-x">
          <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#073F86] to-[#087DF3] px-10 py-10 text-center shadow-lg max-sm:px-5">
            <h2 className="text-3xl font-extrabold text-white max-sm:text-2xl">
              Ready to get started?
            </h2>

            <p className="mx-auto mt-3 max-w-[600px] text-sm leading-6 text-blue-100">
              Enter your VIN and take the next step toward understanding
              the available history of your vehicle.
            </p>

            <Link
              to="/order-now"
              className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-7 py-3 text-sm font-bold text-[#0756B9] shadow transition hover:bg-[#EAF4FF]"
            >
              Check Your VIN <span className="ml-2">&#8594;</span>
            </Link>

            <p className="mt-5 text-sm text-blue-100">
              Have questions?{' '}
              <Link to="/faq" className="font-bold text-white underline">
                Visit our FAQ
              </Link>
            </p>
          </div>
        </div>
      </section>
    </>
  )
}




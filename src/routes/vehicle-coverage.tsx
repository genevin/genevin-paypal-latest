import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/vehicle-coverage')({
  head: () => ({
    meta: [
      { title: 'VIN Lookup Guide & Vehicle Coverage | GeneVin' },
      {
        name: 'description',
        content:
          'Learn what a vehicle identification number is, where to find your VIN, and how VIN details relate to report coverage.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/vehicle-coverage' }],
  }),
  component: VehicleCoverage,
})

const locations = [
  {
    number: '01',
    title: 'Driver-Side Dashboard',
    description:
      'Look through the windshield at the lower corner of the dashboard on the driver side. The VIN is commonly visible from outside the vehicle.',
  },
  {
    number: '02',
    title: 'Driver-Side Door Area',
    description:
      'Check the label or plate around the driver-side door jamb or door post. The exact position can vary by vehicle.',
  },
  {
    number: '03',
    title: 'Vehicle Documents',
    description:
      'You can also check the vehicle registration, ownership or title documents, and insurance paperwork.',
  },
]

const steps = [
  {
    number: '01',
    title: 'Locate the VIN',
    description:
      'Start with the VIN displayed on the vehicle, such as the driver-side dashboard or door label.',
  },
  {
    number: '02',
    title: 'Compare the Details',
    description:
      'Compare the VIN on the vehicle with the number shown on its registration or ownership documents.',
  },
  {
    number: '03',
    title: 'Check Each Character',
    description:
      'Enter the characters in the correct order. Do not guess a missing character or add zeros to complete a VIN.',
  },
  {
    number: '04',
    title: 'Submit Your VIN',
    description:
      'Once you have checked the number, continue to the GeneVin order process to request a vehicle history report.',
  },
]

function VehicleCoverage() {
  return (
    <>
      <section className="relative grid min-h-[calc(100svh-94px)] grid-cols-1 items-center overflow-hidden bg-[#EAF4FF] md:grid-cols-2">
  <div className="relative z-10 flex h-full items-center px-8 py-14 md:px-16 lg:px-20">
    <div className="mx-auto w-full max-w-[620px]">
      <span className="inline-flex rounded-full border border-[#B8D8FA] bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0756B9]">
        Vehicle Information Guide
      </span>

      <h1 className="mt-6 text-[38px] font-extrabold leading-tight tracking-tight text-[#073F86] md:text-[50px]">
        Vehicle Coverage &amp; VIN Guide
      </h1>

      <p className="mt-5 max-w-[580px] text-[16px] leading-7 text-[#526B8A] md:text-[18px]">
        Learn how to locate your Vehicle Identification Number, prepare
        it for a report request, and understand what vehicle history
        information may be available.
      </p>

      <Link
        to="/order-now"
        className="mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#087DF3] px-7 py-3 text-sm font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-[#066DDA]"
      >
        Check Your VIN <span className="ml-2">&#8594;</span>
      </Link>
    </div>
  </div>

  <div className="relative h-[380px] w-full overflow-hidden md:h-full md:min-h-[calc(100svh-94px)]">
    <img
      src="/images/vehicle-coverage-hero.png"
      alt="Vehicle coverage and VIN information guide"
      className="absolute inset-0 h-full w-full object-cover object-[95%_center]"
    />
  </div>
</section>

      <section className="bg-white px-6 py-14 md:py-20">
        <div className="mx-auto grid max-w-[1050px] gap-8 md:grid-cols-2 md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              Understanding VINs
            </p>
            <h2 className="mt-3 text-[30px] font-extrabold leading-tight text-[#073F86] md:text-[36px]">
              What Is a Vehicle Identification Number?
            </h2>
            <p className="mt-4 text-[15px] leading-7 text-[#647C9A]">
              A Vehicle Identification Number, commonly known as a VIN, is
              a unique identifier assigned to a vehicle by its manufacturer.
              It helps distinguish one vehicle from another.
            </p>
            <p className="mt-4 text-[15px] leading-7 text-[#647C9A]">
              Most modern vehicles use a standardized 17-character VIN.
              Older vehicles may use different identification formats, so
              always refer to the number displayed on the vehicle and its
              official documents.
            </p>
          </div>

          <div className="rounded-3xl border border-[#D9E9FA] bg-[#F5F9FE] p-7 text-center md:p-10">
            <div className="text-sm font-bold uppercase tracking-[0.15em] text-[#168CE0]">
              Standard Modern VIN
            </div>
            <div className="mt-3 text-[64px] font-extrabold leading-none tracking-tight text-[#0756B9] md:text-[76px]">
              17
            </div>
            <div className="mt-2 text-lg font-bold text-[#073F86]">
              Characters
            </div>
            <div className="mx-auto mt-6 max-w-[350px] rounded-xl border border-[#D9E9FA] bg-white p-4 text-sm leading-6 text-[#647C9A]">
              Standard 17-character VINs do not use the letters I, O, or Q.
              These characters are excluded to help avoid confusion with
              numbers.
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#F5F9FE] px-6 py-14 md:py-20">
        <div className="mx-auto max-w-[1050px]">
          <div className="mx-auto max-w-[720px] text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              Find Your VIN
            </p>
            <h2 className="mt-3 text-[30px] font-extrabold text-[#073F86] md:text-[36px]">
              Where Can You Find Your VIN?
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
              The VIN is commonly displayed in several places on the vehicle
              and in its documents. Locations may vary by make and model.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {locations.map((item) => (
              <article
                key={item.number}
                className="rounded-2xl border border-[#E0EAF5] bg-white p-6 shadow-[0_8px_28px_rgba(27,82,137,0.055)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_35px_rgba(27,82,137,0.10)] md:p-7"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E7F2FF] text-sm font-extrabold text-[#0756B9]">
                  {item.number}
                </div>
                <h3 className="mt-5 text-xl font-bold text-[#073F86]">
                  {item.title}
                </h3>
                <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-6 py-14 md:py-20">
        <div className="mx-auto max-w-[1050px]">
          <div className="mx-auto max-w-[720px] text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              Before You Submit
            </p>
            <h2 className="mt-3 text-[30px] font-extrabold text-[#073F86] md:text-[36px]">
              Check Your VIN Before Ordering
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
              A small typing mistake can result in an incorrect vehicle
              identification number. Take a moment to verify it first.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {steps.map((step) => (
              <article
                key={step.number}
                className="flex gap-4 rounded-2xl border border-[#E0EAF5] bg-white p-6 shadow-[0_6px_22px_rgba(27,82,137,0.045)] md:p-7"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E7F2FF] text-sm font-extrabold text-[#0756B9]">
                  {step.number}
                </span>
                <div>
                  <h3 className="text-lg font-bold text-[#073F86]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-7 text-[#647C9A]">
                    {step.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#F5F9FE] px-6 py-14 md:py-20">
        <div className="mx-auto max-w-[1050px]">
          <div className="mx-auto max-w-[760px] text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#168CE0]">
              Understanding Report Coverage
            </p>
            <h2 className="mt-3 text-[30px] font-extrabold text-[#073F86] md:text-[36px]">
              What Does Vehicle Coverage Mean?
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
              A vehicle history report brings together information that may
              be available for a particular vehicle. The amount of available
              information can differ from one VIN to another.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <article className="rounded-2xl border border-[#DCEAF8] bg-white p-6">
              <h3 className="text-lg font-bold text-[#073F86]">
                Coverage Varies by VIN
              </h3>
              <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
                Available information depends on the individual vehicle and
                the records provided by underlying data sources.
              </p>
            </article>

            <article className="rounded-2xl border border-[#DCEAF8] bg-white p-6">
              <h3 className="text-lg font-bold text-[#073F86]">
                Records May Be Limited
              </h3>
              <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
                Some events may not appear in available records. The absence
                of a record does not prove that an event never occurred.
              </p>
            </article>

            <article className="rounded-2xl border border-[#DCEAF8] bg-white p-6">
              <h3 className="text-lg font-bold text-[#073F86]">
                Use Independent Checks
              </h3>
              <p className="mt-3 text-[15px] leading-7 text-[#647C9A]">
                A report is an informational resource, not a replacement
                for a vehicle inspection or review of service documents.
              </p>
            </article>
          </div>

          <div className="mt-8 rounded-2xl border border-[#D9E9FA] bg-white p-6 md:p-8">
            <h3 className="text-xl font-bold text-[#073F86]">
              Explore Report Information
            </h3>
            <p className="mt-2 text-[15px] leading-7 text-[#647C9A]">
              Learn about the different categories that may appear in a
              GeneVin report and see an example of the report format.
            </p>
            <div className="mt-5 flex flex-wrap gap-5">
              <Link
                to="/whats-included"
                className="font-bold text-[#087DF3] hover:underline"
              >
                What's Included <span className="ml-2">&#8594;</span>
              </Link>
              <Link
                to="/faq"
                className="font-bold text-[#087DF3] hover:underline"
              >
                Visit FAQs <span className="ml-2">&#8594;</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white px-6 py-14 md:py-16">
        <div className="mx-auto max-w-[1050px] overflow-hidden rounded-2xl bg-gradient-to-r from-[#073F86] to-[#087DF3] px-7 py-10 text-center shadow-lg md:px-12 md:py-12">
          <h2 className="text-3xl font-extrabold text-white max-sm:text-2xl">
            Ready to Check a Vehicle?
          </h2>
          <p className="mx-auto mt-3 max-w-[620px] text-sm leading-6 text-blue-100">
            Enter your VIN to start your GeneVin vehicle history report
            request.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/order-now"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-7 py-3 text-sm font-bold text-[#0756B9] shadow transition hover:bg-[#EAF4FF]"
            >
              Check Your VIN <span className="ml-2">&#8594;</span>
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/50 px-7 py-3 text-sm font-bold text-white transition hover:bg-white/10"
            >
              Contact Support
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}



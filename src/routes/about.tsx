import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/about')({
  head: () => ({
    meta: [
      { title: 'About Us | GeneVin' },
      { name: 'description', content: 'Learn about GeneVin and our digital vehicle history report service for checking available records associated with a vehicle identification number.' },
    ],
  }),
  component: About,
})

function About() {
  return (
    <>
      <section className="page-hero">
        <h1>Vehicle History Done Better</h1>
        <p>Clear, practical vehicle history information for more confident decisions.</p>
      </section>
      <section className="py-20 max-sm:py-12">
        <div className="mx-auto max-w-[896px] space-y-6 px-6 text-[17px] leading-7">
          <p>
            GeneVin helps buyers and sellers understand a vehicle's available history before a transaction. We present common title,
            accident, odometer, recall, service, and ownership signals in a straightforward report format.
          </p>
          <p>
            A vehicle history report is not a replacement for an inspection or professional advice. It is a practical starting point for
            asking better questions, comparing records, and identifying details that deserve closer review.
          </p>
          <p>
            Our product is designed around clear coverage notes, current-source context where available, and support when a report needs
            explanation. Whether you are buying or selling,GeneVin helps you take the next step with more information.
          </p>
        </div>
      </section>
    </>
  )
}

import { createFileRoute } from '@tanstack/react-router'
import { PricingCard } from '#/components/Shared'

export const Route = createFileRoute('/pricing')({
  head: () => ({
    meta: [
      { title: 'Vehicle History Report Cost & Pricing | GeneVin' },
      {
        name: 'description',
        content: 'Review GeneVin vehicle history report pricing and compare available report features before placing an order.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/pricing' }],
  }),
  component: Pricing,
})

const comparisons = [
  {
    feature: 'Price per Report',
    values: ['$42.99', '$129.99', '$149.99', '$189.99'],
    type: 'price',
  },
  {
    feature: 'NMVTIS Data',
    values: ['yes', 'yes', 'yes', 'yes'],
  },
  {
    feature: 'Instant Delivery',
    values: ['yes', 'yes', 'yes', 'yes'],
  },
  {
    feature: 'Live Market Value',
    values: ['yes', 'no', 'yes', 'no'],
  },
  {
    feature: 'Theft Records',
    values: ['yes', 'yes', 'yes', 'yes'],
  },
]

function ComparisonValue({ value }: { value: string }) {
  if (value === 'yes') {
    return (
      <span className="comparison-check" aria-label="Included">
        <span aria-hidden="true">✓</span>
      </span>
    )
  }

  if (value === 'no') {
    return (
      <span className="comparison-cross" aria-label="Not included">
        <span aria-hidden="true">×</span>
      </span>
    )
  }

  return <span className="comparison-price">{value}</span>
}

function Pricing() {
  return (
    <>
      <section className="market-comparison-section">
        <div className="container-x">
          <section className="market-comparison" aria-labelledby="market-comparison-title">
            <header className="market-comparison__heading">
              <h2 id="market-comparison-title">
                Market <span>Comparison</span>
              </h2>
              <p>See how GeneVin compares with other vehicle history report providers.</p>
            </header>

            <div className="market-comparison__scroll">
              <table className="market-comparison__table">
                <thead>
                  <tr>
                    <th scope="col">Feature</th>
                    <th scope="col" className="market-comparison__brand">GeneVin</th>
                    <th scope="col">CARFAX</th>
                    <th scope="col">AutoCheck</th>
                    <th scope="col">InstaVIN</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisons.map((item) => (
                    <tr key={item.feature}>
                      <th scope="row">{item.feature}</th>
                      {item.values.map((value, index) => (
                        <td
                          key={`${item.feature}-${index}`}
                          className={index === 0 ? 'market-comparison__genevin' : ''}
                        >
                          <ComparisonValue value={value} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="market-comparison__note">
              Competitor prices and feature availability are shown for comparison purposes
              and may vary by product, package, and region.
            </p>
          </section>
        </div>
      </section>

      <section className="home-pricing-section pricing-page-hero">
        <div className="container-x">
          <header className="home-pricing-heading">
            <h2 className="home-pricing-title">
              <span className="home-pricing-title__blue">Why pay more</span>{' '}
              <span className="home-pricing-title__navy">for the same</span>{' '}
              <span className="home-pricing-title__gold">vehicle history report?</span>
            </h2>

            <p className="home-pricing-kicker">Report pricing</p>

            <p className="home-pricing-subtitle">
              Clear pricing, electronic delivery, and customer support are provided with
              every order.
            </p>
          </header>

          <div className="home-pricing-card-wrap">
            <PricingCard />
          </div>
        </div>
      </section>
    </>
  )
}

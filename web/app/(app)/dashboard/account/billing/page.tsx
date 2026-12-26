import LicensePlanCard from '../../(components)/billing/license-plan-card'

// DuckPay Plan & Licensing: Free/Pro tier, DP-LIVE-* activation, merchant API key.
export default function BillingPage() {
  return (
    <div className='max-w-2xl'>
      <LicensePlanCard />
    </div>
  )
}

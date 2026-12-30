import LicensePlanCard from '../(components)/billing/license-plan-card'
import DeviceList from '../(components)/devices/device-list'

export default function UsagePage() {
  return (
    <div className='flex-1 space-y-6 p-4 sm:p-6 md:p-8'>
      <div className='max-w-3xl'>
        <LicensePlanCard />
      </div>
      <DeviceList />
    </div>
  )
}

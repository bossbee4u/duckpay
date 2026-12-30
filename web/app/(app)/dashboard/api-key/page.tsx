import StoreApiKeyCard from '../(components)/webhooks/store-api-key-card'
import WebhooksSection from '../(components)/webhooks/webhooks-section'

// API page: read-only Store API key section above optional webhooks section.
export default function ApiKeyPage() {
  return (
    <div className='space-y-10'>
      <StoreApiKeyCard />
      <div className='border-t border-border pt-10'>
        <WebhooksSection />
      </div>
    </div>
  )
}

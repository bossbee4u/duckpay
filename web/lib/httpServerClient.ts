import axios from 'axios'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { Session } from 'next-auth'
import { Brand } from '@/config/brand'

const PUBLIC_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/google-login',
])

// Create a base URL that works in Docker container network if running in a container
// or falls back to the public URL if not in a container
const getServerSideBaseUrl = () => {
  // When running server-side in Docker, use the service name from docker-compose
  if (process.env.CONTAINER_RUNTIME === 'docker') {
    console.log('Running in Docker container')
    return 'http://textbee-api:3001/api/v1'
  }
  // Otherwise use the configured public API URL
  return process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`
}

export const httpServerClient = axios.create({
  baseURL: getServerSideBaseUrl(),
})

httpServerClient.interceptors.request.use(async (config) => {
  const urlPath = (config.url || '').split('?')[0]
  if (PUBLIC_AUTH_PATHS.has(urlPath)) {
    return config
  }
  try {
    const session: Session | null = await getServerSession(authOptions as any)
    if (session?.user?.accessToken) {
      config.headers.Authorization = `Bearer ${session.user.accessToken}`
    }
  } catch {
    // Unauthenticated server context; proceed without Authorization header
  }
  return config
})

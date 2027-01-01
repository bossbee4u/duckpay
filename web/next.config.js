const { execSync } = require('node:child_process')
const { PHASE_PRODUCTION_BUILD } = require('next/constants')

// The id of this build, which open dashboard tabs compare with /version.
// Vercel's deployment id, else the commit plus the build time (a rebuild of
// the same commit is a new build). Empty when neither exists, and then the
// app never checks.
// Replicas built separately should set NEXT_PUBLIC_BUILD_ID themselves, so
// they share one id (a value already set is kept).
function readBuildId() {
  if (process.env.VERCEL_DEPLOYMENT_ID) return process.env.VERCEL_DEPLOYMENT_ID
  let commit = process.env.VERCEL_GIT_COMMIT_SHA
  if (!commit) {
    try {
      commit = execSync('git rev-parse HEAD', {
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim()
    } catch {
      commit = ''
    }
  }
  return commit ? `${commit.slice(0, 12)}.${Date.now().toString(36)}` : ''
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',

  // No other site may show a page inside a frame. The phone sign-in page
  // shows a code, so no referrer leaves it either; its entry comes last, so
  // its own values win where both entries set the same header.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        ],
      },
      {
        source: '/link-device',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        ],
      },
    ]
  },

  async redirects() {
    return [
      {
        source: '/android',
        destination: '/#download',
        permanent: false,
      },
      {
        source: '/download',
        destination: '/#download',
        permanent: false,
      },
      {
        source: '/docs',
        destination: '/docs/quickstart',
        permanent: false,
      },
      {
        source: '/privacy',
        destination: '/privacy-policy',
        permanent: false,
      },
      {
        source: '/terms',
        destination: '/terms-of-service',
        permanent: false,
      },
      {
        source: '/dashboard/webhooks',
        destination: '/dashboard/settings/webhooks',
        permanent: false,
      },
      {
        source: '/dashboard/api-key',
        destination: '/dashboard/settings/api-keys',
        permanent: false,
      },
      {
        source: '/dashboard/store-checkout',
        destination: '/dashboard/settings',
        permanent: false,
      },
    ]
  },
}

module.exports = (phase) => {
  // Only a production build gets an id, so `next dev` never checks. Kept in
  // process.env so every build worker that loads this file bakes the same id.
  if (phase !== PHASE_PRODUCTION_BUILD) return nextConfig
  process.env.NEXT_PUBLIC_BUILD_ID ??= readBuildId()
  return {
    ...nextConfig,
    env: { NEXT_PUBLIC_BUILD_ID: process.env.NEXT_PUBLIC_BUILD_ID },
  }
}

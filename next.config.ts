import type { NextConfig } from 'next'

export default {
  poweredByHeader: false,
  // No other site may show ours inside a frame.
  headers: async () => [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'" }] }],
} satisfies NextConfig

const DUPLICATE_GLOBAL_ERROR_RE =
  /("global-error":\[[^\]]+\],)((?:(?:"[^"]+"|[A-Za-z_$][\w$]*):\[[^\]]+\],)*)\1/g

class DedupeGlobalErrorKeyPlugin {
  constructor(webpack) {
    this.webpack = webpack
  }

  apply(compiler) {
    const { Compilation, sources } = this.webpack
    compiler.hooks.thisCompilation.tap('DedupeGlobalErrorKeyPlugin', (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: 'DedupeGlobalErrorKeyPlugin',
          stage: Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE,
        },
        (assets) => {
          for (const [name, asset] of Object.entries(assets)) {
            if (!/(?:^|\/)app\/.*\.js$/.test(name)) continue
            const source = asset.source().toString()
            if (!source.includes('"global-error":[')) continue
            const deduped = source.replace(DUPLICATE_GLOBAL_ERROR_RE, '$1$2')
            if (deduped !== source) {
              compilation.updateAsset(name, new sources.RawSource(deduped))
            }
          }
        },
      )
    })
  }
}

/** @type {import('next').NextConfig} */
const baseConfig = {
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/embed/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: 'frame-ancestors *',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
    ]
  },
  experimental: {
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-slot',
    ],
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: '**.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: 'flagcdn.com',
      },
      {
        protocol: 'https',
        hostname: 'pbs.twimg.com',
      },
      {
        protocol: 'https',
        hostname: 'static-cdn.jtvnw.net',
      },
      {
        protocol: 'https',
        hostname: '**.mzstatic.com',
      },
    ],
  },
}

export default function createNextConfig(phase) {
  if (phase === 'phase-production-build') {
    return {
      ...baseConfig,
      webpack(config, { isServer, webpack }) {
        if (isServer) {
          config.plugins.push(new DedupeGlobalErrorKeyPlugin(webpack))
        }
        return config
      },
    }
  }
  return baseConfig
}

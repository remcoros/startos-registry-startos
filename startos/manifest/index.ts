import { setupManifest } from '@start9labs/start-sdk'
import { long, short } from './i18n'

export const manifest = setupManifest({
  id: 'startos-registry',
  title: 'StartOS Registry',
  license: 'MIT',
  packageRepo: 'https://github.com/Start9Labs/startos-registry-startos/',
  upstreamRepo:
    'https://github.com/Start9Labs/start-technologies/tree/master/projects/start-registry/',
  marketingUrl: 'https://github.com/Start9Labs/start-technologies/',
  donationUrl: 'https://donate.start9.com/',
  description: { short, long },
  volumes: ['config', 'main'],
  images: {
    'startos-registry': {
      source: {
        dockerTag:
          'ghcr.io/start9labs/startos-registry@sha256:7261e3d1508a2a607aa5d546805574ef224b1711a6f9ee1d4c46ef5d28d28a71',
      },
      arch: ['x86_64', 'aarch64'],
    },
    'startos-registry-brochure': {
      source: {
        dockerBuild: {
          dockerfile: './brochure/Dockerfile',
          workdir: '.',
        },
      },
      arch: ['x86_64', 'aarch64'],
    },
  },
  dependencies: {},
})

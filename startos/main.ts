import { socksHostId, socksPort } from 'tor-startos/startos/utils'
import { brochureConfigJson } from './fileModels/config.json'
import { configYaml } from './fileModels/config.yaml'
import { i18n } from './i18n'
import { sdk } from './sdk'
import { apiPort, brochurePort, mountpoint } from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  console.info(i18n('Starting StartOS Registry!'))

  // start-registryd's outbound Tor SOCKS proxy over the bridge. The bridge
  // address only changes on tor install/uninstall/port-change, and the 9050
  // fallback keeps it constant while tor is absent, so this .const() never
  // restarts the registry on tor churn. A dead proxy just connection-refuses,
  // which the registry tolerates.
  const torProxy = await sdk.host
    .getBridgeAddress(effects, {
      packageId: 'tor',
      hostId: socksHostId,
      internalPort: socksPort,
      fallbackPort: socksPort,
    })
    .const()
  // start-registryd parses tor-proxy as a URL; the bridge address is bare host:port.
  await configYaml.merge(effects, { 'tor-proxy': `socks5h://${torProxy}` })
  await configYaml.read((c) => c).const(effects)

  const brochureConfig = await brochureConfigJson.read().const(effects)
  const brochureConfigEnv = JSON.stringify({
    marketplace: {
      default:
        brochureConfig?.marketplace.default ||
        brochureConfig?.marketplace.custom ||
        '',
      registries: brochureConfig?.marketplace.registries || {},
    },
  })

  return sdk.Daemons.of(effects)
    .addDaemon('primary', {
      subcontainer: sdk.SubContainer.of(
        effects,
        { imageId: 'startos-registry', sharedRun: true },
        sdk.Mounts.of()
          .mountVolume({
            volumeId: 'main',
            subpath: null,
            mountpoint,
            readonly: false,
          })
          .mountVolume({
            volumeId: 'config',
            subpath: '/config.yaml',
            mountpoint: '/etc/startos/config.yaml',
            readonly: false,
            type: 'file',
          }),
        'startos-registry-sub',
      ),
      exec: { command: ['start-registryd'] },
      ready: {
        display: i18n('Web API'),
        fn: () =>
          sdk.healthCheck.checkPortListening(effects, apiPort, {
            successMessage: i18n('The web API is ready'),
            errorMessage: i18n('The API is unreachable'),
          }),
      },
      requires: [],
    })
    .addDaemon('brochure', {
      subcontainer: sdk.SubContainer.of(
        effects,
        { imageId: 'startos-registry-brochure' },
        null,
        'startos-registry-brochure-sub',
      ),
      exec: {
        command: ['/usr/local/bin/start-brochure'],
        env: {
          BROCHURE_CONFIG_JSON: brochureConfigEnv,
        },
      },
      ready: {
        display: i18n('Registry Browser'),
        fn: () =>
          sdk.healthCheck.checkPortListening(effects, brochurePort, {
            successMessage: i18n('The registry browser is ready'),
            errorMessage: i18n('The registry browser is unreachable'),
          }),
      },
      requires: ['primary'],
    })
})

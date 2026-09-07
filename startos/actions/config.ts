import { i18n } from '../i18n'
import { apiHostId, apiInterfaceId } from '../interfaces'
import { sdk } from '../sdk'
import { brochureConfigJson } from '../fileModels/config.json'
import { T } from '@start9labs/start-sdk'

const { InputSpec, Value } = sdk

export const inputSpec = InputSpec.of({
  name: Value.text({
    name: i18n('Registry Name'),
    default: null,
    required: true,
    maxLength: 32,
  }),
  icon: Value.text({
    name: i18n('Registry Icon'),
    default: null,
    required: false,
    placeholder: 'data:image/png;base64,abc123',
    patterns: [
      {
        regex: '^(data:image/[a-z-]+;base64,[a-zA-Z0-9+/]*={0,2}|https?://.+)$',
        description: i18n(
          'Must be a valid data URL or http(s) URL (e.g. data:image/png;base64,abc123... or https://example.com/icon.png)',
        ),
      },
    ],
  }),
  defaultRegistryUrl: Value.dynamicSelect(async ({ effects }) => {
    const brochureConfig = await brochureConfigJson.read().once()
    const selectedUrl =
      brochureConfig?.marketplace.default ||
      brochureConfig?.marketplace.custom ||
      ''
    const urls = await getAvailableMainRegistryUrls(effects)
    const values = Object.fromEntries(urls.map((url) => [url, url]))

    if (selectedUrl && !values[selectedUrl]) {
      values[selectedUrl] = selectedUrl
    }

    if (!Object.keys(values).length) {
      values[''] = i18n('No public domain or plugin URL is available')
    }

    return {
      name: i18n('Default Registry URL'),
      description: i18n(
        'The URL shown as the default registry in the registry browser.',
      ),
      warning: i18n('Changing this URL restarts the service.'),
      values,
      default: selectedUrl || urls[0] || '',
      disabled: urls.length
        ? false
        : i18n('Add a public domain or plugin URL before choosing this.'),
    }
  }),
  // @TODO
  // categories: Value.list(List.text({ name: 'Categories' }, { maxLength: 32 })),
})

export const config = sdk.Action.withInput(
  // id
  'config',

  // metadata
  async ({ effects }) => ({
    name: i18n('Configure Registry'),
    description: i18n('Set the name, icon, and default URL of your registry'),
    warning: null,
    allowedStatuses: 'only-running',
    group: null,
    visibility: 'enabled',
  }),

  // form input specification
  inputSpec,

  // optionally pre-fill the input form
  async ({ effects }) => ({
    ...(await sdk.SubContainer.withTemp<{
      name: string
      icon: string | null
      // @TODO
      // categories: Record<string, { name: string }>
    }>(
      effects,
      { imageId: 'startos-registry', sharedRun: true },
      null,
      'get-info',
      async (sub) =>
        JSON.parse(
          (await sub.execFail(['start-registry', 'info', '--format=json']))
            .stdout as string,
        ),
    )),
    defaultRegistryUrl: await getSavedDefaultRegistryUrl(),
  }),

  // the execution function
  async ({ effects, input: { name, icon, defaultRegistryUrl } }) => {
    await sdk.SubContainer.withTemp(
      effects,
      { imageId: 'startos-registry', sharedRun: true },
      null,
      'set-info',
      async (sub) => {
        await sub.execFail(['start-registry', 'info', 'set-name', name])
        if (icon) {
          await sub.execFail(['start-registry', 'info', 'set-icon', icon])
        }
      },
    )

    const previous = await brochureConfigJson.read().once()
    await brochureConfigJson.write(effects, {
      ...previous,
      marketplace: {
        ...previous?.marketplace,
        default: defaultRegistryUrl,
        registries: {
          [name]: defaultRegistryUrl,
        },
        custom: undefined,
      },
    })
  },
)

async function getSavedDefaultRegistryUrl() {
  const brochureConfig = await brochureConfigJson.read().once()
  return (
    brochureConfig?.marketplace.default ||
    brochureConfig?.marketplace.custom ||
    undefined
  )
}

async function getAvailableMainRegistryUrls(effects: T.Effects) {
  const urls =
    (await sdk.host
      .getOwn(effects, apiHostId, (host) => {
        const iface =
          host &&
          Object.values(host.bindings)
            .flatMap((binding) => Object.values(binding.interfaces))
            .find((candidate) => candidate.id === apiInterfaceId)

        return (
          iface?.addressInfo
            .matchesAny([
              { kind: 'domain', visibility: 'public' },
              { kind: 'plugin' },
            ])
            .format()
            .sort() ?? []
        )
      })
      .const()) || []

  return Array.from(new Set(urls))
}

import { i18n } from './i18n'
import { sdk } from './sdk'
import { brochurePort } from './utils'

// Host id (the sdk.MultiHost.of group) — distinct from the interface id exported on it.
export const apiHostId = 'api-multi'
export const apiInterfaceId = 'api'

export const setInterfaces = sdk.setupInterfaces(async ({ effects }) => {
  const apiMulti = sdk.MultiHost.of(effects, apiHostId)
  const apiMultiOrigin = await apiMulti.bindPort(brochurePort, {
    protocol: 'http',
  })
  const api = sdk.createInterface(effects, {
    name: i18n('Registry Browser'),
    id: apiInterfaceId,
    description: i18n('Browse packages from your custom registry.'),
    type: 'ui',
    masked: false,
    schemeOverride: null,
    username: null,
    path: '',
    query: {},
  })

  const apiReceipt = await apiMultiOrigin.export([api])

  return [apiReceipt]
})

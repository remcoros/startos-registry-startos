import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

const shape = z.looseObject({
  marketplace: z
    .looseObject({
      default: z.string().catch(''),
      registries: z.record(z.string(), z.string()).catch({}),
      custom: z.string().optional().catch(undefined),
    })
    .catch({ default: '', registries: {} }),
})

export const brochureConfigJson = FileHelper.json(
  { base: sdk.volumes.config, subpath: './config.json' },
  shape,
)

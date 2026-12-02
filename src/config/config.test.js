import { afterEach, describe, expect, test, vi } from 'vitest'

const configWithoutNodeEnv = async () => {
  vi.resetModules()
  vi.stubEnv('NODE_ENV', undefined)
  const { config } = await import('./config.js')
  return config
}

describe('#config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  test('Should serve the built client assets when NODE_ENV says nothing, as it says nothing in CDP', async () => {
    const config = await configWithoutNodeEnv()

    expect(config.get('assets.viteDevServer')).toBe(false)
  })
})

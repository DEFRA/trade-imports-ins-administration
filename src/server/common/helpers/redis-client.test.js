import { vi } from 'vitest'

import { Cluster, Redis } from 'ioredis'

import { config } from '#/config/config.js'
import { buildRedisClient } from './redis-client.js'
import {
  ECS_PLATFORM_FIELDS,
  recordEcsLogLines
} from '#/test-helpers/ecs-log-lines.js'

vi.mock('ioredis', () => ({
  ...vi.importActual('ioredis'),
  Cluster: vi.fn(function () {
    return { on: () => ({}) }
  }),
  Redis: vi.fn(function () {
    return { on: () => ({}) }
  })
}))

describe('#buildRedisClient', () => {
  describe('When Redis Single InstanceCache is requested', () => {
    beforeEach(() => {
      buildRedisClient(config.get('redis'))
    })

    test('Should instantiate a single Redis client', () => {
      expect(Redis).toHaveBeenCalledWith({
        db: 0,
        enableReadyCheck: false,
        host: '127.0.0.1',
        keyPrefix: 'trade-imports-ins-administration:',
        port: 6379
      })
    })
  })

  describe('When a Redis Cluster is requested', () => {
    beforeEach(() => {
      buildRedisClient({
        ...config.get('redis'),
        useSingleInstanceCache: false,
        useTLS: true,
        username: 'user',
        password: 'pass'
      })
    })

    test('Should instantiate a Redis Cluster client', () => {
      expect(Cluster).toHaveBeenCalledWith(
        [{ host: '127.0.0.1', port: 6379 }],
        {
          dnsLookup: expect.any(Function),
          keyPrefix: 'trade-imports-ins-administration:',
          redisOptions: {
            db: 0,
            enableReadyCheck: false,
            password: 'pass',
            tls: {},
            username: 'user'
          },
          slotsRefreshTimeout: 10000
        }
      )
    })
  })
})

describe('#buildRedisClient logging', () => {
  const ecsLog = recordEcsLogLines()

  test('Should log a connection error as one error line carrying the error', () => {
    const handlers = {}
    Redis.mockImplementationOnce(function () {
      return {
        on: (event, handler) => {
          handlers[event] = handler
          return {}
        }
      }
    })
    buildRedisClient(config.get('redis'))

    handlers.error(new Error('connect ECONNREFUSED 127.0.0.1:6379'))

    expect(ecsLog.lines()).toEqual([
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'error',
        message: 'Redis connection error',
        error: {
          type: 'Error',
          message: 'connect ECONNREFUSED 127.0.0.1:6379',
          stack_trace: expect.stringMatching(/^Error: connect ECONNREFUSED/)
        }
      }
    ])
  })
})

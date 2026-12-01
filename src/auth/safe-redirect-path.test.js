import { describe, expect, test } from 'vitest'
import { safeRedirectPath } from './safe-redirect-path.js'

describe('#safeRedirectPath', () => {
  test('Should keep a path on this host', () => {
    expect(safeRedirectPath('/animals/notifications?page=2')).toBe(
      '/animals/notifications?page=2'
    )
  })

  test('Should send an absolute URL to the dashboard', () => {
    expect(safeRedirectPath('https://evil.example.com')).toBe('/')
  })

  test('Should send a protocol-relative URL to the dashboard', () => {
    expect(safeRedirectPath('//evil.example.com')).toBe('/')
  })

  test('Should send a missing redirect to the dashboard', () => {
    expect(safeRedirectPath(undefined)).toBe('/')
  })
})

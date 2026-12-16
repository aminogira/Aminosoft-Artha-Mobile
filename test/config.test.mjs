import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCapacitorConfig, validateOrigin } from '../src/config.mjs'

test('accepts hosted HTTPS production origins and appends /merchant-login/', () => {
  const cfg = buildCapacitorConfig('https://artha.aminosoftglobal.com')
  assert.equal(cfg.appId, 'com.aminosoft.artha.mobile')
  assert.equal(cfg.server.url, 'https://artha.aminosoftglobal.com/merchant-login/')
  assert.equal(cfg.server.cleartext, false)
  assert.deepEqual(cfg.server.allowNavigation, ['artha.aminosoftglobal.com'])
})

test('rejects insecure, loopback, credentialed, or path-bearing production origins', () => {
  for (const bad of [
    '',
    'http://artha.aminosoftglobal.com',
    'https://localhost',
    'https://user:pass@artha.aminosoftglobal.com',
    'https://artha.aminosoftglobal.com/merchant-login/',
    'https://artha.aminosoftglobal.com?x=1',
    'https://artha.aminosoftglobal.com#frag',
    'javascript:alert(1)'
  ]) {
    assert.throws(() => validateOrigin(bad), `Expected rejection for ${bad}`)
  }
})

test('allows loopback and Android emulator host only in explicit dev mode', () => {
  const cfg = buildCapacitorConfig('http://10.0.2.2:5173', { allowDevHttp: true })
  assert.equal(cfg.server.url, 'http://10.0.2.2:5173/merchant-login/')
  assert.equal(cfg.server.cleartext, true)
  assert.throws(() => validateOrigin('http://example.com:5173', { allowDevHttp: true }))
  assert.throws(() => validateOrigin('http://10.0.2.2.573', { allowDevHttp: true }), /colon ":"/)
  assert.throws(() => validateOrigin('http://10.0.2.2.5173', { allowDevHttp: true }), /colon ":"/)
})

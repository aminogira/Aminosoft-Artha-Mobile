const DEV_LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '10.0.2.2'])

export function validateOrigin(rawValue, { allowDevHttp = false } = {}) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    throw new Error('Origin is required.')
  }
  let parsed
  try {
    parsed = new URL(rawValue.trim())
  } catch {
    throw new Error('Origin must be a valid URL.')
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Origin must not include credentials, query parameters, or fragments.')
  }
  if (parsed.pathname && parsed.pathname !== '/') {
    throw new Error('Origin must not include a path; /merchant-login/ is appended automatically.')
  }

  const host = parsed.hostname.toLowerCase()
  if (parsed.protocol === 'https:') {
    if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
      throw new Error('Production origin must be a hosted HTTPS domain.')
    }
    return parsed.origin
  }

  if (allowDevHttp && parsed.protocol === 'http:' && DEV_LOOPBACK_HOSTS.has(host)) {
    return parsed.origin
  }

  throw new Error(allowDevHttp
    ? 'Development origin must use HTTPS or http://localhost, http://127.0.0.1, or http://10.0.2.2.'
    : 'Production origin must use HTTPS.')
}

export function buildCapacitorConfig(rawOrigin, { allowDevHttp = false } = {}) {
  const origin = validateOrigin(rawOrigin, { allowDevHttp })
  const parsed = new URL(origin)
  return {
    appId: 'com.aminosoft.artha.mobile',
    appName: 'Artha Mobile',
    webDir: 'www',
    server: {
      url: `${origin}/merchant-login/`,
      cleartext: parsed.protocol === 'http:',
      androidScheme: parsed.protocol === 'http:' ? 'http' : 'https',
      allowNavigation: [parsed.hostname],
      errorPath: 'index.html'
    },
    android: {
      allowMixedContent: false,
      captureInput: false,
      webContentsDebuggingEnabled: allowDevHttp
    }
  }
}

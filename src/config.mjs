const DEV_LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '10.0.2.2'])
const MALFORMED_DOT_PORT_URL = /^(https?:\/\/)(\d{1,3}(?:\.\d{1,3}){3})\.(\d{2,5})(?:\/.*)?$/i

export function validateOrigin(rawValue, { allowDevHttp = false } = {}) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    throw new Error('Origin is required.')
  }
  const trimmed = rawValue.trim()
  const dotPortMatch = MALFORMED_DOT_PORT_URL.exec(trimmed)
  if (dotPortMatch) {
    throw new Error(`Malformed host "${dotPortMatch[2]}.${dotPortMatch[3]}": use a colon ":" before the port (e.g., ${dotPortMatch[1]}${dotPortMatch[2]}:${dotPortMatch[3]}).`)
  }
  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Origin must be a valid URL (e.g., http://10.0.2.2:5173 or https://artha.aminosoftglobal.com).')
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Origin must not include credentials, query parameters, or fragments.')
  }
  if (parsed.pathname && parsed.pathname !== '/') {
    throw new Error('Origin must not include a path; /merchant-login/ is appended automatically.')
  }

  const host = parsed.hostname.toLowerCase()
  if (parsed.port) {
    const portNum = Number(parsed.port)
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      throw new Error(`Invalid port "${parsed.port}".`)
    }
  }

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
    ? 'Development origin must use HTTPS or http://localhost:<port>, http://127.0.0.1:<port>, or http://10.0.2.2:<port>.'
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

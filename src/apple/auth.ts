/**
 * App Store Connect JWT generation using Web Crypto API.
 *
 * Generates ES256 (ECDSA P-256 + SHA-256) signed JWTs for authenticating
 * with the App Store Connect API.
 */

export interface AppStoreAuthConfig {
  issuerId: string
  keyId: string
  privateKey: string
}

/**
 * Base64url-encode a buffer (Uint8Array or ArrayBuffer).
 * RFC 7515 compatible — no padding, URL-safe alphabet.
 */
export function base64UrlEncode(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Import a PEM-encoded ECDSA P-256 private key for use with Web Crypto.
 */
async function importPrivateKey(pem: string): Promise<CryptoKey> {
  // Strip PEM headers and whitespace
  const pemBody = pem
    .replace(/-----BEGIN (?:EC )?PRIVATE KEY-----/g, '')
    .replace(/-----END (?:EC )?PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '')

  const binaryStr = atob(pemBody)
  const bytes = new Uint8Array(binaryStr.length)
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i)
  }

  return crypto.subtle.importKey(
    'pkcs8',
    bytes.buffer,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  )
}

/**
 * Generate a signed JWT for App Store Connect API authentication.
 *
 * @param config - Authentication configuration containing issuerId, keyId, and PEM private key
 * @returns Signed JWT string (header.payload.signature)
 */
export async function generateAppStoreJWT(config: AppStoreAuthConfig): Promise<string> {
  const { issuerId, keyId, privateKey } = config

  const now = Math.floor(Date.now() / 1000)

  // JWT Header
  const header = {
    alg: 'ES256',
    kid: keyId,
    typ: 'JWT',
  }

  // JWT Payload
  const payload = {
    iss: issuerId,
    iat: now,
    exp: now + 1200, // 20 minutes
    aud: 'appstoreconnect-v1',
  }

  const encodedHeader = base64UrlEncode(new TextEncoder().encode(JSON.stringify(header)))
  const encodedPayload = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)))

  const signingInput = `${encodedHeader}.${encodedPayload}`

  // Import key and sign
  const cryptoKey = await importPrivateKey(privateKey)
  const signatureBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    cryptoKey,
    new TextEncoder().encode(signingInput)
  )

  const encodedSignature = base64UrlEncode(signatureBuffer)

  return `${signingInput}.${encodedSignature}`
}

import { describe, it, expect } from 'vitest'
import { base64UrlEncode, generateAppStoreJWT } from '../src/apple/auth.js'
import { getAppleDisplayType, normalizeAppleLocale } from '../src/apple/screenshots.js'
import { getGoogleImageType, normalizeGoogleLocale } from '../src/google/screenshots.js'

describe('base64UrlEncode', () => {
  it('encodes an empty buffer', () => {
    expect(base64UrlEncode(new Uint8Array([]))).toBe('')
  })

  it('encodes simple ASCII data', () => {
    const data = new TextEncoder().encode('Hello, World!')
    const encoded = base64UrlEncode(data)
    expect(encoded).toBe('SGVsbG8sIFdvcmxkIQ')
    // Should not contain standard base64 chars that are not URL-safe
    expect(encoded).not.toContain('+')
    expect(encoded).not.toContain('/')
    expect(encoded).not.toContain('=')
  })

  it('encodes binary data with URL-safe characters', () => {
    // Bytes that would produce + / = in standard base64
    const data = new Uint8Array([251, 255, 254, 63, 62])
    const encoded = base64UrlEncode(data)
    expect(encoded).not.toContain('+')
    expect(encoded).not.toContain('/')
    expect(encoded).not.toContain('=')
  })

  it('accepts ArrayBuffer input', () => {
    const buf = new TextEncoder().encode('test').buffer
    const encoded = base64UrlEncode(buf)
    expect(encoded).toBe('dGVzdA')
  })
})

describe('generateAppStoreJWT', () => {
  it('generates a JWT with three dot-separated parts', async () => {
    // Generate a test ECDSA P-256 key pair
    const keyPair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    )

    const exported = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)
    const pem = arrayBufferToPem(exported, 'PRIVATE KEY')

    const jwt = await generateAppStoreJWT({
      issuerId: 'test-issuer-id',
      keyId: 'TEST_KEY_123',
      privateKey: pem,
    })

    // JWT should have three parts
    const parts = jwt.split('.')
    expect(parts).toHaveLength(3)

    // Decode and verify header
    const header = JSON.parse(atob(parts[0].replace(/-/g, '+').replace(/_/g, '/')))
    expect(header.alg).toBe('ES256')
    expect(header.kid).toBe('TEST_KEY_123')
    expect(header.typ).toBe('JWT')

    // Decode and verify payload
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
    expect(payload.iss).toBe('test-issuer-id')
    expect(payload.aud).toBe('appstoreconnect-v1')
    expect(payload.exp).toBe(payload.iat + 1200)
    expect(typeof payload.iat).toBe('number')
  })

  it('produces a verifiable signature', async () => {
    const keyPair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    )

    const exported = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)
    const pem = arrayBufferToPem(exported, 'PRIVATE KEY')

    const jwt = await generateAppStoreJWT({
      issuerId: 'test-issuer',
      keyId: 'KEY1',
      privateKey: pem,
    })

    const parts = jwt.split('.')
    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    const signature = base64UrlDecode(parts[2])

    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      keyPair.publicKey,
      signature,
      signingInput
    )

    expect(valid).toBe(true)
  })
})

describe('Apple display type mapping', () => {
  it('maps iPhone 16 Pro Max to APP_IPHONE_67', () => {
    expect(getAppleDisplayType('iPhone 16 Pro Max')).toBe('APP_IPHONE_67')
  })

  it('maps iPhone 15 Pro Max to APP_IPHONE_67', () => {
    expect(getAppleDisplayType('iPhone 15 Pro Max')).toBe('APP_IPHONE_67')
  })

  it('maps iPhone XS Max to APP_IPHONE_65', () => {
    expect(getAppleDisplayType('iPhone XS Max')).toBe('APP_IPHONE_65')
  })

  it('maps iPhone 14 to APP_IPHONE_61', () => {
    expect(getAppleDisplayType('iPhone 14')).toBe('APP_IPHONE_61')
  })

  it('maps iPhone X to APP_IPHONE_58', () => {
    expect(getAppleDisplayType('iPhone X')).toBe('APP_IPHONE_58')
  })

  it('maps iPhone 8 Plus to APP_IPHONE_55', () => {
    expect(getAppleDisplayType('iPhone 8 Plus')).toBe('APP_IPHONE_55')
  })

  it('maps iPhone SE to APP_IPHONE_47', () => {
    expect(getAppleDisplayType('iPhone SE')).toBe('APP_IPHONE_47')
  })

  it('maps iPad Pro 12.9 to APP_IPAD_PRO_3GEN_129', () => {
    expect(getAppleDisplayType('iPad Pro 12.9')).toBe('APP_IPAD_PRO_3GEN_129')
  })

  it('maps iPad Pro 13 to APP_IPAD_PRO_3GEN_129', () => {
    expect(getAppleDisplayType('iPad Pro 13')).toBe('APP_IPAD_PRO_3GEN_129')
  })

  it('maps iPad Pro 11 to APP_IPAD_PRO_3GEN_11', () => {
    expect(getAppleDisplayType('iPad Pro 11')).toBe('APP_IPAD_PRO_3GEN_11')
  })

  it('maps iPad Air to APP_IPAD_105', () => {
    expect(getAppleDisplayType('iPad Air')).toBe('APP_IPAD_105')
  })

  it('maps iPad mini to APP_IPAD_97', () => {
    expect(getAppleDisplayType('iPad mini')).toBe('APP_IPAD_97')
  })

  it('returns null for unknown devices', () => {
    expect(getAppleDisplayType('Samsung Galaxy S24')).toBeNull()
  })

  it('is case-insensitive', () => {
    expect(getAppleDisplayType('IPHONE 16 PRO MAX')).toBe('APP_IPHONE_67')
  })
})

describe('Google image type mapping', () => {
  it('maps phone devices to phoneScreenshots', () => {
    expect(getGoogleImageType('Pixel 8 Pro')).toBe('phoneScreenshots')
    expect(getGoogleImageType('iPhone 15')).toBe('phoneScreenshots')
  })

  it('maps tablet devices to tenInchScreenshots', () => {
    expect(getGoogleImageType('Pixel Tablet')).toBe('tenInchScreenshots')
    expect(getGoogleImageType('iPad Pro')).toBe('tenInchScreenshots')
  })

  it('maps 7-inch tablets to sevenInchScreenshots', () => {
    expect(getGoogleImageType('Tablet 7 inch')).toBe('sevenInchScreenshots')
    expect(getGoogleImageType('Tab mini')).toBe('sevenInchScreenshots')
  })

  it('maps TV devices to tvScreenshots', () => {
    expect(getGoogleImageType('Android TV')).toBe('tvScreenshots')
  })

  it('maps wear devices to wearScreenshots', () => {
    expect(getGoogleImageType('Pixel Watch')).toBe('wearScreenshots')
    expect(getGoogleImageType('Wear OS Device')).toBe('wearScreenshots')
  })

  it('defaults unknown devices to phoneScreenshots', () => {
    expect(getGoogleImageType('Some Unknown Device')).toBe('phoneScreenshots')
  })
})

describe('Apple locale normalization', () => {
  it('normalizes zh-CN to zh-Hans', () => {
    expect(normalizeAppleLocale('zh-CN')).toBe('zh-Hans')
  })

  it('normalizes zh-TW to zh-Hant', () => {
    expect(normalizeAppleLocale('zh-TW')).toBe('zh-Hant')
  })

  it('normalizes zh-Hans (case-insensitive)', () => {
    expect(normalizeAppleLocale('zh-hans')).toBe('zh-Hans')
  })

  it('normalizes pt-BR', () => {
    expect(normalizeAppleLocale('pt-br')).toBe('pt-BR')
  })

  it('passes through unknown locales', () => {
    expect(normalizeAppleLocale('sv')).toBe('sv')
  })

  it('normalizes ja-JP to ja', () => {
    expect(normalizeAppleLocale('ja-JP')).toBe('ja')
  })
})

describe('Google locale normalization', () => {
  it('normalizes zh-Hans to zh-CN', () => {
    expect(normalizeGoogleLocale('zh-Hans')).toBe('zh-CN')
  })

  it('normalizes zh-Hant to zh-TW', () => {
    expect(normalizeGoogleLocale('zh-Hant')).toBe('zh-TW')
  })

  it('normalizes es-MX to es-419', () => {
    expect(normalizeGoogleLocale('es-MX')).toBe('es-419')
  })

  it('passes through unknown locales', () => {
    expect(normalizeGoogleLocale('sv')).toBe('sv')
  })

  it('normalizes pt-BR', () => {
    expect(normalizeGoogleLocale('pt-br')).toBe('pt-BR')
  })
})

// --- Helpers ---

function arrayBufferToPem(buffer: ArrayBuffer, label: string): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  const base64 = btoa(binary)
  const lines = base64.match(/.{1,64}/g) ?? []
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

function base64UrlDecode(str: string): Uint8Array {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

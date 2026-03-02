import { createHash } from 'node:crypto'
import type { AppStoreClient } from './client.js'
import type { AppleDisplayType } from './types.js'
import type { ScreenshotUpload, UploadResult } from '../types.js'

/**
 * Map device names to App Store Connect screenshot display types.
 */
export function getAppleDisplayType(device: string): AppleDisplayType | null {
  const normalized = device.toLowerCase().trim()

  // iPhone mappings (by screen size / model generation)
  if (normalized.includes('iphone 16 pro max') || normalized.includes('iphone 15 pro max')) {
    return 'APP_IPHONE_67'
  }
  if (
    normalized.includes('iphone 16 pro') ||
    normalized.includes('iphone 16 plus') ||
    normalized.includes('iphone 15 pro') ||
    normalized.includes('iphone 15 plus') ||
    normalized.includes('iphone 14 pro max')
  ) {
    return 'APP_IPHONE_67'
  }
  if (
    normalized.includes('iphone 14 pro') ||
    normalized.includes('iphone 14 plus') ||
    normalized.includes('iphone 13 pro max') ||
    normalized.includes('iphone 12 pro max') ||
    normalized.includes('iphone 11 pro max') ||
    normalized.includes('iphone xs max')
  ) {
    return 'APP_IPHONE_65'
  }
  if (
    normalized.includes('iphone 16') ||
    normalized.includes('iphone 15') ||
    normalized.includes('iphone 14') ||
    normalized.includes('iphone 13') ||
    normalized.includes('iphone 12')
  ) {
    return 'APP_IPHONE_61'
  }
  if (
    normalized.includes('iphone 11 pro') ||
    normalized.includes('iphone xs') ||
    normalized.includes('iphone x')
  ) {
    return 'APP_IPHONE_58'
  }
  if (
    normalized.includes('iphone 8 plus') ||
    normalized.includes('iphone 7 plus') ||
    normalized.includes('iphone 6s plus') ||
    normalized.includes('iphone 6 plus')
  ) {
    return 'APP_IPHONE_55'
  }
  if (
    normalized.includes('iphone 8') ||
    normalized.includes('iphone 7') ||
    normalized.includes('iphone 6') ||
    normalized.includes('iphone se')
  ) {
    return 'APP_IPHONE_47'
  }

  // iPad mappings
  if (
    normalized.includes('ipad pro 12.9') ||
    normalized.includes('ipad pro 13') ||
    normalized.includes('ipad pro (12.9')
  ) {
    return 'APP_IPAD_PRO_3GEN_129'
  }
  if (
    normalized.includes('ipad pro 11') ||
    normalized.includes('ipad pro (11') ||
    normalized.includes('ipad air 13')
  ) {
    return 'APP_IPAD_PRO_3GEN_11'
  }
  if (normalized.includes('ipad air') || normalized.includes('ipad 10')) {
    return 'APP_IPAD_105'
  }
  if (normalized.includes('ipad mini') || normalized.includes('ipad 9')) {
    return 'APP_IPAD_97'
  }

  // Generic fallbacks
  if (normalized.includes('ipad')) {
    return 'APP_IPAD_PRO_3GEN_129'
  }
  if (normalized.includes('iphone')) {
    return 'APP_IPHONE_67'
  }

  return null
}

/**
 * Normalize locale codes for App Store Connect.
 * Apple uses BCP-47 style (e.g., zh-Hans) rather than POSIX (zh-CN).
 */
export function normalizeAppleLocale(locale: string): string {
  const map: Record<string, string> = {
    'zh-cn': 'zh-Hans',
    'zh-tw': 'zh-Hant',
    'zh-hans': 'zh-Hans',
    'zh-hant': 'zh-Hant',
    'pt-br': 'pt-BR',
    'es-mx': 'es-MX',
    'en-us': 'en-US',
    'en-gb': 'en-GB',
    'en-au': 'en-AU',
    'en-ca': 'en-CA',
    'fr-ca': 'fr-CA',
    'fr-fr': 'fr-FR',
    'de-de': 'de-DE',
    'ja-jp': 'ja',
    'ko-kr': 'ko',
  }

  const lower = locale.toLowerCase()
  return map[lower] ?? locale
}

/**
 * Upload screenshots for an app to App Store Connect.
 *
 * Flow:
 * 1. Find the app by bundle ID
 * 2. Get the editable version
 * 3. Get or create a localization for the target locale
 * 4. Create a screenshot set for each display type
 * 5. Reserve upload slots and PUT image data in chunks
 * 6. Commit each screenshot with its MD5 checksum
 */
export async function uploadScreenshots(
  client: AppStoreClient,
  options: {
    bundleId: string
    locale: string
    screenshots: ScreenshotUpload[]
  }
): Promise<UploadResult> {
  const { bundleId, locale, screenshots } = options
  const normalizedLocale = normalizeAppleLocale(locale)

  const result: UploadResult = { uploaded: 0, failed: 0, errors: [] }

  if (screenshots.length === 0) {
    return result
  }

  // 1. Find the app
  const app = await client.findApp(bundleId)
  if (!app) {
    result.errors.push(`App not found for bundle ID: ${bundleId}`)
    result.failed = screenshots.length
    return result
  }

  // 2. Get editable version
  const version = await client.getEditableVersion(app.id)
  if (!version) {
    result.errors.push('No editable App Store version found')
    result.failed = screenshots.length
    return result
  }

  // 3. Get or create localization
  const localizationId = await getOrCreateLocalization(client, version.id, normalizedLocale)

  // 4. Group screenshots by display type
  const byDisplayType = new Map<string, ScreenshotUpload[]>()
  for (const screenshot of screenshots) {
    const displayType = getAppleDisplayType(screenshot.device)
    if (!displayType) {
      result.errors.push(`Unknown device type: ${screenshot.device}`)
      result.failed++
      continue
    }
    const existing = byDisplayType.get(displayType) ?? []
    existing.push(screenshot)
    byDisplayType.set(displayType, existing)
  }

  // 5. Upload each group
  for (const [displayType, screenshotGroup] of byDisplayType) {
    const setId = await getOrCreateScreenshotSet(client, localizationId, displayType)

    for (const screenshot of screenshotGroup) {
      try {
        await uploadSingleScreenshot(client, setId, screenshot)
        result.uploaded++
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        result.errors.push(`Failed to upload ${screenshot.filename ?? 'screenshot'}: ${msg}`)
        result.failed++
      }
    }
  }

  return result
}

/**
 * Get an existing localization or create one for the given locale.
 */
async function getOrCreateLocalization(
  client: AppStoreClient,
  versionId: string,
  locale: string
): Promise<string> {
  // Check existing localizations
  const listResp = await client.request(
    `/appStoreVersions/${versionId}/appStoreVersionLocalizations`
  )
  if (!listResp.ok) {
    throw new Error(`Failed to list localizations: ${listResp.status}`)
  }

  const listBody = (await listResp.json()) as {
    data?: Array<{ id: string; attributes: { locale: string } }>
  }
  const existing = listBody.data?.find(
    (l) => l.attributes.locale === locale
  )

  if (existing) {
    return existing.id
  }

  // Create new localization
  const createResp = await client.request('/appStoreVersionLocalizations', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        type: 'appStoreVersionLocalizations',
        attributes: { locale },
        relationships: {
          appStoreVersion: {
            data: { type: 'appStoreVersions', id: versionId },
          },
        },
      },
    }),
  })

  if (!createResp.ok) {
    throw new Error(`Failed to create localization: ${createResp.status}`)
  }

  const createBody = (await createResp.json()) as { data: { id: string } }
  return createBody.data.id
}

/**
 * Get an existing screenshot set or create one for the given display type.
 */
async function getOrCreateScreenshotSet(
  client: AppStoreClient,
  localizationId: string,
  displayType: string
): Promise<string> {
  const listResp = await client.request(
    `/appStoreVersionLocalizations/${localizationId}/appScreenshotSets`
  )
  if (!listResp.ok) {
    throw new Error(`Failed to list screenshot sets: ${listResp.status}`)
  }

  const listBody = (await listResp.json()) as {
    data?: Array<{ id: string; attributes: { screenshotDisplayType: string } }>
  }
  const existing = listBody.data?.find(
    (s) => s.attributes.screenshotDisplayType === displayType
  )

  if (existing) {
    return existing.id
  }

  const createResp = await client.request('/appScreenshotSets', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        type: 'appScreenshotSets',
        attributes: { screenshotDisplayType: displayType },
        relationships: {
          appStoreVersionLocalization: {
            data: { type: 'appStoreVersionLocalizations', id: localizationId },
          },
        },
      },
    }),
  })

  if (!createResp.ok) {
    throw new Error(`Failed to create screenshot set: ${createResp.status}`)
  }

  const createBody = (await createResp.json()) as { data: { id: string } }
  return createBody.data.id
}

/**
 * Upload a single screenshot: reserve → PUT chunks → commit with MD5.
 */
async function uploadSingleScreenshot(
  client: AppStoreClient,
  setId: string,
  screenshot: ScreenshotUpload
): Promise<void> {
  const fileName = screenshot.filename ?? `screenshot_${Date.now()}.png`
  const fileSize = screenshot.buffer.length

  // Reserve the upload
  const reserveResp = await client.request('/appScreenshots', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        type: 'appScreenshots',
        attributes: {
          fileName,
          fileSize,
        },
        relationships: {
          appScreenshotSet: {
            data: { type: 'appScreenshotSets', id: setId },
          },
        },
      },
    }),
  })

  if (!reserveResp.ok) {
    const errBody = await reserveResp.text()
    throw new Error(`Failed to reserve upload: ${reserveResp.status} ${errBody}`)
  }

  interface UploadOp {
    method: string
    url: string
    length: number
    offset: number
    requestHeaders: Array<{ name: string; value: string }>
  }
  const reserveBody = (await reserveResp.json()) as {
    data: {
      id: string
      attributes: { uploadOperations?: UploadOp[] }
    }
  }
  const screenshotId = reserveBody.data.id
  const uploadOperations = reserveBody.data.attributes.uploadOperations ?? []

  // PUT each chunk
  for (const op of uploadOperations) {
    const chunk = screenshot.buffer.subarray(op.offset, op.offset + op.length)
    const headers: Record<string, string> = {}
    for (const h of op.requestHeaders) {
      headers[h.name] = h.value
    }

    const putResp = await fetch(op.url, {
      method: op.method,
      headers,
      body: new Uint8Array(chunk),
    })

    if (!putResp.ok) {
      throw new Error(`Failed to upload chunk at offset ${op.offset}: ${putResp.status}`)
    }
  }

  // Commit with MD5 checksum
  const md5 = createHash('md5').update(screenshot.buffer).digest('base64')

  const commitResp = await client.request(`/appScreenshots/${screenshotId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      data: {
        type: 'appScreenshots',
        id: screenshotId,
        attributes: {
          uploaded: true,
          sourceFileChecksum: md5,
        },
      },
    }),
  })

  if (!commitResp.ok) {
    const errBody = await commitResp.text()
    throw new Error(`Failed to commit screenshot: ${commitResp.status} ${errBody}`)
  }
}

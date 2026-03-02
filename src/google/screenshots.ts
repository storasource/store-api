import type { GooglePlayClient } from './client.js'
import type { GooglePlayImageType } from './types.js'
import type { ScreenshotUpload, UploadResult } from '../types.js'

/**
 * Map device names to Google Play image types.
 */
export function getGoogleImageType(device: string): GooglePlayImageType {
  const normalized = device.toLowerCase().trim()

  // Tablet detection
  if (
    normalized.includes('tablet') ||
    normalized.includes('ipad') ||
    normalized.includes('tab')
  ) {
    // Distinguish 7-inch vs 10-inch tablets
    if (normalized.includes('7') || normalized.includes('mini') || normalized.includes('seven')) {
      return 'sevenInchScreenshots'
    }
    return 'tenInchScreenshots'
  }

  // TV detection
  if (normalized.includes('tv') || normalized.includes('television')) {
    return 'tvScreenshots'
  }

  // Wear detection
  if (normalized.includes('wear') || normalized.includes('watch')) {
    return 'wearScreenshots'
  }

  // Default to phone
  return 'phoneScreenshots'
}

/**
 * Normalize locale codes for Google Play.
 * Google uses IETF BCP-47 tags (e.g., zh-CN, pt-BR).
 */
export function normalizeGoogleLocale(locale: string): string {
  const map: Record<string, string> = {
    'zh-hans': 'zh-CN',
    'zh-hant': 'zh-TW',
    'zh-cn': 'zh-CN',
    'zh-tw': 'zh-TW',
    'pt-br': 'pt-BR',
    'es-mx': 'es-419',
    'en-us': 'en-US',
    'en-gb': 'en-GB',
    'en-au': 'en-AU',
    'en-ca': 'en-CA',
    'fr-ca': 'fr-CA',
    'fr-fr': 'fr-FR',
    'de-de': 'de-DE',
    'ja-jp': 'ja-JP',
    'ko-kr': 'ko-KR',
  }

  const lower = locale.toLowerCase()
  return map[lower] ?? locale
}

/**
 * Upload screenshots for a package to Google Play.
 *
 * Flow:
 * 1. Create an edit
 * 2. Upload each image to the appropriate image type endpoint
 * 3. Commit the edit
 */
export async function uploadScreenshots(
  client: GooglePlayClient,
  options: {
    packageName: string
    locale: string
    screenshots: ScreenshotUpload[]
  }
): Promise<UploadResult> {
  const { packageName, locale, screenshots } = options
  const normalizedLocale = normalizeGoogleLocale(locale)

  const result: UploadResult = { uploaded: 0, failed: 0, errors: [] }

  if (screenshots.length === 0) {
    return result
  }

  // 1. Create an edit
  let editId: string
  try {
    editId = await client.createEdit(packageName)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    result.errors.push(`Failed to create edit: ${msg}`)
    result.failed = screenshots.length
    return result
  }

  // 2. Upload each screenshot
  for (const screenshot of screenshots) {
    const imageType = getGoogleImageType(screenshot.device)

    try {
      const uploadUrl =
        `https://androidpublisher.googleapis.com/upload/androidpublisher/v3` +
        `/applications/${packageName}/edits/${editId}` +
        `/listings/${normalizedLocale}/${imageType}`

      const response = await client.request(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'image/png',
        },
        body: new Uint8Array(screenshot.buffer),
      })

      if (!response.ok) {
        const errBody = await response.text()
        throw new Error(`${response.status} ${errBody}`)
      }

      result.uploaded++
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      result.errors.push(
        `Failed to upload ${screenshot.filename ?? 'screenshot'} (${imageType}): ${msg}`
      )
      result.failed++
    }
  }

  // 3. Commit the edit (only if at least one upload succeeded)
  if (result.uploaded > 0) {
    try {
      await client.commitEdit(packageName, editId)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      result.errors.push(`Failed to commit edit: ${msg}`)
    }
  }

  return result
}

import type { GooglePlayClient } from './client.js'
import type { MetadataResult } from '../types.js'
import { normalizeGoogleLocale } from './screenshots.js'

/**
 * Update Google Play listing metadata for a specific locale.
 *
 * Flow:
 * 1. Create an edit
 * 2. PUT the listing data for the specified locale
 * 3. Commit the edit
 */
export async function updateMetadata(
  client: GooglePlayClient,
  options: {
    packageName: string
    locale: string
    title?: string
    shortDescription?: string
    fullDescription?: string
  }
): Promise<MetadataResult> {
  const { packageName, locale, title, shortDescription, fullDescription } = options
  const normalizedLocale = normalizeGoogleLocale(locale)

  try {
    // 1. Create an edit
    const editId = await client.createEdit(packageName)

    // 2. Build the listing body
    const listing: Record<string, string> = {
      language: normalizedLocale,
    }
    if (title !== undefined) listing.title = title
    if (shortDescription !== undefined) listing.shortDescription = shortDescription
    if (fullDescription !== undefined) listing.fullDescription = fullDescription

    // PUT the listing
    const response = await client.request(
      `/applications/${packageName}/edits/${editId}/listings/${normalizedLocale}`,
      {
        method: 'PUT',
        body: JSON.stringify(listing),
      }
    )

    if (!response.ok) {
      const errBody = await response.text()
      return {
        success: false,
        error: `Failed to update listing: ${response.status} ${errBody}`,
      }
    }

    // 3. Commit the edit
    await client.commitEdit(packageName, editId)

    return { success: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: msg }
  }
}

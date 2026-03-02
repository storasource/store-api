import type { AppStoreClient } from './client.js'
import type { MetadataResult } from '../types.js'
import { normalizeAppleLocale } from './screenshots.js'

/**
 * Update App Store metadata (description, keywords, promotional text, etc.)
 * for a specific locale.
 *
 * Flow:
 * 1. Find the app by bundle ID
 * 2. Get the editable version
 * 3. Get or create a localization for the target locale
 * 4. PATCH the localization attributes
 */
export async function updateMetadata(
  client: AppStoreClient,
  options: {
    bundleId: string
    locale: string
    description?: string
    keywords?: string
    promotionalText?: string
    whatsNew?: string
  }
): Promise<MetadataResult> {
  const { bundleId, locale, description, keywords, promotionalText, whatsNew } = options
  const normalizedLocale = normalizeAppleLocale(locale)

  try {
    // 1. Find the app
    const app = await client.findApp(bundleId)
    if (!app) {
      return { success: false, error: `App not found for bundle ID: ${bundleId}` }
    }

    // 2. Get editable version
    const version = await client.getEditableVersion(app.id)
    if (!version) {
      return { success: false, error: 'No editable App Store version found' }
    }

    // 3. Get or create localization
    const localizationId = await getOrCreateLocalization(client, version.id, normalizedLocale)

    // 4. Build attributes to update
    const attributes: Record<string, string> = {}
    if (description !== undefined) attributes.description = description
    if (keywords !== undefined) attributes.keywords = keywords
    if (promotionalText !== undefined) attributes.promotionalText = promotionalText
    if (whatsNew !== undefined) attributes.whatsNew = whatsNew

    if (Object.keys(attributes).length === 0) {
      return { success: true }
    }

    // 5. PATCH the localization
    const patchResp = await client.request(
      `/appStoreVersionLocalizations/${localizationId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          data: {
            type: 'appStoreVersionLocalizations',
            id: localizationId,
            attributes,
          },
        }),
      }
    )

    if (!patchResp.ok) {
      const errBody = await patchResp.text()
      return { success: false, error: `Failed to update metadata: ${patchResp.status} ${errBody}` }
    }

    return { success: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: msg }
  }
}

/**
 * Get an existing localization or create one for the given locale.
 */
async function getOrCreateLocalization(
  client: AppStoreClient,
  versionId: string,
  locale: string
): Promise<string> {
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

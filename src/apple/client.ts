import { generateAppStoreJWT } from './auth.js'
import { uploadScreenshots as uploadScreenshotsImpl } from './screenshots.js'
import { updateMetadata as updateMetadataImpl } from './metadata.js'
import type { ScreenshotUpload, UploadResult, MetadataResult } from '../types.js'

const ASC_BASE_URL = 'https://api.appstoreconnect.apple.com/v1'

export interface AppStoreClientConfig {
  issuerId: string
  keyId: string
  privateKey: string
}

export class AppStoreClient {
  private config: AppStoreClientConfig
  private cachedToken: string | null = null
  private tokenExpiry: number = 0

  constructor(config: AppStoreClientConfig) {
    this.config = config
  }

  /**
   * Get a valid JWT token, caching it for 15 minutes.
   * The JWT itself is valid for 20 minutes; we refresh early to avoid edge cases.
   */
  async getToken(): Promise<string> {
    const now = Date.now()
    if (this.cachedToken && now < this.tokenExpiry) {
      return this.cachedToken
    }

    this.cachedToken = await generateAppStoreJWT(this.config)
    this.tokenExpiry = now + 15 * 60 * 1000 // 15 minutes
    return this.cachedToken
  }

  /**
   * Make an authenticated request to the App Store Connect API.
   */
  async request(path: string, options: RequestInit = {}): Promise<Response> {
    const token = await this.getToken()
    const url = path.startsWith('http') ? path : `${ASC_BASE_URL}${path}`

    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    return response
  }

  /**
   * Find an app by its bundle ID.
   */
  async findApp(bundleId: string): Promise<{ id: string; name: string } | null> {
    const response = await this.request(`/apps?filter[bundleId]=${encodeURIComponent(bundleId)}`)

    if (!response.ok) {
      throw new Error(`Failed to search for app: ${response.status} ${response.statusText}`)
    }

    const body = (await response.json()) as { data: Array<{ id: string; attributes: { name: string } }> }
    const apps = body.data

    if (!apps || apps.length === 0) {
      return null
    }

    const app = apps[0]
    return {
      id: app.id,
      name: app.attributes.name,
    }
  }

  /**
   * Get the editable (non-live) App Store version for an app.
   * Returns the first version in an editable state (PREPARE_FOR_SUBMISSION, DEVELOPER_REJECTED, etc.)
   */
  async getEditableVersion(appId: string): Promise<{ id: string; state: string } | null> {
    const response = await this.request(
      `/apps/${appId}/appStoreVersions?filter[platform]=IOS`
    )

    if (!response.ok) {
      throw new Error(`Failed to get versions: ${response.status} ${response.statusText}`)
    }

    const body = (await response.json()) as { data: Array<{ id: string; attributes: { appStoreState: string } }> }
    const versions = body.data

    const editableStates = [
      'PREPARE_FOR_SUBMISSION',
      'DEVELOPER_REJECTED',
      'REJECTED',
      'METADATA_REJECTED',
      'INVALID_BINARY',
    ]

    const editable = versions?.find((v: { attributes: { appStoreState: string } }) =>
      editableStates.includes(v.attributes.appStoreState)
    )

    if (!editable) {
      return null
    }

    return {
      id: editable.id,
      state: editable.attributes.appStoreState,
    }
  }

  /**
   * Upload screenshots for an app.
   * Delegates to the screenshots module.
   */
  async uploadScreenshots(options: {
    bundleId: string
    locale: string
    screenshots: ScreenshotUpload[]
  }): Promise<UploadResult> {
    return uploadScreenshotsImpl(this, options)
  }

  /**
   * Update metadata for an app.
   * Delegates to the metadata module.
   */
  async updateMetadata(options: {
    bundleId: string
    locale: string
    description?: string
    keywords?: string
    promotionalText?: string
    whatsNew?: string
  }): Promise<MetadataResult> {
    return updateMetadataImpl(this, options)
  }
}

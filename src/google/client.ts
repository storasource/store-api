import { getGoogleAccessToken } from './auth.js'
import { uploadScreenshots as uploadScreenshotsImpl } from './screenshots.js'
import { updateMetadata as updateMetadataImpl } from './metadata.js'
import type { ScreenshotUpload, UploadResult, MetadataResult } from '../types.js'

const GOOGLE_PLAY_API_BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3'

export interface GooglePlayClientConfig {
  serviceAccountJson: string | object
}

export class GooglePlayClient {
  private config: GooglePlayClientConfig
  private cachedAccessToken: string | null = null
  private tokenExpiry: number = 0

  constructor(config: GooglePlayClientConfig) {
    this.config = config
  }

  /**
   * Get a valid access token, caching it for 50 minutes.
   * Google tokens are valid for 60 minutes; we refresh early.
   */
  async getAccessToken(): Promise<string> {
    const now = Date.now()
    if (this.cachedAccessToken && now < this.tokenExpiry) {
      return this.cachedAccessToken
    }

    this.cachedAccessToken = await getGoogleAccessToken(this.config.serviceAccountJson)
    this.tokenExpiry = now + 50 * 60 * 1000 // 50 minutes
    return this.cachedAccessToken
  }

  /**
   * Make an authenticated request to the Google Play Developer API.
   */
  async request(path: string, options: RequestInit = {}): Promise<Response> {
    const token = await this.getAccessToken()
    const url = path.startsWith('http') ? path : `${GOOGLE_PLAY_API_BASE}${path}`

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
   * Create a new edit for a package. Returns the edit ID.
   * An edit must be created before making any changes to a listing.
   */
  async createEdit(packageName: string): Promise<string> {
    const response = await this.request(
      `/applications/${packageName}/edits`,
      { method: 'POST', body: JSON.stringify({}) }
    )

    if (!response.ok) {
      const errBody = await response.text()
      throw new Error(`Failed to create edit: ${response.status} ${errBody}`)
    }

    const body = (await response.json()) as { id: string }
    return body.id
  }

  /**
   * Commit an edit, applying all pending changes.
   */
  async commitEdit(packageName: string, editId: string): Promise<void> {
    const response = await this.request(
      `/applications/${packageName}/edits/${editId}:commit`,
      { method: 'POST' }
    )

    if (!response.ok) {
      const errBody = await response.text()
      throw new Error(`Failed to commit edit: ${response.status} ${errBody}`)
    }
  }

  /**
   * Upload screenshots for a package.
   * Delegates to the screenshots module.
   */
  async uploadScreenshots(options: {
    packageName: string
    locale: string
    screenshots: ScreenshotUpload[]
  }): Promise<UploadResult> {
    return uploadScreenshotsImpl(this, options)
  }

  /**
   * Update metadata (listing) for a package.
   * Delegates to the metadata module.
   */
  async updateMetadata(options: {
    packageName: string
    locale: string
    title?: string
    shortDescription?: string
    fullDescription?: string
  }): Promise<MetadataResult> {
    return updateMetadataImpl(this, options)
  }
}

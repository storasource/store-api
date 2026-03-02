/** Google Play Developer API edit resource */
export interface GooglePlayEdit {
  id: string
  expiryTimeSeconds: string
}

/** Google Play listing resource */
export interface GooglePlayListing {
  language: string
  title?: string
  shortDescription?: string
  fullDescription?: string
  video?: string
}

/** Google Play image upload response */
export interface GooglePlayImageUploadResponse {
  image: {
    id: string
    url: string
    sha1: string
    sha256: string
  }
}

/** Google Play API error response */
export interface GooglePlayErrorResponse {
  error: {
    code: number
    message: string
    status: string
    errors?: Array<{
      message: string
      domain: string
      reason: string
    }>
  }
}

/**
 * Google Play screenshot image types.
 * @see https://developers.google.com/android-publisher/api-ref/rest/v3/edits.images
 */
export type GooglePlayImageType =
  | 'phoneScreenshots'
  | 'sevenInchScreenshots'
  | 'tenInchScreenshots'
  | 'tvScreenshots'
  | 'wearScreenshots'
  | 'icon'
  | 'featureGraphic'
  | 'tvBanner'

/** Google Play service account credentials */
export interface GoogleServiceAccount {
  type: string
  project_id: string
  private_key_id: string
  private_key: string
  client_email: string
  client_id: string
  auth_uri: string
  token_uri: string
  auth_provider_x509_cert_url: string
  client_x509_cert_url: string
}

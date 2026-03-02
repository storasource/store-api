// Apple App Store Connect
export { AppStoreClient } from './apple/client.js'
export type { AppStoreClientConfig } from './apple/client.js'
export type { AppStoreAuthConfig } from './apple/auth.js'
export { generateAppStoreJWT, base64UrlEncode } from './apple/auth.js'
export { getAppleDisplayType, normalizeAppleLocale } from './apple/screenshots.js'
export { uploadScreenshots as uploadAppleScreenshots } from './apple/screenshots.js'
export { updateMetadata as updateAppleMetadata } from './apple/metadata.js'
export type {
  ASCResponse,
  ASCListResponse,
  ASCApp,
  ASCAppStoreVersion,
  ASCVersionLocalization,
  ASCScreenshotSet,
  ASCScreenshot,
  ASCUploadOperation,
  AppleDisplayType,
} from './apple/types.js'

// Google Play Developer
export { GooglePlayClient } from './google/client.js'
export type { GooglePlayClientConfig } from './google/client.js'
export { getGoogleAccessToken } from './google/auth.js'
export { getGoogleImageType, normalizeGoogleLocale } from './google/screenshots.js'
export { uploadScreenshots as uploadGoogleScreenshots } from './google/screenshots.js'
export { updateMetadata as updateGoogleMetadata } from './google/metadata.js'
export type {
  GooglePlayEdit,
  GooglePlayListing,
  GooglePlayImageUploadResponse,
  GooglePlayErrorResponse,
  GooglePlayImageType,
  GoogleServiceAccount,
} from './google/types.js'

// Shared types
export type {
  ScreenshotUpload,
  MetadataUpdate,
  UploadResult,
  MetadataResult,
} from './types.js'

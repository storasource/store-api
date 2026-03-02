/** App Store Connect API response wrapper */
export interface ASCResponse<T> {
  data: T
  links?: { self: string }
}

/** App Store Connect API list response wrapper */
export interface ASCListResponse<T> {
  data: T[]
  links?: { self: string; next?: string }
  meta?: { paging: { total: number; limit: number } }
}

/** App record from App Store Connect */
export interface ASCApp {
  type: 'apps'
  id: string
  attributes: {
    name: string
    bundleId: string
    sku: string
    primaryLocale: string
  }
}

/** App Store Version record */
export interface ASCAppStoreVersion {
  type: 'appStoreVersions'
  id: string
  attributes: {
    versionString: string
    appStoreState: string
    platform: string
  }
}

/** App Store Version Localization */
export interface ASCVersionLocalization {
  type: 'appStoreVersionLocalizations'
  id: string
  attributes: {
    locale: string
    description?: string
    keywords?: string
    promotionalText?: string
    whatsNew?: string
    marketingUrl?: string
    supportUrl?: string
  }
}

/** Screenshot Set */
export interface ASCScreenshotSet {
  type: 'appScreenshotSets'
  id: string
  attributes: {
    screenshotDisplayType: string
  }
}

/** Screenshot */
export interface ASCScreenshot {
  type: 'appScreenshots'
  id: string
  attributes: {
    fileSize: number
    fileName: string
    uploadOperations?: ASCUploadOperation[]
    assetDeliveryState?: {
      state: string
      errors?: Array<{ code: string; description: string }>
    }
  }
}

/** Upload operation details */
export interface ASCUploadOperation {
  method: string
  url: string
  length: number
  offset: number
  requestHeaders: Array<{ name: string; value: string }>
}

/**
 * Apple display type identifiers for screenshot sets.
 * @see https://developer.apple.com/documentation/appstoreconnectapi/screenshotdisplaytype
 */
export type AppleDisplayType =
  | 'APP_IPHONE_67'
  | 'APP_IPHONE_65'
  | 'APP_IPHONE_61'
  | 'APP_IPHONE_58'
  | 'APP_IPHONE_55'
  | 'APP_IPHONE_47'
  | 'APP_IPHONE_40'
  | 'APP_IPHONE_35'
  | 'APP_IPAD_PRO_3GEN_129'
  | 'APP_IPAD_PRO_3GEN_11'
  | 'APP_IPAD_PRO_129'
  | 'APP_IPAD_105'
  | 'APP_IPAD_97'

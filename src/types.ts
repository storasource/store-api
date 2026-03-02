export interface ScreenshotUpload {
  buffer: Buffer
  device: string
  filename?: string
}

export interface MetadataUpdate {
  locale: string
  appName?: string
  subtitle?: string
  keywords?: string
  description?: string
  promotionalText?: string
  whatsNew?: string
  // Google-specific
  title?: string
  shortDescription?: string
  fullDescription?: string
}

export interface UploadResult {
  uploaded: number
  failed: number
  errors: string[]
}

export interface MetadataResult {
  success: boolean
  error?: string
}

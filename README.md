# @stora-sh/store-api

Unified TypeScript client for App Store Connect and Google Play Developer Publishing APIs.

[![npm version](https://img.shields.io/npm/v/@stora-sh/store-api.svg)](https://www.npmjs.com/package/@stora-sh/store-api)
[![license](https://img.shields.io/npm/l/@stora-sh/store-api.svg)](https://github.com/storasource/store-api/blob/main/LICENSE)
[![CI](https://github.com/storasource/store-api/actions/workflows/ci.yml/badge.svg)](https://github.com/storasource/store-api/actions/workflows/ci.yml)

## Installation

```bash
npm install @stora-sh/store-api
```

## Usage

### App Store Connect

```typescript
import { AppStoreClient } from '@stora-sh/store-api'

const apple = new AppStoreClient({ issuerId, keyId, privateKey })

await apple.uploadScreenshots({ bundleId, locale, screenshots })
await apple.updateMetadata({ bundleId, locale, description, keywords })
```

### Google Play Developer

```typescript
import { GooglePlayClient } from '@stora-sh/store-api'

const google = new GooglePlayClient({ serviceAccountJson })

await google.uploadScreenshots({ packageName, locale, screenshots })
await google.updateMetadata({ packageName, locale, title, shortDescription })
```

## Authentication Setup

### App Store Connect

1. Go to [App Store Connect - Users and Access - Integrations - Individual Keys](https://appstoreconnect.apple.com/access/integrations/api).
2. Generate a new API key with **Admin** or **App Manager** role.
3. Download the `.p8` private key file (you can only download it once).
4. Note your **Issuer ID** (shown at the top of the keys page) and the **Key ID**.
5. Pass them to the client:

```typescript
const apple = new AppStoreClient({
  issuerId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
  keyId: 'XXXXXXXXXX',
  privateKey: fs.readFileSync('AuthKey_XXXXXXXXXX.p8', 'utf-8'),
})
```

The client generates ES256-signed JWTs and caches them for 15 minutes (tokens are valid for 20 minutes).

### Google Play Developer

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Enable the **Google Play Android Developer API**.
3. Create a **Service Account** and download its JSON key file.
4. In the [Google Play Console](https://play.google.com/console), go to **Settings > API access** and grant your service account access with the appropriate permissions.
5. Pass the service account JSON to the client:

```typescript
const google = new GooglePlayClient({
  serviceAccountJson: fs.readFileSync('service-account.json', 'utf-8'),
})
```

The client uses RS256-signed JWT assertions to obtain OAuth2 access tokens, which are cached for 50 minutes (tokens are valid for 60 minutes).

## API Reference

### AppStoreClient

| Method | Description |
|--------|-------------|
| `findApp(bundleId)` | Look up an app by its bundle ID |
| `getEditableVersion(appId)` | Get the editable (non-live) App Store version |
| `uploadScreenshots({ bundleId, locale, screenshots })` | Upload screenshots grouped by display type |
| `updateMetadata({ bundleId, locale, description, keywords, ... })` | Update version localization metadata |
| `request(path, options?)` | Make an authenticated API request |

### GooglePlayClient

| Method | Description |
|--------|-------------|
| `createEdit(packageName)` | Create a new edit for a package |
| `commitEdit(packageName, editId)` | Commit an edit, applying all changes |
| `uploadScreenshots({ packageName, locale, screenshots })` | Upload screenshots via an edit |
| `updateMetadata({ packageName, locale, title, shortDescription, ... })` | Update listing metadata via an edit |
| `request(path, options?)` | Make an authenticated API request |

### Helpers

| Function | Description |
|----------|-------------|
| `getAppleDisplayType(device)` | Map a device name to an App Store screenshot display type |
| `getGoogleImageType(device)` | Map a device name to a Google Play image type |
| `normalizeAppleLocale(locale)` | Normalize locale codes for App Store Connect |
| `normalizeGoogleLocale(locale)` | Normalize locale codes for Google Play |
| `generateAppStoreJWT(config)` | Generate an ES256 JWT for App Store Connect |
| `getGoogleAccessToken(serviceAccountJson)` | Obtain a Google OAuth2 access token |

## License

[MIT](LICENSE)

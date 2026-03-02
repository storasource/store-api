import { importPKCS8, SignJWT } from 'jose'

const ANDROID_PUBLISHER_SCOPE = 'https://www.googleapis.com/auth/androidpublisher'

interface ServiceAccountKey {
  client_email: string
  private_key: string
  token_uri: string
}

/**
 * Obtain a Google OAuth2 access token using a service account's credentials.
 *
 * Uses the RS256-signed JWT assertion flow:
 * 1. Parse the service account JSON to extract client_email, private_key, and token_uri
 * 2. Build and sign an RS256 JWT with the androidpublisher scope
 * 3. POST to the token endpoint with grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer
 * 4. Return the access_token from the response
 *
 * @param serviceAccountJson - Service account key JSON as a string or parsed object
 * @returns OAuth2 access token string
 */
export async function getGoogleAccessToken(serviceAccountJson: string | object): Promise<string> {
  const credentials: ServiceAccountKey =
    typeof serviceAccountJson === 'string'
      ? JSON.parse(serviceAccountJson)
      : (serviceAccountJson as ServiceAccountKey)

  const { client_email, private_key, token_uri } = credentials

  if (!client_email || !private_key || !token_uri) {
    throw new Error(
      'Service account JSON must contain client_email, private_key, and token_uri fields'
    )
  }

  // Import the RSA private key
  const key = await importPKCS8(private_key, 'RS256')

  // Build the JWT assertion
  const now = Math.floor(Date.now() / 1000)
  const jwt = await new SignJWT({
    iss: client_email,
    scope: ANDROID_PUBLISHER_SCOPE,
    aud: token_uri,
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key)

  // Exchange JWT for access token
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: jwt,
  })

  const response = await fetch(token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Google token exchange failed: ${response.status} ${errText}`)
  }

  const tokenData = (await response.json()) as { access_token: string }
  return tokenData.access_token
}

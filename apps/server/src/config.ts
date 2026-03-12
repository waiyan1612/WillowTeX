function requireEnv(name: string): string {
  const val = process.env[name]
  if (!val) throw new Error(`Missing required env var: ${name}`)
  return val
}

export const config = {
  webSocketPort: parseInt(requireEnv('WILLOWTEX_SERVER_WS_PORT')),
  valkey: requireEnv('WILLOWTEX_SERVER_VALKEY_CONNECTION_STRING'),
  authPublicKey: requireEnv('WILLOWTEX_SERVER_AUTH_PUBLIC_KEY'),
  authPrivateKey: requireEnv('WILLOWTEX_SERVER_AUTH_PRIVATE_KEY'),
  postgres: requireEnv('WILLOWTEX_SERVER_POSTGRES_CONNECTION_STRING'),
  s3: {
    endpointUrl: requireEnv('WILLOWTEX_SERVER_AWS_ENDPOINT_URL'),
    accessKey: requireEnv('WILLOWTEX_SERVER_AWS_ACCESS_KEY_ID'),
    secretKey: requireEnv('WILLOWTEX_SERVER_AWS_SECRET_ACCESS_KEY'),
    bucket: requireEnv('WILLOWTEX_SERVER_YHUB_BUCKET'),
  },
}

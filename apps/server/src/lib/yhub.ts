import { S3Storage } from '@y/redis/storage/s3'
import { config } from '../config.js'

/**
 * Bridge our env var names to the names @y/redis reads via lib0/environment.
 * Must be called before dynamically importing @y/redis, because api.js and
 * server.js call ensureConf() at module top level.
 */
export function bridgeLib0Env(): void {
  process.env['REDIS'] = config.valkey
  process.env['AUTH_PUBLIC_KEY'] = config.authPublicKey
  process.env['AUTH_PRIVATE_KEY'] = config.authPrivateKey
}

/**
 * Build the S3Storage instance and ensure the bucket exists.
 */
export async function createStore(): Promise<S3Storage> {
  const { hostname, port: urlPort, protocol } = new URL(config.s3.endpointUrl)
  const store = new S3Storage(config.s3.bucket, {
    endPoint: hostname,
    port: parseInt(urlPort),
    useSSL: protocol === 'https:',
    accessKey: config.s3.accessKey,
    secretKey: config.s3.secretKey,
  })

  try {
    await store.client.makeBucket(config.s3.bucket)
  } catch {
    // bucket already exists — safe to ignore
  }

  return store
}

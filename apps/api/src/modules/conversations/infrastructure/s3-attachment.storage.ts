import {
  BucketAlreadyOwnedByYou,
  CreateBucketCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { OnModuleInit } from '@nestjs/common';
import { AttachmentStoragePort } from '../application/attachment-storage.port.js';

export interface S3AttachmentStorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

const DOWNLOAD_TIMEOUT_MS = 15_000;
const SIGNED_URL_WINDOW_S = 60 * 60;

export class S3AttachmentStorage
  implements AttachmentStoragePort, OnModuleInit
{
  private readonly client: S3Client;

  constructor(private readonly config: S3AttachmentStorageConfig) {
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      // SeaweedFS (like MinIO) serves buckets on the path, not on a subdomain.
      forcePathStyle: true,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.client.send(
        new CreateBucketCommand({ Bucket: this.config.bucket }),
      );
    } catch (error) {
      if (!(error instanceof BucketAlreadyOwnedByYou)) throw error;
    }
  }

  async copyFrom(sourceUrl: string, key: string): Promise<void> {
    const response = await fetch(sourceUrl, {
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`source answered with status ${response.status}`);
    }
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: Buffer.from(await response.arrayBuffer()),
        ContentType: response.headers.get('content-type') ?? undefined,
      }),
    );
  }

  async urlOf(key: string): Promise<string> {
    // The panel reloads the thread every few seconds: signing at the start of the
    // window keeps the same URL for an hour, so the browser does not download the
    // image again on every reload.
    const windowStartMs =
      Math.floor(Date.now() / (SIGNED_URL_WINDOW_S * 1000)) *
      SIGNED_URL_WINDOW_S *
      1000;
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.config.bucket, Key: key }),
      {
        signingDate: new Date(windowStartMs),
        expiresIn: 2 * SIGNED_URL_WINDOW_S,
      },
    );
  }
}

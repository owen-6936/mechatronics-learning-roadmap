import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { AppEnv } from "../config/env.js";

export interface StoredMediaFile {
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface MediaReadResult {
  stream: Readable;
  mimeType: string;
  contentLength?: number;
}

const ALLOWED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
  "video/webm",
  "text/plain",
  "text/csv",
  "application/json",
]);

const EXT_MAP: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "text/plain": ".txt",
  "text/csv": ".csv",
  "application/json": ".json",
};

export function inferMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".webm") return "video/webm";
  if (ext === ".json") return "application/json";
  if (ext === ".csv") return "text/csv";
  return "text/plain";
}

export interface MediaStorage {
  save(buffer: Buffer, mimeType: string): Promise<StoredMediaFile>;
  read(filename: string): Promise<MediaReadResult | null>;
}

export class LocalFsMediaStorage implements MediaStorage {
  constructor(private readonly baseDir: string) {}

  async save(buffer: Buffer, mimeType: string): Promise<StoredMediaFile> {
    if (!ALLOWED_MIMES.has(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }
    await mkdir(this.baseDir, { recursive: true });
    const ext = EXT_MAP[mimeType] ?? ".bin";
    const filename = `${Date.now()}-${randomUUID()}${ext}`;
    const fullPath = path.join(this.baseDir, filename);
    await writeFile(fullPath, buffer);
    return {
      filename,
      url: `/api/media/${filename}`,
      mimeType,
      sizeBytes: buffer.length,
    };
  }

  resolveSafePath(filename: string): string {
    const clean = path.basename(filename);
    return path.join(this.baseDir, clean);
  }

  async read(filename: string): Promise<MediaReadResult | null> {
    const clean = path.basename(filename);
    const fullPath = path.join(this.baseDir, clean);
    try {
      const info = await stat(fullPath);
      return {
        stream: createReadStream(fullPath),
        mimeType: inferMimeType(clean),
        contentLength: info.size,
      };
    } catch {
      return null;
    }
  }
}

export interface S3LikeClient {
  send(command: unknown): Promise<unknown>;
}

export interface R2MediaStorageConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  keyPrefix?: string;
  client?: S3LikeClient;
}

export class R2MediaStorage implements MediaStorage {
  private readonly bucket: string;
  private readonly keyPrefix: string;
  private readonly client: S3LikeClient;

  constructor(config: R2MediaStorageConfig) {
    this.bucket = config.bucket;
    this.keyPrefix = (config.keyPrefix ?? "uploads").replace(/^\/+|\/+$/g, "");
    this.client =
      config.client ??
      (new S3Client({
        region: "auto",
        endpoint: config.endpoint,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      }) as unknown as S3LikeClient);
  }

  private buildObjectKey(filename: string): string {
    const clean = path.basename(filename);
    return this.keyPrefix ? `${this.keyPrefix}/${clean}` : clean;
  }

  async save(buffer: Buffer, mimeType: string): Promise<StoredMediaFile> {
    if (!ALLOWED_MIMES.has(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}`);
    }
    const ext = EXT_MAP[mimeType] ?? ".bin";
    const filename = `${Date.now()}-${randomUUID()}${ext}`;
    const key = this.buildObjectKey(filename);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
      })
    );

    return {
      filename,
      url: `/api/media/${filename}`,
      mimeType,
      sizeBytes: buffer.length,
    };
  }

  async read(filename: string): Promise<MediaReadResult | null> {
    const clean = path.basename(filename);
    const key = this.buildObjectKey(clean);

    try {
      const res = (await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        })
      )) as {
        Body?: unknown;
        ContentType?: string;
        ContentLength?: number;
      };

      if (!res.Body) {
        return null;
      }

      let stream: Readable;
      if (res.Body instanceof Readable) {
        stream = res.Body;
      } else if (
        typeof (res.Body as { transformToByteArray?: unknown })
          .transformToByteArray === "function"
      ) {
        const bytes = await (
          res.Body as { transformToByteArray: () => Promise<Uint8Array> }
        ).transformToByteArray();
        stream = Readable.from([Buffer.from(bytes)]);
      } else {
        stream = Readable.from(res.Body as AsyncIterable<Uint8Array | string>);
      }

      return {
        stream,
        mimeType: res.ContentType ?? inferMimeType(clean),
        ...(res.ContentLength !== undefined
          ? { contentLength: res.ContentLength }
          : {}),
      };
    } catch (err) {
      const errName = (err as { name?: string })?.name;
      const status = (err as { $metadata?: { httpStatusCode?: number } })
        ?.$metadata?.httpStatusCode;
      if (errName === "NoSuchKey" || status === 404) {
        return null;
      }
      throw err;
    }
  }
}

export function createMediaStorage(env: AppEnv): MediaStorage {
  if (env.MEDIA_STORAGE === "r2") {
    if (
      !env.R2_ENDPOINT ||
      !env.R2_BUCKET ||
      !env.R2_ACCESS_KEY_ID ||
      !env.R2_SECRET_ACCESS_KEY
    ) {
      throw new Error(
        "MEDIA_STORAGE=r2 requires R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY."
      );
    }
    return new R2MediaStorage({
      endpoint: env.R2_ENDPOINT,
      bucket: env.R2_BUCKET,
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      keyPrefix: env.R2_KEY_PREFIX,
    });
  }
  return new LocalFsMediaStorage(env.MEDIA_STORAGE_DIR);
}

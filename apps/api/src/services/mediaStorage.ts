import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export interface StoredMediaFile {
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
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

export interface MediaStorage {
  save(buffer: Buffer, mimeType: string): Promise<StoredMediaFile>;
  getReadStream(filename: string): ReturnType<typeof createReadStream>;
  resolveSafePath(filename: string): string;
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

  getReadStream(filename: string) {
    return createReadStream(this.resolveSafePath(filename));
  }
}

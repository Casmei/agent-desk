export abstract class AttachmentStoragePort {
  /** Downloads the file at `sourceUrl` and stores a copy of it under `key`. */
  abstract copyFrom(sourceUrl: string, key: string): Promise<void>;
  /** A temporary URL to read the stored file. */
  abstract urlOf(key: string): Promise<string>;
}

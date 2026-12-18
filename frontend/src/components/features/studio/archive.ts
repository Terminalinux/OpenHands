import {
  BlobReader,
  ZipReader,
  Uint8ArrayWriter,
  type FileEntry,
} from "@zip.js/zip.js";
import { limit } from "./workspace";

const skip =
  /(^|\/)(?:\.env(?:\.[^/]*)?|\.git|\.ssh|\.aws|\.npmrc|\.netrc|\.gnupg|\.pypirc|id_(?:rsa|ed25519|ecdsa|dsa)|[^/]+\.(?:pem|p12|pfx|key)|\.hg|\.svn|node_modules|__pycache__|\.venv|__macosx|\.ds_store)(\/|$)/i;
const maxFiles = 30000;
export interface LocalProject {
  file: File;
  excluded: number;
  entries: FileEntry[];
  close: () => Promise<void>;
}
async function validateIndex(file: File) {
  if (!/\.zip$/i.test(file.name) || file.size > limit || file.size < 22)
    throw Error("Invalid archive size");
  const head = new DataView(await file.slice(0, 4).arrayBuffer());
  if (head.getUint32(0, true) !== 0x04034b50) throw Error("Not a ZIP");
  const end = new DataView(await file.slice(-65577).arrayBuffer());
  for (let i = end.byteLength - 22; i >= 0; i -= 1) {
    if (
      end.getUint32(i, true) === 0x06054b50 &&
      i + 22 + end.getUint16(i + 20, true) === end.byteLength
    ) {
      if (
        end.getUint32(i + 4, true) !== 0 ||
        end.getUint16(i + 10, true) > maxFiles ||
        end.getUint32(i + 12, true) > 8 * 1024 * 1024 ||
        (i >= 20 && end.getUint32(i - 20, true) === 0x07064b50)
      )
        break;
      return;
    }
  }
  throw Error("Invalid ZIP directory");
}
export async function inspectZip(file: File): Promise<LocalProject> {
  await validateIndex(file);
  const reader = new ZipReader(new BlobReader(file), {
    strictness: "balanced",
    filenameValidation: "strict",
    useWebWorkers: false,
  });
  const entries: FileEntry[] = [];
  let excluded = 0;
  let total = 0;
  const names = new Set<string>();
  const dirs = new Set<string>();
  const encoder = new TextEncoder();
  let count = 0;
  try {
    for await (const item of reader.getEntriesGenerator()) {
      count += 1;
      const path = item.filename.replace(/\/$/, "");
      const key = path.normalize("NFC").toLowerCase();
      const parts = key.split("/");
      if (
        count > maxFiles ||
        /[:\\]/.test(key) ||
        [...key].some(
          (ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127,
        ) ||
        encoder.encode(path).length > 2048 ||
        parts.length > 48 ||
        parts.some(
          (p) =>
            !p || p === ".." || p === "." || encoder.encode(p).length > 255,
        )
      )
        throw Error("Unsafe ZIP path");
      if (names.has(key) || (!item.directory && dirs.has(key)))
        throw Error("Duplicate ZIP path");
      for (let i = 1; i < parts.length; i += 1) {
        const parent = parts.slice(0, i).join("/");
        if (names.has(parent)) throw Error("ZIP path is a file");
        dirs.add(parent);
      }
      if (item.directory) {
        dirs.add(key);
      } else {
        names.add(key);
        if (item.encrypted || ![0, 8].includes(item.compressionMethod))
          throw Error("Unsupported compression");
        const type =
          Math.floor(item.externalFileAttributes / 65536 / 4096) % 16;
        if (item.symlink || (type !== 0 && type !== 8) || skip.test(key)) {
          excluded += 1;
        } else {
          total += item.uncompressedSize;
          if (total > limit * 2) throw Error("Project too large");
          entries.push(item);
        }
      }
    }
    if (!entries.length) throw Error("Empty ZIP");
    return {
      file,
      excluded,
      entries: entries.sort((a, b) => a.filename.localeCompare(b.filename)),
      close: () => reader.close(),
    };
  } catch (e) {
    await reader.close();
    throw e;
  }
}
export async function readSource(entry: FileEntry, signal: AbortSignal) {
  if (entry.uncompressedSize > 524288 || entry.compressedSize > 2 * 1024 * 1024)
    throw Error("File too large");
  const bytes = await entry.getData(new Uint8ArrayWriter(), {
    checkSignature: true,
    checkOverlappingEntry: true,
    useWebWorkers: false,
    signal,
  });
  if (bytes.length !== entry.uncompressedSize || bytes.includes(0))
    throw Error("Not text");
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

// Document files the rider uploads: JPG, PNG, WEBP, or PDF, at most 5 MB.
// Large photos are scaled down in the browser before they are sent.

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
const COMPRESS_OVER_BYTES = 1_500_000;

const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".pdf", ".webp"];
const ALLOWED_TYPE = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];

export function documentExtension(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

export function documentFileError(file: { name: string; type: string; size: number }): string | null {
  if (!file || file.size === 0) return "That file is empty. Please choose another.";
  const ext = documentExtension(file.name || "");
  const type = (file.type || "").toLowerCase();
  if (!ALLOWED_EXT.includes(ext) && !ALLOWED_TYPE.includes(type)) return "Please choose a JPG, PNG, or PDF.";
  const isPdf = ext === ".pdf" || type === "application/pdf";
  if (isPdf && file.size > MAX_DOCUMENT_BYTES) return "File too large. Maximum size is 5 MB.";
  return null;
}

function isImage(file: File): boolean {
  const type = file.type.toLowerCase();
  const ext = documentExtension(file.name);
  return type.startsWith("image/") || ext === ".jpg" || ext === ".jpeg" || ext === ".png" || ext === ".webp";
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    const done = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("That photo could not be opened. Please try another."));
    });
    img.src = url;
    await done;
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Shrink a large photo to a JPEG under the upload limit. PDFs are left unchanged. */
export async function compressImageFile(file: File, maxBytes = MAX_DOCUMENT_BYTES): Promise<File> {
  if (typeof document === "undefined") {
    if (file.size > maxBytes) throw new Error("File too large. Maximum size is 5 MB.");
    return file;
  }
  const img = await loadImage(file);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (!width || !height) throw new Error("That photo could not be opened. Please try another.");
  let edge = 2000;
  let quality = 0.85;
  let blob: Blob | null = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = Math.min(1, edge / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    blob = await canvasBlob(canvas, "image/jpeg", quality);
    if (blob && blob.size <= maxBytes) break;
    edge = Math.round(edge * 0.75);
    quality = Math.max(0.5, quality - 0.1);
  }
  if (!blob || blob.size > maxBytes) throw new Error("File too large. Maximum size is 5 MB.");
  const base = (file.name || "photo").replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
}

/** Validate type and size, and compress photos that are too large to upload as-is. */
export async function prepareDocumentFile(file: File): Promise<File> {
  const err = documentFileError(file);
  if (err) throw new Error(err);
  const ext = documentExtension(file.name);
  const type = file.type.toLowerCase();
  if (ext === ".pdf" || type === "application/pdf" || !isImage(file)) return file;
  if (file.size <= COMPRESS_OVER_BYTES && file.size <= MAX_DOCUMENT_BYTES) return file;
  return compressImageFile(file);
}

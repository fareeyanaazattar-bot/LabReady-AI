import { MAX_IMAGE_BYTES } from "./vision";

/**
 * Browser-side preparation of a captured photograph.
 *
 * A camera photo is 3–12 MB. Base64 inflates that by a third, so sending the
 * original would mean a 16 MB request body for a single image — slow to upload,
 * expensive to analyse, and unnecessary: the model needs to read resistor
 * markings and wire routes, not individual pixels.
 *
 * So each photograph is redrawn at a bounded edge length before it is sent. The
 * original `File` is untouched and still sits in the evidence list: what is
 * reduced is the copy that leaves the browser, and only after consent.
 *
 * This module is browser-only by construction — it touches `document` and
 * `createImageBitmap` — so it is imported only by a client component. Every
 * entry point checks the environment and fails with a sentence rather than a
 * `ReferenceError`.
 */

/** Longest edge of the copy that is uploaded. */
export const MAX_EDGE_PX = 1400;

/** Quality ladder. The first setting that fits the budget wins. */
const ATTEMPTS = [
  { maxEdge: MAX_EDGE_PX, quality: 0.82 },
  { maxEdge: 1100, quality: 0.75 },
  { maxEdge: 900, quality: 0.68 },
] as const;

export type PreparedImage = {
  /** A `data:image/jpeg;base64,…` URL, ready to POST. */
  dataUrl: string;
  /** Decoded bytes of the prepared copy. */
  bytes: number;
  width: number;
  height: number;
  /** Size of the file the student captured, so the reduction is visible. */
  originalBytes: number;
};

/** Byte length of a base64 data URL, without decoding it. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return 0;
  const base64 = dataUrl.slice(comma + 1).replace(/\s+/g, "");
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

/** Scale a rectangle down to fit `maxEdge`, never up. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge || longest === 0) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

type Drawable = {
  width: number;
  height: number;
  source: CanvasImageSource;
  release: () => void;
};

async function loadDrawable(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      source: bitmap,
      release: () => bitmap.close(),
    };
  }

  // Safari before 15 has no `createImageBitmap(File)`, so the image element path
  // stays as a fallback rather than a hard failure.
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("decode-failed"));
      element.src = url;
    });
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      source: image,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/**
 * Redraw one photograph as a JPEG that fits the upload budget.
 *
 * Throws a sentence a student can read when the browser cannot decode the file,
 * or when even the smallest attempt is over the limit. It never silently sends
 * an oversized image.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (typeof document === "undefined") {
    throw new Error("Photographs can only be prepared in a browser.");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("Only photographs can be analysed. Video is not processed.");
  }

  let drawable: Drawable;
  try {
    drawable = await loadDrawable(file);
  } catch {
    throw new Error("This browser could not decode that photograph. Try a JPEG or PNG.");
  }

  try {
    for (const attempt of ATTEMPTS) {
      const size = fitWithin(drawable.width, drawable.height, attempt.maxEdge);
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;

      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("This browser could not prepare the photograph for analysis.");
      }
      // White backing: a transparent PNG would otherwise composite to black.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size.width, size.height);
      context.drawImage(drawable.source, 0, 0, size.width, size.height);

      const dataUrl = canvas.toDataURL("image/jpeg", attempt.quality);
      const bytes = dataUrlBytes(dataUrl);

      if (bytes > 0 && bytes <= MAX_IMAGE_BYTES) {
        return {
          dataUrl,
          bytes,
          width: size.width,
          height: size.height,
          originalBytes: file.size,
        };
      }
    }
  } finally {
    drawable.release();
  }

  throw new Error(
    `That photograph is still over ${Math.round(MAX_IMAGE_BYTES / 1024)} KB after resizing. Try a smaller image.`,
  );
}

/** Human-readable size, for the "reduced before upload" note. */
export function formatKilobytes(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export type SavedObservationReadings = {
  values: Record<string, string>;
  rowCount: number;
};

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function readSavedObservation(
  storage: StorageLike,
  key: string,
): SavedObservationReadings | null {
  try {
    const saved = JSON.parse(storage.getItem(key) ?? "null") as Partial<SavedObservationReadings> | null;
    if (!saved || !saved.values || typeof saved.values !== "object") return null;
    if (typeof saved.rowCount !== "number" || saved.rowCount < 1 || saved.rowCount > 50) return null;
    return {
      values: Object.fromEntries(
        Object.entries(saved.values).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      rowCount: Math.floor(saved.rowCount),
    };
  } catch {
    return null;
  }
}

export function writeSavedObservation(
  storage: StorageLike,
  key: string,
  reading: SavedObservationReadings,
): boolean {
  try {
    storage.setItem(key, JSON.stringify(reading));
    return true;
  } catch {
    return false;
  }
}

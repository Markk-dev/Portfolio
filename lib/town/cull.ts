// 2D camera frustum culling, uniform spatial-grid chunking, and adaptive device budgets for the town renderer.

export type Frustum = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
};

/** Fast AABB overlap test between a world-space box and the active camera frustum. */
export const inFrustum = (f: Frustum, x: number, y: number, w: number, h: number, pad = 0): boolean =>
  x < f.x + f.w + pad && y < f.y + f.h + pad && x + w > f.x - pad && y + h > f.y - pad;

/** Point-in-frustum test with symmetric margin `pad` (in world pixels). */
export const pointInFrustum = (f: Frustum, x: number, y: number, pad = 0): boolean =>
  x >= f.x - pad && y >= f.y - pad && x <= f.x + f.w + pad && y <= f.y + f.h + pad;

type Entry<T> = { item: T; x: number; y: number; w: number; h: number; stamp: number };

/**
 * Uniform 2D spatial grid for static world props (trees, buildings, lamps, flowers).
 * Queries visit only the chunks intersecting the camera frustum and deduplicate multi-chunk
 * items via a monotonic stamp, avoiding per-frame Set/array allocations.
 */
export class SpatialGrid<T> {
  readonly cellSize: number;
  readonly cols: number;
  readonly rows: number;
  private readonly cells: Entry<T>[][];
  private stamp = 0;

  constructor(worldWidth: number, worldHeight: number, cellSize = 128) {
    this.cellSize = cellSize;
    this.cols = Math.max(1, Math.ceil(worldWidth / cellSize));
    this.rows = Math.max(1, Math.ceil(worldHeight / cellSize));
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
  }

  insert(item: T, x: number, y: number, w: number, h: number) {
    const entry: Entry<T> = { item, x, y, w, h, stamp: 0 };
    const c0 = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cellSize)));
    const r0 = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cellSize)));
    const c1 = Math.max(0, Math.min(this.cols - 1, Math.floor((x + w) / this.cellSize)));
    const r1 = Math.max(0, Math.min(this.rows - 1, Math.floor((y + h) / this.cellSize)));
    for (let r = r0; r <= r1; r++) {
      const rowOffset = r * this.cols;
      for (let c = c0; c <= c1; c++) this.cells[rowOffset + c].push(entry);
    }
  }

  /** Populates `out` with every item whose bounding box intersects `frustum`. */
  query(frustum: Frustum, out: T[], pad = 0): T[] {
    out.length = 0;
    const s = ++this.stamp;
    const minX = frustum.x - pad;
    const minY = frustum.y - pad;
    const maxX = frustum.x + frustum.w + pad;
    const maxY = frustum.y + frustum.h + pad;
    const c0 = Math.max(0, Math.floor(minX / this.cellSize));
    const r0 = Math.max(0, Math.floor(minY / this.cellSize));
    const c1 = Math.min(this.cols - 1, Math.floor(maxX / this.cellSize));
    const r1 = Math.min(this.rows - 1, Math.floor(maxY / this.cellSize));
    for (let r = r0; r <= r1; r++) {
      const rowOffset = r * this.cols;
      for (let c = c0; c <= c1; c++) {
        const bucket = this.cells[rowOffset + c];
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (e.stamp === s) continue;
          e.stamp = s;
          if (e.x < maxX && e.y < maxY && e.x + e.w > minX && e.y + e.h > minY) {
            out.push(e.item);
          }
        }
      }
    }
    return out;
  }
}

/** Zero-allocation in-place compaction for transient particle pools. */
export function compactInPlace<T>(items: T[], keep: (item: T) => boolean): void {
  let write = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (keep(item)) items[write++] = item;
  }
  items.length = write;
}

export type DeviceProfile = {
  /** Cap on backing-store DPR so nearest-neighbor pixel art never over-renders at 3x on constrained GPUs. */
  dprCap: number;
  /** Starts in lite post-FX mode on low-core, low-memory, or data-saver devices. */
  initialLite: boolean;
};

/** Probes hardware hints safely (SSR- and browser-safe) to size the backing canvas appropriately. */
export function detectDeviceProfile(): DeviceProfile {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return { dprCap: 2, initialLite: false };
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = nav.hardwareConcurrency ?? 8;
  const mem = nav.deviceMemory ?? 8;
  const saveData = Boolean(nav.connection?.saveData);
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const lowEnd = saveData || cores <= 4 || mem <= 4;
  return {
    // Nearest-neighbor pixel art uses integer zoom, so capping DPR at 2 (or 1.5 on low-end/mobile) cuts GPU fill-rate by 55-75% with no loss in sharpness.
    dprCap: lowEnd && coarse ? 1.5 : 2,
    initialLite: lowEnd && (coarse || saveData || cores <= 2),
  };
}

/**
 * Adaptive frame-time monitor: steps down optional post-FX (overlay dot pass, heavy blur parallax,
 * full-resolution sea columns, high slice counts) when a device sustains slow frames, and recovers
 * smoothly once frame times drop back under budget.
 */
export class FrameBudget {
  lite: boolean;
  private avgMs = 16.7;
  private slowMs = 0;
  private fastMs = 0;

  constructor(initialLite = false) {
    this.lite = initialLite;
  }

  sample(frameMs: number) {
    // Ignore tab-switch spikes (>120ms) so backgrounding never falsely downgrades quality.
    if (frameMs <= 0 || frameMs > 120) return;
    this.avgMs = this.avgMs * 0.9 + frameMs * 0.1;
    if (!this.lite) {
      if (this.avgMs > 28) {
        this.slowMs += frameMs;
        if (this.slowMs >= 1500) {
          this.lite = true;
          this.slowMs = 0;
          this.fastMs = 0;
        }
      } else {
        this.slowMs = Math.max(0, this.slowMs - frameMs);
      }
    } else {
      if (this.avgMs < 19) {
        this.fastMs += frameMs;
        if (this.fastMs >= 4000) {
          this.lite = false;
          this.fastMs = 0;
          this.slowMs = 0;
        }
      } else {
        this.fastMs = Math.max(0, this.fastMs - frameMs);
      }
    }
  }
}

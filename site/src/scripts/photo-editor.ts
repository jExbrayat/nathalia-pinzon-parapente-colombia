/** Mode « ajuster la photo » : déplacer au doigt ou à la souris, zoomer à deux doigts, à la molette ou aux boutons. */
import { requireElement } from './form-fields';
import { PHOTO_VIEW } from './gift-card-canvas';

/** Geste, en unités de la carte. `x` et `y` : point qui reste fixe pendant le zoom. */
export interface Gesture {
  dx?: number;
  dy?: number;
  zoom?: number;
  x?: number;
  y?: number;
}

const ZOOM_STEP = 1.25;
const KEY_STEP = 24;

export class PhotoEditor {
  readonly canvas: HTMLCanvasElement;
  private readonly pointers = new Map<number, { x: number; y: number }>();

  constructor(
    private readonly dialog: HTMLDialogElement,
    private readonly onGesture: (gesture: Gesture) => void,
  ) {
    this.canvas = requireElement(dialog, 'canvas');
    const { canvas } = this;
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, this.position(event));
    });
    canvas.addEventListener('pointermove', (event) => this.move(event));
    for (const type of ['pointerup', 'pointercancel'] as const) {
      canvas.addEventListener(type, ({ pointerId }) => this.pointers.delete(pointerId));
    }
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        // `ctrlKey` : pincement sur un pavé tactile, avec des valeurs bien plus petites.
        const speed = event.ctrlKey ? 0.01 : 0.0015;
        onGesture({ zoom: Math.exp(-event.deltaY * speed), ...this.position(event) });
      },
      { passive: false },
    );
    canvas.addEventListener('keydown', (event) => {
      const gestures: Record<string, Gesture> = {
        ArrowLeft: { dx: -KEY_STEP },
        ArrowRight: { dx: KEY_STEP },
        ArrowUp: { dy: -KEY_STEP },
        ArrowDown: { dy: KEY_STEP },
        '+': { zoom: ZOOM_STEP },
        '-': { zoom: 1 / ZOOM_STEP },
      };
      const gesture = gestures[event.key];
      if (!gesture) return;
      event.preventDefault();
      onGesture(gesture);
    });
    requireElement(dialog, '[data-zoom-in]').addEventListener('click', () => onGesture({ zoom: ZOOM_STEP }));
    requireElement(dialog, '[data-zoom-out]').addEventListener('click', () => onGesture({ zoom: 1 / ZOOM_STEP }));
    requireElement(dialog, '[data-photo-done]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => this.pointers.clear());
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }
  open(): void {
    if (!this.dialog.open) this.dialog.showModal();
  }

  private position({ clientX, clientY }: MouseEvent): { x: number; y: number } {
    const { left, top, height } = this.canvas.getBoundingClientRect();
    const scale = PHOTO_VIEW.h / height;
    return { x: PHOTO_VIEW.x + (clientX - left) * scale, y: PHOTO_VIEW.y + (clientY - top) * scale };
  }

  private move(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    const before = this.summary();
    this.pointers.set(event.pointerId, this.position(event));
    const after = this.summary();
    this.onGesture({
      dx: after.x - before.x,
      dy: after.y - before.y,
      zoom: before.spread ? after.spread / before.spread : 1,
      x: after.x,
      y: after.y,
    });
  }

  /** Centre des doigts posés, et leur écartement (0 avec un seul doigt). */
  private summary(): { x: number; y: number; spread: number } {
    const points = [...this.pointers.values()];
    const x = points.reduce((sum, point) => sum + point.x, 0) / points.length;
    const y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    const spread = points.reduce((sum, point) => sum + Math.hypot(point.x - x, point.y - y), 0) / points.length;
    return { x, y, spread };
  }
}

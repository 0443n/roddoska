import type { Status } from './api';

/** Touch needs a deliberate hold, otherwise the gesture belongs to the scroller. */
const HOLD_MS = 220;
const TOUCH_SLOP = 10;
const MOUSE_SLOP = 5;
const EDGE = 72;
const SCROLL_STEP = 14;

export const drag = $state({
  active: false,
  taskId: '',
  status: null as Status | null,
  index: 0,
  width: 0,
  height: 0,
  x: 0,
  y: 0,
  grabX: 0,
  grabY: 0,
  /** Lets cards ignore the click the browser fires right after a drop. */
  lastDropAt: 0,
});

export function droppedJustNow(): boolean {
  return Date.now() - drag.lastDropAt < 200;
}

export interface DraggableOptions {
  id: string;
  status: Status;
  onDrop: (status: Status, index: number) => void;
}

function reset() {
  drag.active = false;
  drag.taskId = '';
  drag.status = null;
  drag.index = 0;
}

function preventScroll(event: TouchEvent) {
  event.preventDefault();
}

/**
 * Pointer-driven card dragging. Deliberately not HTML5 drag-and-drop, which
 * does not fire on touch devices at all.
 */
export function draggable(node: HTMLElement, options: DraggableOptions) {
  let current = options;
  let pointerId = -1;
  let startX = 0;
  let startY = 0;
  let hold: ReturnType<typeof setTimeout> | undefined;
  let dragging = false;
  let frame = 0;

  function locate(x: number, y: number) {
    const under = document.elementFromPoint(x, y);
    const column = under?.closest<HTMLElement>('[data-column]');
    if (!column) return; // outside the board: keep the last valid target

    const list = column.querySelector<HTMLElement>('[data-cards]') ?? column;
    const cards = [...list.querySelectorAll<HTMLElement>('[data-card]')].filter(
      (card) => card.dataset.card !== drag.taskId,
    );

    let index = cards.length;
    for (let i = 0; i < cards.length; i += 1) {
      const rect = cards[i].getBoundingClientRect();
      if (y < rect.top + rect.height / 2) {
        index = i;
        break;
      }
    }

    drag.status = column.dataset.column as Status;
    drag.index = index;
  }

  /** Scrolls `el` vertically if it has any travel left. */
  function nudge(el: HTMLElement, delta: number): boolean {
    const before = el.scrollTop;
    el.scrollTop = before + delta;
    return el.scrollTop !== before;
  }

  /**
   * The column under the pointer gets first refusal. Only once its own list
   * has bottomed out - or topped out - does the scroll pass to the page, so
   * dragging past a tall column reaches its far end instead of skating over
   * it to whatever is behind.
   */
  function scrollVertically(): void {
    const under = document.elementFromPoint(drag.x, drag.y);
    // Via the column rather than the list, so hovering the column header -
    // which sits outside the scroller - still counts as "at the top".
    const list = under?.closest('[data-column]')?.querySelector<HTMLElement>('[data-cards]');

    if (list) {
      const rect = list.getBoundingClientRect();
      if (drag.y < rect.top + EDGE && nudge(list, -SCROLL_STEP)) return;
      if (drag.y > rect.bottom - EDGE && nudge(list, SCROLL_STEP)) return;
    }

    // The shell itself does not scroll, but a pane around the board might.
    if (drag.y < EDGE) scrollBy(0, -SCROLL_STEP);
    else if (drag.y > innerHeight - EDGE) scrollBy(0, SCROLL_STEP);
  }

  function autoScroll() {
    if (!dragging) return;

    scrollVertically();

    const strip = document.querySelector<HTMLElement>('[data-board]');
    if (strip && strip.scrollWidth > strip.clientWidth) {
      const rect = strip.getBoundingClientRect();
      if (drag.x < rect.left + EDGE) strip.scrollLeft -= SCROLL_STEP;
      else if (drag.x > rect.right - EDGE) strip.scrollLeft += SCROLL_STEP;
    }

    frame = requestAnimationFrame(autoScroll);
  }

  function begin(x: number, y: number) {
    dragging = true;
    const rect = node.getBoundingClientRect();
    drag.active = true;
    drag.taskId = current.id;
    drag.status = current.status;
    drag.width = rect.width;
    drag.height = rect.height;
    drag.x = x;
    drag.y = y;

    document.body.style.userSelect = 'none';
    // touch-action alone is not enough once a scroll could have started.
    addEventListener('touchmove', preventScroll, { passive: false });
    navigator.vibrate?.(8);

    locate(x, y);
    frame = requestAnimationFrame(autoScroll);
  }

  function detach() {
    clearTimeout(hold);
    cancelAnimationFrame(frame);
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerup', onPointerUp);
    removeEventListener('pointercancel', onPointerCancel);
    removeEventListener('touchmove', preventScroll);
    removeEventListener('keydown', onKeyDown);
    document.body.style.userSelect = '';
    pointerId = -1;
  }

  function finish(commit: boolean) {
    const status = drag.status;
    const index = drag.index;
    const dropped = dragging && commit;
    if (dragging) drag.lastDropAt = Date.now();
    dragging = false;
    detach();
    reset();
    if (dropped && status) current.onDrop(status, index);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') finish(false);
  }

  function onPointerMove(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;

    if (!dragging) {
      const slop = event.pointerType === 'mouse' ? MOUSE_SLOP : TOUCH_SLOP;
      const travelled = Math.hypot(event.clientX - startX, event.clientY - startY);
      if (travelled <= slop) return;
      // A touch that moves before the hold elapses is a scroll, not a drag.
      if (event.pointerType !== 'mouse') {
        detach();
        return;
      }
      begin(event.clientX, event.clientY);
    }

    drag.x = event.clientX;
    drag.y = event.clientY;
    locate(event.clientX, event.clientY);
  }

  function onPointerUp(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    finish(true);
  }

  /// A cancelled pointer is the browser taking the gesture away - abandon the
  /// drag rather than committing a move the user never completed.
  function onPointerCancel(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    finish(false);
  }

  function onPointerDown(event: PointerEvent) {
    if (pointerId !== -1) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if ((event.target as HTMLElement).closest('[data-no-drag]')) return;

    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;

    const rect = node.getBoundingClientRect();
    drag.grabX = event.clientX - rect.left;
    drag.grabY = event.clientY - rect.top;

    addEventListener('pointermove', onPointerMove);
    addEventListener('pointerup', onPointerUp);
    addEventListener('pointercancel', onPointerCancel);
    addEventListener('keydown', onKeyDown);

    if (event.pointerType !== 'mouse') {
      hold = setTimeout(() => begin(startX, startY), HOLD_MS);
    }
  }

  node.addEventListener('pointerdown', onPointerDown);

  return {
    update(next: DraggableOptions) {
      current = next;
    },
    destroy() {
      node.removeEventListener('pointerdown', onPointerDown);
      // Should not happen now that the dragged card stays mounted, but if this
      // node ever does vanish mid-gesture, abandon the drag instead of
      // committing it.
      if (dragging) finish(false);
      else detach();
    },
  };
}

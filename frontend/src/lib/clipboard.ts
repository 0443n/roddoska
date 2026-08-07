import type { Task } from './api';

/**
 * A task as plain text, in the shape an assistant reads best: the label as a
 * prefix on the title, then the body.
 *
 *     bug: Sessions expire an hour early
 *
 *     The cookie's Max-Age is set from ...
 */
export function taskToText(task: Task): string {
  const heading = task.label ? `${task.label}: ${task.title}` : task.title;
  const body = task.description.trim();
  return body ? `${heading}\n\n${body}` : heading;
}

/**
 * The async Clipboard API needs a secure context, which a self-hosted board on
 * a plain-http LAN address is not. Fall back to the old selection trick there.
 */
export async function copyText(text: string): Promise<boolean> {
  if (isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* denied or unavailable - try the fallback below */
    }
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  // Off-screen but still focusable; `display: none` would not be selectable.
  field.style.cssText = 'position:fixed;top:-1000px;opacity:0';
  document.body.append(field);

  try {
    field.select();
    field.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

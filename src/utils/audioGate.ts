/**
 * Single authoritative gate for ALL audio (SFX, BGM, countdown ticks, buzzers).
 * Audio is strictly permitted ONLY on `/display` (or `/projector`).
 * Silently mutes `/admin`, `/play`, `/`, and any other route.
 */
export function isDisplayAudioAllowed(): boolean {
  if (typeof window === 'undefined' || !window.location) {
    return false;
  }
  const path = (window.location.pathname || '').toLowerCase();
  const hash = (window.location.hash || '').replace(/^#/, '').split('?')[0].toLowerCase();
  const activePath = hash || path;
  return activePath.startsWith('/display') || activePath.startsWith('/projector');
}

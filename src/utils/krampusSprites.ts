/**
 * Centralized Krampus Sprite Registry & Contextual Pose Resolver
 * All 10 transparent PNGs live in `public/assets/krampus/`.
 */

export type KrampusPose =
  | 'key'
  | 'gift'
  | 'cinema'
  | 'lantern'
  | 'hourglass'
  | 'gavel'
  | 'poison'
  | 'dice'
  | 'gold'
  | 'chase';

export const KRAMPUS_SPRITES: Record<KrampusPose, string> = {
  key: '/assets/krampus/krampus_01_key.png',
  gift: '/assets/krampus/krampus_02_gift.png',
  cinema: '/assets/krampus/krampus_03_cinema.png',
  lantern: '/assets/krampus/krampus_04_lantern.png',
  hourglass: '/assets/krampus/krampus_05_hourglass.png',
  gavel: '/assets/krampus/krampus_06_gavel.png',
  poison: '/assets/krampus/krampus_07_poison.png',
  dice: '/assets/krampus/krampus_08_dice.png',
  gold: '/assets/krampus/krampus_09_gold.png',
  chase: '/assets/krampus/krampus_10_chase.png',
};

export const ALL_KRAMPUS_SPRITE_PATHS: string[] = Object.values(KRAMPUS_SPRITES);

export function getKrampusSprite(pose: KrampusPose): string {
  return KRAMPUS_SPRITES[pose] || KRAMPUS_SPRITES.gift;
}

/**
 * Global Urgent Timer Override helper:
 * Swaps the corner/side Krampus mascot dynamically to `hourglass` whenever a timed countdown
 * is <= 10s or timed out — unless explicitly exempted (e.g., Game 4 Part 2 staircase chase).
 */
export function resolveKrampusWithUrgency(
  basePose: KrampusPose,
  options?: {
    isUrgentOrTimeout?: boolean;
    exemptFromHourglass?: boolean;
  }
): string {
  if (options?.isUrgentOrTimeout && !options?.exemptFromHourglass) {
    return KRAMPUS_SPRITES.hourglass;
  }
  return getKrampusSprite(basePose);
}

let preloaded = false;

/**
 * Preload all 10 Krampus transparent PNGs once so there is zero flicker during phase switches.
 */
export function preloadKrampusSprites(): void {
  if (preloaded || typeof window === 'undefined' || typeof Image === 'undefined') {
    return;
  }
  preloaded = true;
  ALL_KRAMPUS_SPRITE_PATHS.forEach((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  });
}

import { KRAMPUS_SPRITES } from '../utils/krampusSprites';

/**
 * Central typed asset registry for THE KRAMPUS EVE.
 * Consolidates all raster art (backgrounds, characters, Krampus) and
 * extracted SVG vector elements from Design Draft 1 so components in
 * `/display`, `/play`, and `/admin` can import them safely.
 */

export const MANOR_TOKENS = {
  colors: {
    gold: '#F6C76A',
    brass: '#C89D54',
    cream: '#FFF6EA',
    parchment: '#F3E8D2',
    soft: '#E6D8C6',
    muted: '#CDBFB0',
    crimson: '#4A0E17',
    bgDark: '#120D0D',
    lose: '#FF9A9A',
  },
  houseLight: {
    team1: '#FCA5A5',
    team2: '#6EE7B7',
    team3: '#FDE68A',
    team4: '#7DD3FC',
  } as const,
  textShadowOnArt: '0 2px 0 rgba(0,0,0,0.55), 0 4px 16px rgba(0,0,0,0.95)',
} as const;

export const MANOR_ASSETS = {
  backgrounds: {
    lobby: '/assets/art/bg-lobby.webp',
    worldMap: '/assets/art/bg-world-map.webp',
    leaderboard: '/assets/art/bg-leaderboard.webp',
    game1Doors: '/assets/art/bg-game1-doors.webp',
    game2Cinema: '/assets/art/bg-game2-chrono.webp',
    game3ToyFactory: '/assets/art/bg-game3-toy.webp',
    game4Stairs: '/assets/art/bg-game4-lms.webp',
    manorExterior: '/art/manor-exterior.png',
    manorInterior: '/art/manor-interior.png',
    manorSnowy: '/art/manor-snowy.png',
    winterForest: '/art/winter-forest.png',
  },
  characters: {
    crimson: '/art/char-1.png',
    emerald: '/art/char-2.png',
    aurum: '/art/char-3.png',
    frostbite: '/art/char-4.png',
    mascotCrimson: '/assets/art/mascot-crimson.webp',
    mascotEmerald: '/assets/art/mascot-emerald.webp',
    krampusHost: KRAMPUS_SPRITES.gift,
    krampusAngryWebp: KRAMPUS_SPRITES.chase,
    krampusCutout: KRAMPUS_SPRITES.gift,
    krampusAngryCutout: KRAMPUS_SPRITES.chase,
  },
  elements: {
    doorArch: '/assets/elements/icon-door-arch.svg',
    crown: '/assets/elements/icon-crown.svg',
    bombTrap: '/assets/elements/icon-bomb-trap.svg',
    shieldTrap: '/assets/elements/icon-shield-trap.svg',
    shieldCrest: '/assets/elements/icon-shield-crest.svg',
    mirrorCracked: '/assets/elements/icon-mirror-cracked.svg',
    checkEmerald: '/assets/elements/icon-check-emerald.svg',
    checkBold: '/assets/elements/icon-check-bold.svg',
    qrPortal: '/assets/elements/icon-qr-portal.svg',
    cinemaCountdownRing: '/assets/elements/widget-cinema-countdown-ring.svg',
    mapTrailOverlay: '/assets/elements/overlay-map-trail.svg',
    filmGrainOverlay: '/assets/elements/overlay-film-grain.svg',
  },
} as const;

import { KRAMPUS_SPRITES } from '../utils/krampusSprites';

/** Natural width/height aspect ratio for char-1..char-4 full-body sprites. */
export const CHAR_ASPECT_RATIOS = [0.537, 0.472, 0.43, 0.646] as const;

export function getTeamCharacterAsset(teamNumber: number): {
  src: string;
  aspect: number;
} {
  const slot = ((Math.max(1, teamNumber) - 1) % 4) + 1;
  return {
    src: `/art/char-${slot}.png`,
    aspect: CHAR_ASPECT_RATIOS[slot - 1],
  };
}

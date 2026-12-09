import { LastManCurseId, LastManShopItemId } from '../types/game';

/**
 * Custom Asset Registry for Game 4 (Canva-cutout / transparent PNG drops).
 * Drop matching PNGs into `/public/assets/game4/` to override built-in SVG/CSS art automatically.
 */
export const GAME4_ASSETS = {
  goblet: '/assets/game4/goblet.png',
  tableBg: '/assets/game4/table-bg.png',
  diceBg: '/assets/game4/dice-bg.png',
  ladderBg: '/assets/game4/ladder-bg.png',
  curseIcons: {
    BLIND_GM: '/assets/game4/curse-icons/blind-gm.png',
    MUTE_TEAM: '/assets/game4/curse-icons/mute-team.png',
    FOREHEAD_PHONE: '/assets/game4/curse-icons/forehead-phone.png',
    PA_THONG_KO: '/assets/game4/curse-icons/pa-thong-ko.png',
    FREEZE_STATUE: '/assets/game4/curse-icons/freeze-statue.png',
  } as Record<LastManCurseId, string>,
  marketIcons: {
    CURSE_BOX: '/assets/game4/market-icons/curse-box.png',
    SNIPER_SHOT: '/assets/game4/market-icons/sniper-shot.png',
    MIRROR_SHIELD: '/assets/game4/market-icons/mirror-shield.png',
    HELL_CHAINS: '/assets/game4/market-icons/hell-chains.png',
    EXECUTIONER_BRIBE: '/assets/game4/market-icons/executioner-bribe.png',
    REVIVE_POTION: '/assets/game4/market-icons/revive-potion.png',
    JETPACK: '/assets/game4/market-icons/jetpack.png',
  } as Record<LastManShopItemId, string>,
} as const;

import React from 'react';
import { ElfId } from '../types/game';
import { ELVES } from '../logic/elfAuction';

interface ElfPortraitProps {
  elf: ElfId;
  className?: string;
}

/** Full-body elf, painted to stand next to the gangs' own characters. */
export const ElfPortrait: React.FC<ElfPortraitProps> = ({ elf, className }) => (
  <img src={`/assets/art/elves/${elf.toLowerCase()}.webp`} alt={ELVES[elf].name} className={className} draggable={false} />
);

import React, { useState } from 'react';
import { ElfAuctionState } from '../types/game';
import { ELF_BID_STEP, ELF_BUDGET, getNextElfBid } from '../logic/elfAuction';

/** The price being picked. It follows the auction up when another team passes it. */
export function useElfPrice(auction: ElfAuctionState | null | undefined) {
  const min = auction ? getNextElfBid(auction) : 0;
  const elf = auction?.current ?? null;
  const [picked, setPicked] = useState<{ elf: string | null; price: number }>({ elf, price: min });
  const price = picked.elf === elf ? Math.max(min, picked.price) : min;
  return { price, min, setPrice: (next: number) => setPicked({ elf, price: next }) };
}

interface ElfPriceStepperProps {
  price: number;
  min: number;
  onChange: (price: number) => void;
  disabled?: boolean;
  buttonClassName: string;
  priceClassName: string;
}

export const ElfPriceStepper: React.FC<ElfPriceStepperProps> = ({
  price,
  min,
  onChange,
  disabled = false,
  buttonClassName,
  priceClassName,
}) => (
  <div className="flex items-center justify-between gap-3">
    <button
      type="button"
      aria-label={`ลด ${ELF_BID_STEP} ฿`}
      disabled={disabled || price <= min}
      onClick={() => onChange(price - ELF_BID_STEP)}
      className={buttonClassName}
    >
      −{ELF_BID_STEP}
    </button>
    <output className={priceClassName}>{price} ฿</output>
    <button
      type="button"
      aria-label={`เพิ่ม ${ELF_BID_STEP} ฿`}
      disabled={disabled || price >= ELF_BUDGET}
      onClick={() => onChange(price + ELF_BID_STEP)}
      className={buttonClassName}
    >
      +{ELF_BID_STEP}
    </button>
  </div>
);

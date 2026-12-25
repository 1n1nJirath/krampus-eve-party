import React, { useEffect, useId, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { SafeActionButton } from '../SafeActionButton';
import '../../styles/gm.css';

const CONFIRM_MS = 4000;

type Kind = 'primary' | 'danger' | 'plain';

interface BtnProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onClick: () => void;
  kind?: Kind;
  /** Asks for a second press and shows this in the meantime. For steps that lose something. */
  confirm?: string | null;
  /** Shows the button as a switch that is on or off */
  on?: boolean;
  icon?: boolean;
}

export const Btn: React.FC<BtnProps> = ({
  onClick,
  kind,
  confirm,
  on,
  icon,
  className = '',
  children,
  ...rest
}) => {
  const [isAsking, setIsAsking] = useState(false);
  useEffect(() => {
    if (!isAsking) return;
    const id = window.setTimeout(() => setIsAsking(false), CONFIRM_MS);
    return () => window.clearTimeout(id);
  }, [isAsking]);
  // The question goes away with the thing it asked about
  useEffect(() => setIsAsking(false), [confirm]);

  return (
    <SafeActionButton
      {...rest}
      showSpinner={false}
      cooldownMs={250}
      data-kind={kind}
      data-size={icon ? 'icon' : undefined}
      data-asking={isAsking || undefined}
      aria-pressed={on}
      className={`gm-btn ${className}`}
      onClick={() => {
        if (confirm && !isAsking) {
          setIsAsking(true);
          return;
        }
        setIsAsking(false);
        onClick();
      }}
    >
      {isAsking ? confirm : children}
    </SafeActionButton>
  );
};

interface SegProps<T extends string | number> {
  label: string;
  value: T | undefined;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** One choice out of a few. */
export function Seg<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
}: SegProps<T>) {
  return (
    <div className="gm-seg" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          disabled={disabled}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export const Stepper: React.FC<{
  label: string;
  value: string | number;
  onStep: (direction: 1 | -1) => void;
  canDown?: boolean;
  canUp?: boolean;
}> = ({ label, value, onStep, canDown = true, canUp = true }) => (
  <div className="gm-between">
    <span>{label}</span>
    <div className="gm-step">
      <button
        type="button"
        className="gm-btn"
        data-size="icon"
        disabled={!canDown}
        aria-label={`ลด${label}`}
        onClick={() => onStep(-1)}
      >
        <Minus size={18} />
      </button>
      <output>{value}</output>
      <button
        type="button"
        className="gm-btn"
        data-size="icon"
        disabled={!canUp}
        aria-label={`เพิ่ม${label}`}
        onClick={() => onStep(1)}
      >
        <Plus size={18} />
      </button>
    </div>
  </div>
);

export const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="gm-field" style={{ display: 'block' }}>
    <span>{label}</span>
    {children}
  </label>
);

/** A text box that saves when the GM leaves it, so half-typed words never reach the game. */
export const TextBox: React.FC<{
  value: string;
  onSave: (value: string) => void;
  label: string;
  hideLabel?: boolean;
  multiline?: boolean;
  type?: 'text' | 'number';
}> = ({ value, onSave, label, hideLabel, multiline, type = 'text' }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const save = () => {
    if (draft !== value) onSave(draft);
  };
  const Tag = multiline ? 'textarea' : 'input';
  const box = (
    <Tag
      className="gm-input"
      aria-label={hideLabel ? label : undefined}
      type={multiline ? undefined : type}
      value={draft}
      onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setDraft(e.target.value)
      }
      onBlur={save}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !multiline) save();
      }}
    />
  );
  return hideLabel ? box : <Field label={label}>{box}</Field>;
};

export const Sheet: React.FC<{
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ title, onClose, wide, children }) => {
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="gm gm-shade" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className="gm-sheet"
        data-wide={wide || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
      >
        <header>
          <h2 id={id}>{title}</h2>
          <button
            type="button"
            className="gm-btn"
            data-kind="plain"
            data-size="icon"
            aria-label="ปิด"
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
};

export const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section className="gm-section">
    <h3>{title}</h3>
    <div className="gm-stack">{children}</div>
  </section>
);

/** A list to pick from where the first line means "leave it to the game". */
export function Pick<T extends string | number>({
  label,
  auto,
  value,
  options,
  onChange,
}: {
  label: string;
  auto: string;
  value: T | undefined;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <label className="gm-field">
      <span>{label}</span>
      <select
        className="gm-input"
        value={value ?? ''}
        onChange={(e) => onChange(options.find(([id]) => String(id) === e.target.value)?.[0])}
      >
        <option value="">{auto}</option>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

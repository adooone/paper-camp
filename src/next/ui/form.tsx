import type { ReactNode } from 'react';
import styles from './form.module.css';

export function SheetBody({ children }: { children: ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}

export function SheetActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  disabled?: boolean;
}

// folk-ui's Input is a sketched field; the phone's is a plain stroked input.
export function Field({ label, value, onChange, onSubmit, placeholder, disabled }: FieldProps) {
  return (
    <input
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onSubmit?.();
      }}
      placeholder={placeholder}
      disabled={disabled}
      className={styles.field}
    />
  );
}

interface ChoiceChipsProps {
  label: string;
  options: readonly { value: string; label: string }[];
  value: string | undefined;
  onChange: (next: string) => void;
  disabled?: boolean;
}

export function ChoiceChips({ label, options, value, onChange, disabled }: ChoiceChipsProps) {
  return (
    <fieldset aria-label={label} disabled={disabled} className={styles.chips}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={option.value === value ? `${styles.chip} ${styles.chipActive}` : styles.chip}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

'use client';

import { tr, trNode } from '@/lib/tr';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { parseFrNumber, toFieldString } from '@/lib/formatting';
import { useForm } from './context';

type Common = { name: string; label: string; help?: ReactNode; className?: string };

function FieldMessage({ id, error, help }: { id: string; error?: string; help?: ReactNode }) {
  if (error) {
    return (
      <p id={id} className="mt-1 text-[12.5px] leading-[17px]" style={{ color: 'var(--danger)' }} role="alert">
        {tr(error)}
      </p>
    );
  }
  if (help) {
    return (
      <p id={id} className="meta mt-1">
        {trNode(help)}
      </p>
    );
  }
  return null;
}

/* ---------- NumericField (Partie B §7.2) ---------- */

export type NumericFieldProps = Common & {
  value: number | null;
  onChange: (v: number | null) => void;
  unit?: string;
  integer?: boolean;
  optional?: boolean;
  placeholder?: string;
  /** Curseur synchronisé (RangeField). */
  slider?: { min: number; max: number; step?: number };
  /** Facteur d'affichage : 100 pour saisir un pourcentage stocké en fraction. */
  scale?: number;
};

export function NumericField({ name, label, help, className, value, onChange, unit, integer, optional, placeholder, slider, scale = 1 }: NumericFieldProps) {
  const { idPrefix, errorFor, reportInvalid } = useForm();
  const id = `${idPrefix}-${name}`;
  const display = (v: number | null) => (v === null ? '' : toFieldString(Math.round(v * scale * 1e9) / 1e9));
  const [text, setText] = useState(display(value));
  const [localError, setLocalError] = useState<string | undefined>();
  const [prevValue, setPrevValue] = useState(value);

  // Synchronisation quand la valeur change de l'extérieur (réinitialisation, échange A/B, import).
  if (value !== prevValue) {
    setPrevValue(value);
    const p = parseFrNumber(text, { integer, optional });
    const current = p.ok ? (p.value === null ? null : p.value / scale) : undefined;
    if (current !== value) {
      setText(display(value));
      setLocalError(undefined);
    }
  }

  useEffect(() => {
    reportInvalid(name, Boolean(localError));
  }, [localError, name, reportInvalid]);
  useEffect(() => () => reportInvalid(name, false), [name, reportInvalid]);

  const commit = (raw: string) => {
    setText(raw);
    const p = parseFrNumber(raw, { integer: integer && scale === 1, optional });
    if (!p.ok) {
      setLocalError(p.message);
      return;
    }
    setLocalError(undefined);
    const v = p.value === null ? null : p.value / scale;
    setPrevValue(v);
    onChange(v);
  };

  const error = localError ?? errorFor(name);
  const msgId = `${id}-msg`;
  const sliderVal = value === null ? slider?.min ?? 0 : value * scale;

  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-1.5 flex items-baseline justify-between gap-2">
        <span>
          {tr(label)}
          {optional ? <span className="meta ml-1 font-normal">{tr("(facultatif)")}</span> : null}
        </span>
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          name={name}
          inputMode={integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          spellCheck={false}
          className="field"
          style={unit ? { paddingRight: `${Math.min(14 + unit.length * 7.5, 110)}px` } : undefined}
          value={text}
          placeholder={placeholder}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error || help ? msgId : undefined}
          onChange={(e) => commit(e.target.value)}
        />
        {unit ? (
          <span className="pointer-events-none absolute right-3 text-[13px] text-muted" aria-hidden="true">
            {tr(unit)}
          </span>
        ) : null}
      </div>
      {slider ? (
        <input
          type="range"
          aria-label={`${tr(label)} (${tr('curseur')})`}
          min={slider.min}
          max={slider.max}
          step={slider.step ?? 1}
          value={Math.min(slider.max, Math.max(slider.min, sliderVal))}
          onChange={(e) => commit(e.target.value)}
          className="mt-2 w-full"
          style={{ accentColor: 'var(--accent-solid)' }}
        />
      ) : null}
      <FieldMessage id={msgId} error={error} help={help} />
    </div>
  );
}

/* ---------- ToggleField ---------- */

export function ToggleField({ name, label, help, className, checked, onChange }: Common & { checked: boolean; onChange: (v: boolean) => void }) {
  const { idPrefix } = useForm();
  const id = `${idPrefix}-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="flex min-h-[40px] cursor-pointer items-center gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="h-[18px] w-[18px] flex-none"
          style={{ accentColor: 'var(--accent-solid)' }}
          aria-describedby={help ? `${id}-msg` : undefined}
        />
        <span className="label">{tr(label)}</span>
      </label>
      {help ? (
        <p id={`${id}-msg`} className="meta -mt-1 ml-[30px]">
          {trNode(help)}
        </p>
      ) : null}
    </div>
  );
}

/* ---------- Segmented (2–4 options exclusives) ---------- */

export function Segmented<T extends string>({
  name, label, help, className, value, options, onChange,
}: Common & { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { idPrefix } = useForm();
  const id = `${idPrefix}-${name}`;
  return (
    <div className={className} role="group" aria-labelledby={`${id}-lbl`}>
      <div id={`${id}-lbl`} className="label mb-1.5">
        {tr(label)}
      </div>
      <div className="seg">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
            {tr(o.label)}
          </button>
        ))}
      </div>
      {help ? <p className="meta mt-1">{trNode(help)}</p> : null}
    </div>
  );
}

/* ---------- SelectField (listes longues) ---------- */

export function SelectField<T extends string>({
  name, label, help, className, value, options, onChange,
}: Common & { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { idPrefix } = useForm();
  const id = `${idPrefix}-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-1.5 block">
        {tr(label)}
      </label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {tr(o.label)}
          </option>
        ))}
      </select>
      {help ? <p className="meta mt-1">{trNode(help)}</p> : null}
    </div>
  );
}

export function TextField({ name, label, help, className, value, onChange, placeholder, type = 'text' }: Common & { value: string; onChange: (v: string) => void; placeholder?: string; type?: 'text' | 'date' | 'datetime-local' }) {
  const { idPrefix, errorFor } = useForm();
  const id = `${idPrefix}-${name}`;
  const error = errorFor(name);
  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-1.5 block">
        {tr(label)}
      </label>
      <input
        id={id}
        type={type}
        className="field"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error || help ? `${id}-msg` : undefined}
      />
      <FieldMessage id={`${id}-msg`} error={error} help={help} />
    </div>
  );
}

/* ---------- Groupes ---------- */

export function InputSection({ title, children, cols = 2 }: { title: string; children: ReactNode; cols?: 1 | 2 | 3 }) {
  const grid = cols === 1 ? '' : cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="micro mb-3 p-0 text-muted">{tr(title)}</legend>
      <div className={`grid grid-cols-1 gap-x-4 gap-y-3 ${grid}`}>{children}</div>
    </fieldset>
  );
}

/** Options avancées repliées, avec compteur et résumé des valeurs appliquées (Partie B §7.1). */
export function AdvancedOptions({ title, active, summary, children, defaultOpen = false }: { title: string; active: number; summary?: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="disclosure rounded-xl border border-line bg-input px-3" open={defaultOpen || undefined}>
      <summary>
        <ChevronRight size={16} aria-hidden="true" className="chev text-muted" />
        <span className="flex-1">{tr(title)}</span>
        {active > 0 ? (
          <span className="tag" style={{ color: 'var(--accent)' }}>
            {active}{tr(" actif")}{active > 1 ? 's' : ''}
          </span>
        ) : (
          <span className="meta">{tr("aucun")}</span>
        )}
      </summary>
      {summary && active > 0 ? <p className="meta -mt-1 mb-2">{tr(summary)}</p> : null}
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 pt-1 pb-4 sm:grid-cols-2">{children}</div>
    </details>
  );
}

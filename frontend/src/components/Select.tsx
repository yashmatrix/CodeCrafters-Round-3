import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronsUpDown } from 'lucide-react';

export type Tone = 'confirmed' | 'unclear' | 'missing' | 'low' | 'medium' | 'high' | 'plain';

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
  tone?: Tone;
  disabled?: boolean;
  hint?: string;
}

interface Props<T extends string | number> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  label: string;
  variant?: 'field' | 'pill';
  id?: string;
  className?: string;
}

interface Position { left: number; top?: number; bottom?: number; minWidth: number }

export default function Select<T extends string | number>({ value, options, onChange, label, variant = 'field', id, className = '' }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<Position | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const menu = useRef<HTMLUListElement | null>(null);
  const listId = useId();
  const selected = options.find((option) => option.value === value) ?? options[0];

  function place() {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const flip = window.innerHeight - rect.bottom < 240 && rect.top > 240;
    setPosition({
      left: Math.min(rect.left, window.innerWidth - 232),
      minWidth: Math.max(rect.width, 168),
      ...(flip ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
    });
  }

  function openMenu() {
    place();
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }

  function choose(option: SelectOption<T>) {
    if (option.disabled) return;
    onChange(option.value);
    close();
  }

  function move(step: 1 | -1, from = active) {
    let next = from;
    for (let count = 0; count < options.length; count += 1) {
      next = (next + step + options.length) % options.length;
      if (!options[next].disabled) return setActive(next);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (trigger.current?.contains(target) || menu.current?.contains(target)) return;
      setOpen(false);
    };
    const onMove = (event: Event) => { if (!menu.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open) menu.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) { event.preventDefault(); openMenu(); }
      return;
    }
    if (event.key === 'ArrowDown') { event.preventDefault(); move(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1); }
    else if (event.key === 'Home') { event.preventDefault(); move(1, -1); }
    else if (event.key === 'End') { event.preventDefault(); move(-1, 0); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(options[active]); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === 'Tab') setOpen(false);
  }

  return (
    <span className={`select select-${variant} tone-${selected.tone ?? 'plain'} ${className}`}>
      <button
        ref={trigger}
        id={id}
        type="button"
        className="select-trigger"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        {variant === 'field' && <i className="select-dot" aria-hidden="true" />}
        <span className="select-value">{selected.label}</span>
        <ChevronsUpDown size={14} strokeWidth={1.75} className="select-caret" aria-hidden="true" />
      </button>
      {open && position && createPortal(
        <ul
          ref={menu}
          id={listId}
          role="listbox"
          aria-label={label}
          className="select-menu"
          style={{ left: position.left, top: position.top, bottom: position.bottom, minWidth: position.minWidth }}
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((option, index) => (
            <li
              key={String(option.value)}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={option.value === value}
              aria-disabled={option.disabled || undefined}
              data-active={index === active}
              className={`select-option tone-${option.tone ?? 'plain'}`}
              onMouseEnter={() => !option.disabled && setActive(index)}
              onClick={() => choose(option)}
            >
              <i className="select-dot" aria-hidden="true" />
              <span className="select-option-text">
                <span>{option.label}</span>
                {option.disabled && option.hint && <small>{option.hint}</small>}
              </span>
              {option.value === value && <Check size={14} strokeWidth={2} className="select-check" aria-hidden="true" />}
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </span>
  );
}

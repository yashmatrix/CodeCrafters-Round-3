import { useRef, useState } from 'react';

async function copy(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = value;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand('copy');
    field.remove();
    return ok;
  }
}

interface Props { text: string; label: string; disabled?: boolean; primary?: boolean }

export default function CopyButton({ text, label, disabled, primary }: Props) {
  const [state, setState] = useState<'' | 'Copied' | 'Copy failed'>('');
  const timer = useRef(0);

  async function run() {
    setState((await copy(text)) ? 'Copied' : 'Copy failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState(''), 2000);
  }

  return (
    <>
      <button type="button" className={primary ? 'primary-button' : 'share-button'} disabled={disabled} onClick={() => void run()}>
        {state || label}
      </button>
      <span className="sr-only" aria-live="polite">{state && `${label}: ${state}`}</span>
    </>
  );
}

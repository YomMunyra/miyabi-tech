"use client";

// Quantity stepper for cart lines: − / number input / +. Clamps to [1, max]
// and only reports changes that differ from the current value.

import { useState } from "react";

export function QuantityStepper({
  value,
  max,
  onChange,
  disabled,
}: {
  value: number;
  max: number;
  onChange: (quantity: number) => void;
  disabled?: boolean;
}) {
  const [input, setInput] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);

  // Keep the input in sync when the parent's value changes (e.g. after a
  // mutation refreshes the page data) — the recommended "adjust state during
  // render" pattern, so no effect is needed.
  if (lastValue !== value) {
    setLastValue(value);
    setInput(String(value));
  }

  function clamp(next: number): number {
    if (!Number.isInteger(next)) return value;
    return Math.max(1, Math.min(Math.max(1, max), next));
  }

  function commit(next: number) {
    const clamped = clamp(next);
    setInput(String(clamped));
    if (clamped !== value) onChange(clamped);
  }

  const step =
    "flex h-9 w-9 items-center justify-center rounded-md border border-zinc-300 text-lg transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label="Quantity">
      <button type="button" className={step} onClick={() => commit(value - 1)} disabled={disabled || value <= 1} aria-label="Decrease quantity">
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={input}
        disabled={disabled}
        onChange={(event) => setInput(event.target.value)}
        onBlur={(event) => commit(Number(event.target.value))}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
        className="h-9 w-14 rounded-md border border-zinc-300 text-center font-mono text-sm focus:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-steel-400 dark:focus-visible:outline-steel-400"
        aria-label="Quantity value"
      />
      <button type="button" className={step} onClick={() => commit(value + 1)} disabled={disabled || value >= max} aria-label="Increase quantity">
        +
      </button>
    </div>
  );
}

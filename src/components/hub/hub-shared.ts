"use client";

import { useCallback, useState, type SyntheticEvent } from "react";

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export interface FormattedTime {
  iso: string;
  text: string;
}

/** Formats an epoch timestamp or ISO string into a `<time dateTime>` pair using a shared `Intl.DateTimeFormat`. */
export function formatSemanticDate(value: number | string): FormattedTime | null {
  const ms = typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  const date = new Date(ms);
  return {
    iso: date.toISOString(),
    text: DATE_FORMATTER.format(date),
  };
}

/** Formats an epoch timestamp or ISO string with date and time into a `<time dateTime>` pair. */
export function formatSemanticDateTime(value: number | string): FormattedTime | null {
  const ms = typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  const date = new Date(ms);
  return {
    iso: date.toISOString(),
    text: DATE_TIME_FORMATTER.format(date),
  };
}

/**
 * Tracks `:user-invalid` state per named field so controlled React inputs keep
 * `aria-invalid` synchronized with browser `:user-invalid` without premature errors.
 */
export function useFormValidity() {
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});

  const handleFieldEvent = useCallback((event: SyntheticEvent<HTMLElement>) => {
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) &&
      !(target instanceof HTMLTextAreaElement) &&
      !(target instanceof HTMLSelectElement)
    ) {
      return;
    }

    const key = target.name || target.id;
    if (!key) return;

    let nextInvalid = false;
    try {
      nextInvalid = target.matches(":user-invalid");
    } catch {
      nextInvalid = !target.validity.valid;
    }

    if (event.type === "input") {
      setInvalidFields((prev) => (prev[key] && !nextInvalid ? { ...prev, [key]: false } : prev));
      return;
    }

    setInvalidFields((prev) => (prev[key] === nextInvalid ? prev : { ...prev, [key]: nextInvalid }));
  }, []);

  const resetValidity = useCallback(() => {
    setInvalidFields({});
  }, []);

  const isFieldInvalid = useCallback(
    (key: string) => Boolean(invalidFields[key]),
    [invalidFields],
  );

  return { handleFieldEvent, resetValidity, isFieldInvalid };
}

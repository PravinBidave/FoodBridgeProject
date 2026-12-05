/** datetime-local input <-> ISO (UTC) conversion helpers. */
export function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const offsetMs = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function fromDatetimeLocal(value: string): string {
  return new Date(value).toISOString();
}

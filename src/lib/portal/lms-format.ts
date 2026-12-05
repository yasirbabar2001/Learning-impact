/** Session dates: "12 Jan 2027" or "12 Jan 2027, 10:00". */
export const when = (iso: string) => {
  const d = new Date(iso.length === 10 ? `${iso}T00:00` : iso);
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(iso.length > 10 ? { hour: "2-digit", minute: "2-digit" } : {}) });
};
export const MODES = { onsite: "On-site", virtual: "Live online", hybrid: "Hybrid" } as const;
/** Today plus n days, as YYYY-MM-DD. */
export const dateIn = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

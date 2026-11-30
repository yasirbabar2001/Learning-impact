/**
 * Page backdrop for the light navy & white theme: a soft, static wash of blue and teal on white.
 * (The old animated canvas suited the dark theme; a still background is lighter and faster.)
 */
export function Aurora() {
  return (
    <div className="aurora" aria-hidden="true">
      <div className="aurora__grid" />
    </div>
  );
}

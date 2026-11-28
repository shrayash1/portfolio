/** A small HUD meter (e.g. Confidence): label, a bar filled to the value (0-100), the number. */
export function Meter({ label, value }: { label: string; value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>
      <span className="label">{label}</span>
      <span className="bar"><i style={{ width: `${v}%` }} /></span>
      <b>{v}</b>
    </div>
  );
}

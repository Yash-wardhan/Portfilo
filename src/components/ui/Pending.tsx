/** Shown where a fact has not been verified yet (a null in content/site.ts). */
export function Pending({ what }: { what: string }) {
  return (
    <span className="font-mono text-xs tracking-wide text-mute/70">
      {what} to be confirmed
    </span>
  );
}

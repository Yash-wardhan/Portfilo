import Image from "next/image";

type Props = { kind: "browser" | "phone"; src: string | null; name: string; url?: string };

/** Browser window or phone bezel around a project screenshot (or a placeholder until one exists). */
export function DeviceFrame({ kind, src, name, url }: Props) {
  const screen = src ? (
    <Image src={src} alt={`${name} screenshot`} fill sizes="(min-width: 1024px) 40rem, 100vw" className="object-cover object-top" />
  ) : (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[linear-gradient(180deg,#1d2025,#16181c)]">
      <span className="text-lg font-medium tracking-tight text-paper/80">{name}</span>
      <span className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-mute/70">Screenshot pending</span>
    </div>
  );

  if (kind === "phone") {
    return (
      <div className="mx-auto w-[15rem] rounded-[2.2rem] border border-paper/15 bg-graphite p-2 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)]">
        <div className="relative aspect-[9/19] overflow-hidden rounded-[1.7rem] bg-ink">
          {screen}
          <span aria-hidden className="absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-paper/15 bg-graphite shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)]">
      <div className="flex h-9 items-center gap-4 border-b border-line px-4">
        <span className="flex gap-1.5" aria-hidden>
          <i className="h-2 w-2 rounded-full bg-paper/20" />
          <i className="h-2 w-2 rounded-full bg-paper/20" />
          <i className="h-2 w-2 rounded-full bg-paper/20" />
        </span>
        <span className="h-5 flex-1 truncate rounded bg-ink/70 px-3 font-mono text-[0.65rem] leading-5 text-mute">
          {url ?? name.toLowerCase().replace(/\s+/g, "-")}
        </span>
      </div>
      <div className="relative aspect-[16/10] bg-ink">{screen}</div>
    </div>
  );
}

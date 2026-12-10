import Image from "next/image";
import { avatarUrl } from "@/lib/dicebear";

interface AvatarProps {
  seed: string;
  name: string;
  size?: number;
  className?: string;
}

/** DiceBear avatar (free, keyless, deterministic from the seed). */
export function Avatar({ seed, name, size = 40, className = "" }: AvatarProps) {
  return (
    <Image
      src={avatarUrl(seed)}
      alt={`${name}'s avatar`}
      width={size}
      height={size}
      loading="lazy"
      unoptimized
      className={`inline-block shrink-0 rounded-full border-2 border-ink bg-surface object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function AvatarStack({ voters, max = 4 }: { voters: { name: string; avatarSeed: string }[]; max?: number }) {
  const shown = voters.slice(0, max);
  const extra = voters.length - shown.length;
  return (
    <span className="flex items-center" aria-label={`${voters.length} voters`}>
      {shown.map((v, i) => (
        <span key={`${v.name}-${i}`} className={i === 0 ? "" : "-ml-2"}>
          <Avatar seed={v.avatarSeed} name={v.name} size={32} />
        </span>
      ))}
      {extra > 0 && (
        <span className="-ml-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-tan text-xs font-bold text-ink">
          +{extra}
        </span>
      )}
    </span>
  );
}

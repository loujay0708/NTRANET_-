import Image from "next/image";

type BrandMarkProps = {
  compact?: boolean;
  className?: string;
  dark?: boolean;
};

export function BrandMark({
  compact = false,
  className = "",
  dark = false,
}: BrandMarkProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <Image
        src="/brand/ncs-wordmark-white.png"
        alt="Next Challenge School"
        width={326}
        height={105}
        priority
        className={compact ? "h-8 w-auto" : "h-10 w-auto"}
      />
      {!compact ? (
        <div
          className={`hidden border-l pl-3 text-[10px] font-black uppercase leading-4 tracking-[0.2em] md:block ${
            dark ? "border-white/18 text-white/58" : "border-zinc-200 text-zinc-500"
          }`}
        >
          Official
          <br />
          Intranet
        </div>
      ) : null}
    </div>
  );
}

"use client";

interface AvatarProps {
  src?: string;
  name: string;
  size?: "sm" | "md" | "lg";
  verified?: boolean;
}

export default function Avatar({
  src,
  name,
  size = "md",
  verified = false,
}: AvatarProps) {
  const sizes = {
    sm: "h-10 w-10 text-sm",
    md: "h-16 w-16 text-lg",
    lg: "h-24 w-24 text-2xl",
  };

  return (
    <span className="relative inline-flex shrink-0" aria-label={name}>
      <span
        className={`flex ${sizes[size]} items-center justify-center overflow-hidden rounded-full border border-[var(--zion-border-strong)] bg-[linear-gradient(145deg,#252d3a,#11151d)] font-semibold tracking-tight text-[var(--zion-text)] shadow-[0_8px_24px_rgba(0,0,0,.24)]`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={name} className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden="true">{name.trim().charAt(0).toLocaleUpperCase()}</span>
        )}
      </span>
      {verified && (
        <span
          aria-label="Conta verificada"
          title="Conta verificada"
          className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-[var(--zion-canvas)] bg-[#7894B5] shadow-[0_0_0_1px_rgba(120,148,181,.25)]"
        />
      )}
    </span>
  );
}

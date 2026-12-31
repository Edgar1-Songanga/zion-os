"use client";

interface BadgeProps {
  label: string;
  type?: "gold" | "silver" | "blue" | "success";
  className?: string;
}

export default function Badge({
  label,
  type = "blue",
  className = "",
}: BadgeProps) {
  const styles = {
    gold: "border-[rgba(214,182,107,.32)] bg-[rgba(214,182,107,.12)] text-[#E8D19A]",
    silver: "border-white/15 bg-white/[0.07] text-[#D6DCE5]",
    blue: "border-[rgba(120,148,181,.30)] bg-[rgba(120,148,181,.12)] text-[#B8CBE0]",
    success: "border-[rgba(91,173,133,.28)] bg-[rgba(91,173,133,.11)] text-[#A9D9BE]",
  };

  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full border px-3 py-1 text-[11px] font-semibold leading-4 tracking-[0.035em] ${styles[type]} ${className}`}
    >
      {label}
    </span>
  );
}

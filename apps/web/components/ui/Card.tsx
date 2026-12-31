import React from "react";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "glass" | "interactive";
  onClick?: () => void;
}

export default function Card({
  children,
  className = "",
  variant = "default",
  onClick,
}: CardProps) {
  const variants = {
    default: "zion-card",
    glass: "zion-card bg-gradient-to-br from-white/[0.055] to-white/[0.015] backdrop-blur-xl",
    interactive: "zion-card zion-card-interactive cursor-pointer",
  };

  return (
    <div
      onClick={onClick}
      onKeyDown={onClick ? (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      } : undefined}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={`${variants[variant]} min-w-0 p-5 sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}

"use client";

interface ModalProps {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}

export default function Modal({
  open,
  title,
  children,
  onClose,
}: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#030508]/75 p-4 backdrop-blur-md"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="zion-modal-title"
        className="relative my-auto max-h-[min(90vh,900px)] w-full max-w-lg overflow-y-auto rounded-[24px] border border-[var(--zion-border-strong)] bg-[linear-gradient(150deg,#1a202b,#10141c)] p-6 text-[var(--zion-text)] shadow-[0_32px_100px_rgba(0,0,0,.55)] sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.035] text-lg text-[var(--zion-muted)] transition hover:border-[var(--zion-border-strong)] hover:bg-white/[0.07] hover:text-[var(--zion-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--zion-gold)]"
        >
          ×
        </button>

        <h2
          id="zion-modal-title"
          className="pr-12 text-xl font-semibold tracking-tight text-[var(--zion-text)] sm:text-2xl"
        >
          {title}
        </h2>

        <div className="mt-6">{children}</div>
      </section>
    </div>
  );
}

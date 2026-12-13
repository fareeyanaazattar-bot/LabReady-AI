import { cn } from "@/lib/utils";

/**
 * The LabReady AI mark: a lab flask on a blue-to-teal tile.
 *
 * It is drawn with a CSS gradient on the wrapper rather than an SVG `<defs>`
 * gradient so the same mark can appear in the rail, the drawer and the top bar
 * without duplicating a gradient id in the document.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent-bright via-accent to-teal text-white",
        "shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_2px_8px_-2px_rgb(40_120_240/0.6)]",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-[62%]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9.2 3.3h5.6" />
        <path d="M10.5 3.3v5.3l-3.5 6.2a2.5 2.5 0 0 0 2.2 3.7h5.6a2.5 2.5 0 0 0 2.2-3.7l-3.5-6.2V3.3" />
        <path d="M7.9 13.7h8.2" opacity="0.6" />
        <circle cx="12" cy="16.6" r="1.1" fill="currentColor" stroke="none" opacity="0.9" />
      </svg>
    </span>
  );
}

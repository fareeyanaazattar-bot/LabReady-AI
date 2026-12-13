import type { SVGProps } from "react";

import { cn } from "@/lib/utils";

export function CircuitSchematicIcon({
  className,
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      aria-hidden="true"
      viewBox="0 0 48 48"
      fill="none"
      className={cn("lr-circuit-schematic", className)}
    >
      <path
        d="M5 12h7l4-6 4 12 4-12 4 12 4-6h10M5 12v25h33V28m0-6V12M33 22h10M33 28h10"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lr-circuit-trace"
      />
      <circle cx="5" cy="12" r="2" fill="currentColor" />
      <circle cx="38" cy="12" r="2" fill="currentColor" />
      <circle cx="5" cy="37" r="2" fill="currentColor" />
      <circle cx="8" cy="12" r="1.8" fill="#D9FAFF" className="lr-circuit-signal" />
    </svg>
  );
}

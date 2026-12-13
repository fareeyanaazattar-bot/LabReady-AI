import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export function ShinyText({
  className,
  ...props
}: ComponentPropsWithoutRef<"span">) {
  return <span {...props} className={cn("lr-shiny-text", className)} />;
}

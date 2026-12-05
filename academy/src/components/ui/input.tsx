import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldBase =
  "w-full rounded-[var(--radius-sm)] border border-line-strong bg-white px-4 text-[0.9375rem] text-ink placeholder:text-subtle shadow-[0_1px_2px_rgb(16_27_53/0.04)] transition-[border-color,box-shadow] outline-none focus-visible:border-royal focus-visible:ring-4 focus-visible:ring-royal/15 focus-visible:outline-none aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/10 disabled:opacity-60";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(fieldBase, "h-12", className)} {...props} />;
}

export { Input };

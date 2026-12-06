import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "group/btn relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[background-color,color,box-shadow,transform,border-color] duration-300 ease-[var(--ease-out-expo)] disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-navy-900 text-white shadow-[0_1px_0_rgb(255_255_255/0.12)_inset,0_10px_24px_-12px_rgb(16_27_53/0.6)] hover:bg-cobalt hover:shadow-glow active:scale-[0.98]",
        brand:
          "bg-royal text-white shadow-[0_1px_0_rgb(255_255_255/0.2)_inset] hover:bg-cobalt hover:shadow-glow active:scale-[0.98]",
        secondary:
          "border border-line-strong bg-white text-navy-900 hover:border-navy-900 active:scale-[0.98]",
        ghost: "text-navy-900 hover:bg-cloud",
        light: "bg-white text-navy-900 hover:bg-sky-soft active:scale-[0.98]",
        outlineLight: "border border-white/25 text-white hover:border-white hover:bg-white/5 active:scale-[0.98]",
        link: "rounded-none px-0 text-royal hover:text-cobalt",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-6 text-[0.9375rem]",
        lg: "h-13 px-7 text-base",
        none: "",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };

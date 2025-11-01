import { clsx } from "clsx";
import type { ButtonHTMLAttributes, PropsWithChildren } from "react";

type ButtonProps = PropsWithChildren<
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "default" | "ghost";
  }
>;

export function Button({ className, variant = "default", ...props }: ButtonProps) {
  const base =
    "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
  const variants: Record<typeof variant, string> = {
    default: "bg-primary text-white hover:bg-primary/90",
    ghost: "bg-transparent text-slate-200 hover:bg-slate-800"
  };

  return <button className={clsx(base, variants[variant], className)} {...props} />;
}

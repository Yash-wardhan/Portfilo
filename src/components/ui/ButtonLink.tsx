import type { ComponentProps } from "react";

type Props = ComponentProps<"a"> & { variant?: "primary" | "secondary" | "ghost" };

const base =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors duration-200";
const variants = {
  primary: "bg-paper text-ink hover:bg-accent",
  secondary: "border border-paper/25 text-paper hover:border-accent hover:text-accent",
  ghost: "text-mute hover:text-paper",
};

export function ButtonLink({ variant = "secondary", className = "", ...props }: Props) {
  return <a className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

import type { ComponentProps } from "react";

const styles = {
  primary: "bg-accent text-on-accent hover:opacity-90",
  secondary: "border border-border bg-surface hover:bg-surface-hover",
  danger: "border border-danger/50 text-danger hover:bg-danger/10",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof styles }) {
  return (
    <button
      type="button"
      {...props}
      className={`min-h-12 cursor-pointer rounded-lg px-4 font-medium transition-colors disabled:cursor-default disabled:opacity-60 ${styles[variant]} ${className}`}
    />
  );
}

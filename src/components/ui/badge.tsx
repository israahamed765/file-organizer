import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "success" | "warning" | "destructive" | "outline";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
        {
          "bg-primary/20 text-primary border border-primary/30": variant === "default",
          "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30": variant === "success",
          "bg-amber-500/20 text-amber-400 border border-amber-500/30": variant === "warning",
          "bg-red-500/20 text-red-400 border border-red-500/30": variant === "destructive",
          "border border-border text-muted-foreground": variant === "outline",
        },
        className
      )}
      {...props}
    />
  );
}

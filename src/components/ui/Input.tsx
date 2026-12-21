import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
}

export function Input({ label, id, className = "", ...props }: InputProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-foreground"
      >
        {label}
      </label>
      <input
        id={id}
        className={`w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-700 focus:border-navy-700 transition-colors ${className}`}
        {...props}
      />
    </div>
  );
}

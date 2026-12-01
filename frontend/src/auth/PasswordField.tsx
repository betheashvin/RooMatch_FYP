import { useId, useState } from "react";

type PasswordFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: "new-password" | "current-password";
  showLengthHint?: boolean;
};

export function PasswordField({
  label,
  value,
  onChange,
  autoComplete = "new-password",
  showLengthHint = false,
}: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = visible ? "Hide" : "Show";

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          className="w-full rounded-lg border border-sand bg-white py-3 pl-3 pr-16 text-ink focus:border-terracotta focus:outline-none focus:ring-2 focus:ring-terracotta/20"
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={8}
          maxLength={128}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={showLengthHint ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1.5 text-xs font-medium text-terracotta hover:bg-cream focus-visible:outline-2 focus-visible:outline-terracotta"
          aria-label={`${action} ${label.toLowerCase()}`}
          aria-controls={id}
          onClick={() => setVisible((value) => !value)}
        >
          {action}
        </button>
      </div>
      {showLengthHint && <span id={`${id}-hint`} className="text-xs text-ink/60">Use 8–128 characters. Spaces are allowed.</span>}
    </div>
  );
}

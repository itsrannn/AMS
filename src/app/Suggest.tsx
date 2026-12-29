import { useState, type InputHTMLAttributes } from "react";
type Option = { value: string; label?: string };
export function Suggest({
  options,
  value,
  choose,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  options: Option[];
  value: string;
  choose: (s: string) => void;
}) {
  const [open, set] = useState(false);
  const matches = options
    .filter(
      (o) =>
        o.value !== value &&
        (o.value + " " + (o.label || ""))
          .toLowerCase()
          .includes(value.toLowerCase()),
    )
    .slice(0, 8);
  return (
    <span
      className="ams-suggest"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
    >
      <input
        {...props}
        autoComplete="off"
        value={value}
        onFocus={() => set(true)}
        onChange={(e) => {
          set(true);
          choose(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open && matches.length) {
            e.preventDefault();
            e.stopPropagation();
            set(false);
          }
        }}
      />
      {open && !!matches.length && (
        <span className="ams-matches">
          {matches.map((o, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                choose(o.value);
                set(false);
              }}
            >
              {o.value}
              {o.label && " · " + o.label}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

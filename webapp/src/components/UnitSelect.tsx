import { ChevronDown } from "lucide-react";
import { chargingUnitOptions } from "@/lib/telecom-data";

/**
 * Dropdown for selecting a charging unit. Options display the live available
 * balance for the interface the form is targeting, e.g.
 *   "Baxnaano (Available SMS: 128)"
 * Option text is rendered high-contrast (dark on light) for legibility.
 */
export function UnitSelect({
  iface,
  value,
  onChange,
  placeholder = "Select",
  includeNone = false,
  required = false,
}: {
  iface: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  includeNone?: boolean;
  required?: boolean;
}) {
  const options = chargingUnitOptions(iface);
  const optionStyle = { color: "#0F172A", background: "#FFFFFF", fontWeight: 600 } as const;

  return (
    <div className="relative">
      <select
        value={value ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        required={required}
        className="w-full h-11 pl-3.5 pr-9 appearance-none rounded-lg border border-border bg-surface text-sm font-semibold text-[#0F172A] outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring"
      >
        <option value="" disabled style={optionStyle}>
          {placeholder}
        </option>
        {includeNone && (
          <option value="None" style={optionStyle}>
            None
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value} style={optionStyle}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
    </div>
  );
}

import { useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { sendersForInterface, useSenderIds } from "@/lib/settings-api";

const optionStyle = { color: "#0F172A", background: "#FFFFFF", fontWeight: 600 } as const;

/**
 * Context-aware Sender ID dropdown.
 *
 * The option list is filtered by the selected campaign interface and is backed
 * by the shared, backend-synchronised Sender ID store, so a Sender ID added in
 * Settings appears here instantly. If the current selection no longer belongs
 * to the selected interface it is cleared automatically.
 */
export function SenderIdSelect({
  iface,
  value,
  onChange,
  placeholder = "Select",
  required = false,
  className = "",
}: {
  iface: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const allSenderIds = useSenderIds();
  const options = sendersForInterface(allSenderIds, iface);
  const optionKey = options.map((o) => o.sender).join("|");

  useEffect(() => {
    if (value && !options.some((o) => o.sender === value)) {
      onChange("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iface, optionKey]);

  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full h-11 pl-3.5 pr-9 appearance-none rounded-lg border border-border bg-surface text-sm font-semibold text-[#0F172A] outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring"
      >
        <option value="" disabled style={optionStyle}>
          {placeholder}
        </option>
        {options.map((s) => (
          <option key={s.id} value={s.sender} style={optionStyle}>
            {s.sender}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
    </div>
  );
}

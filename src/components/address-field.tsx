"use client";

import { useState } from "react";
import { shortenAddress } from "@/lib/format";

export function AddressField({
  value,
  onChange,
  placeholder = "Paste address",
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [focused, setFocused] = useState(false);
  const display = focused || !value ? value : shortenAddress(value, 6, 4);

  return (
    <input
      className={`field ${className}`}
      value={display}
      placeholder={placeholder}
      spellCheck={false}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChange={(event) => onChange(event.target.value.trim())}
    />
  );
}

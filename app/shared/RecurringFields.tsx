"use client";

import { DatePicker, Dropdown } from "@dnb/eufemia/components";
import "./RecurringFields.css";

// Felt som vises under datoen når «Fast overføring» / «Fast betaling» er slått
// på: hvor ofte oppdraget skal gå, og en valgfri sluttdato. Brukes av både
// transfer og domesticPayment.

export const frequencies = [
  { value: "daglig", label: "Daglig" },
  { value: "ukentlig", label: "Ukentlig" },
  { value: "annenhver-uke", label: "Annenhver uke" },
  { value: "manedlig", label: "Månedlig" },
  { value: "annenhver-maned", label: "Annenhver måned" },
  { value: "hver-15-dag", label: "Hver 15. dag" },
  { value: "hver-3-maned", label: "Hver 3. måned" },
  { value: "hver-6-maned", label: "Hver 6. måned" },
  { value: "arlig", label: "Årlig" },
] as const;

export type Frequency = (typeof frequencies)[number]["value"];
export const defaultFrequency: Frequency = "manedlig";

export const frequencyLabel = (value: string) =>
  frequencies.find((f) => f.value === value)?.label ?? "";

export default function RecurringFields({
  frequencyLabel: label,
  frequency,
  onFrequencyChange,
  endDate,
  onEndDateChange,
  minDate,
}: {
  /** «Overføringen skal skje» / «Betalingen skal skje». */
  frequencyLabel: string;
  frequency: Frequency;
  onFrequencyChange: (value: Frequency) => void;
  endDate: string | undefined;
  onEndDateChange: (value: string | undefined) => void;
  /** Tidligste sluttdato (ISO). Dager før er overstreket i kalenderen. */
  minDate: string | undefined;
}) {
  return (
    <>
      <Dropdown
        label={label}
        size="medium"
        className="recurring-frequency"
        value={frequency}
        data={frequencies.map((f) => ({ selectedKey: f.value, content: f.label }))}
        onChange={({ data }) => {
          const key = data?.selectedKey;
          if (typeof key === "string") onFrequencyChange(key as Frequency);
        }}
      />
      <DatePicker
        // DatePicker har ingen prop for valgfritt; samme mønster som
        // «Melding (valgfritt)» på Overføring.
        label="Sluttdato (valgfritt)"
        size="medium"
        showInput
        showResetButton
        date={endDate}
        minDate={minDate}
        onChange={({ date }) => onEndDateChange(date || undefined)}
      />
    </>
  );
}

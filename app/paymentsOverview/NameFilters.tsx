"use client";

import { useState } from "react";
import { Autocomplete, Filter } from "@dnb/eufemia/components";
import { LOCALE, type Transaction } from "./data";

// Delt mellom Betalingsoversikt og Faste oppdrag.
// «Mottaker» i filterpanelet på «Til forfall» og «Utførte». Hver valgt
// mottaker lagres som «/mottaker/<navn>», så de blir hver sin tag.
export const RECIPIENT_FILTER_KEY = "/mottaker";
export const RECIPIENT_FILTER_LABEL = "Mottaker";

/** Alle mottakerne i listen, alfabetisk, til «Mottaker»-nedtrekket. Kontonummeret
 *  vises under navnet når det finnes. */
export function recipientOptionsFor(list: Transaction[]): OwnerOption[] {
  return [...new Map(list.map((t) => [t.recipient, t.toAccount]))]
    .sort(([a], [b]) => a.localeCompare(b, LOCALE))
    .map(([name, account]) => ({
      selectedKey: name,
      selectedValue: name,
      content: account ? [name, account] : name,
    }));
}

/** Navnene valgt i et flervalgsfilter, fra nøklene «<filterKey>/<navn>». */
export function selectedNames(filters: Record<string, unknown>, filterKey: string): string[] {
  const prefix = `${filterKey}/`;
  return Object.keys(filters)
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length));
}

export type OwnerOption = {
  selectedKey: string;
  selectedValue?: string;
  content: string | string[];
};

/** MultiNameSelectField som eget punkt i filterpanelet, med samme bredde som
 *  «Mottatt eFaktura fra». Brukes til «Mottaker» på «Utførte». */
export function MultiNameSelectFilter({
  filterKey,
  label,
  options,
}: {
  filterKey: string;
  label: string;
  options: OwnerOption[];
}) {
  return (
    <Filter.Item label={label} filterKey={filterKey} defaultOpen>
      <div className="po-receivedfrom">
        <MultiNameSelectField filterKey={filterKey} label={label} options={options} labelSrOnly />
      </div>
    </Filter.Item>
  );
}

/** Nedtrekk der man kan velge flere navn, ett om gangen. Hvert valg blir
 *  et eget filter «<filterKey>/<navn>», og dermed en egen tag med kryss —
 *  samme lagring som Filter.Selection. Feltet tømmes etter hvert valg, og navn
 *  som allerede er valgt tas ut av listen. */
export function MultiNameSelectField({
  filterKey,
  label,
  options,
  labelSrOnly = false,
}: {
  filterKey: string;
  label: string;
  options: OwnerOption[];
  labelSrOnly?: boolean;
}) {
  const { filters, setFilter } = Filter.useFilterContext();
  // Remount etter hvert valg, så feltet står tomt og klart for neste navn.
  const [resetKey, setResetKey] = useState(0);
  const prefix = `${filterKey}/`;
  const available = options.filter((o) => !(`${prefix}${o.selectedKey}` in filters));
  return (
    <Autocomplete
      key={resetKey}
      label={label}
      labelSrOnly={labelSrOnly}
      size="medium"
      data={available}
      placeholder={available.length < options.length ? "Legg til flere" : "Alle"}
      stretch
      showSubmitButton
      submitButtonTitle=""
      onChange={({ data }) => {
        const name =
          data && typeof data === "object" && "selectedKey" in data
            ? String(data.selectedKey)
            : null;
        if (name === null) return;
        setFilter(`${prefix}${name}`, {
          value: name,
          label: name,
          categoryLabel: label,
        });
        setResetKey((k) => k + 1);
      }}
    />
  );
}

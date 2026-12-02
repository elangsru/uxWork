"use client";

import { Autocomplete, CountryFlag, Input } from "@dnb/eufemia/components";
import { P } from "@dnb/eufemia/elements";

import { countryList, recipientCountries, type BankCountry } from "./paymentData";

export type RecipientAddress = {
  name: string;
  country: BankCountry | null;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
};

export const emptyRecipientAddress: RecipientAddress = {
  name: "",
  country: null,
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  city: "",
};

const recipientNameMaxLength = 35;

const optionalSuffix = (
  <span style={{ fontWeight: 400, marginLeft: "0.5rem", color: "var(--token-color-text-neutral-alternative)" }}>
    Valgfritt felt
  </span>
);

/**
 * Mottakerens navn og bostedsadresse i kortet «Mottakers adresse». Delt av
 * «Ny mottaker» (accordion-oppsettet) og «Rediger mottaker», som også brukes
 * fra betalingsmodalen på /paymentsOverview. Kontrollert: kalleren eier verdiene.
 */
export default function RecipientAddressFields({
  value,
  onChange,
  cityError,
}: {
  value: RecipientAddress;
  onChange: (next: RecipientAddress) => void;
  /** Påkrevd-feil på Sted/by. Bare «Rediger mottaker» setter den. */
  cityError?: string;
}) {
  const set = <K extends keyof RecipientAddress>(key: K, v: RecipientAddress[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-medium)", width: "100%" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <Input
          label="Navn/firma"
          size="medium"
          stretch
          placeholder="Navn eller firmanavn på mottaker"
          value={value.name}
          maxLength={recipientNameMaxLength}
          onChange={({ value: v }) => set("name", v)}
        />
        <P size="small" style={{ color: "var(--token-color-text-neutral-alternative)" }}>
          {recipientNameMaxLength - value.name.length} av {recipientNameMaxLength} tegn gjenstår.
        </P>
      </div>
      <Autocomplete
        label="Mottakers land"
        size="medium"
        data={recipientCountries}
        placeholder="Velg land"
        stretch
        showSubmitButton
        icon={value.country ? <CountryFlag iso={value.country.iso} size="small" /> : undefined}
        value={value.country?.code ?? undefined}
        onChange={({ selectedItem }) => {
          if (typeof selectedItem === "number" && recipientCountries[selectedItem]) {
            const code = String(recipientCountries[selectedItem].selectedKey);
            set("country", countryList.find((x) => x.code === code) ?? null);
          } else {
            set("country", null);
          }
        }}
      />
      <Input
        label={<>Adresselinje 1{optionalSuffix}</>}
        size="medium"
        stretch
        placeholder="F.eks. Storgata 10"
        value={value.addressLine1}
        onChange={({ value: v }) => set("addressLine1", v)}
      />
      <Input
        label={<>Adresselinje 2{optionalSuffix}</>}
        size="medium"
        stretch
        placeholder="F.eks. Bygning 1A"
        value={value.addressLine2}
        onChange={({ value: v }) => set("addressLine2", v)}
      />
      <div style={{ display: "flex", gap: "16px" }}>
        <div style={{ flex: 1 }}>
          <Input
            label="Postnummer"
            size="medium"
            stretch
            placeholder="F.eks. 1234"
            value={value.postalCode}
            onChange={({ value: v }) => set("postalCode", v)}
          />
        </div>
        <div style={{ flex: 4 }}>
          <Input
            label="Sted/by"
            size="medium"
            stretch
            placeholder="F.eks. Oslo"
            status={cityError}
            value={value.city}
            onChange={({ value: v }) => set("city", v)}
          />
        </div>
      </div>
    </div>
  );
}

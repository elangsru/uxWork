"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button, Checkbox, Flex, Input, List, Skeleton } from "@dnb/eufemia/components";
import { Hr, P } from "@dnb/eufemia/elements";
import { bank_medium, chevron_left, location_medium } from "@dnb/eufemia/icons";

import ReadOnlyField from "../shared/ReadOnlyField";
import { accountNumberMaxLength, countryList, recipientCardStyles, type Recipient } from "./paymentData";
import RecipientAddressFields, { type RecipientAddress } from "./RecipientAddressFields";

const swiftBicLength = 11;

/**
 * «Rediger mottaker»: bankinfo hentes fra mottakeren og er read-only,
 * mottakerens adresse gjenbruker de redigerbare feltene fra «Ny mottaker».
 *
 * Brukes i dialogen på /internationalPayment og som egen visning i
 * betalingsmodalen på /paymentsOverview (klikk på mottakeren). Der sendes
 * `onBack`: «Tilbake» legges til venstre for knappen, som da heter «Lagre».
 * Tilbake forkaster endringene; Lagre sender den oppdaterte mottakeren til
 * `onSave` og går tilbake på samme måte.
 *
 * Verdiene fylles fra mottakeren når komponenten monteres, så hver åpning
 * starter fra mottakeren og ikke fra forrige redigering.
 */
export default function EditRecipientView({
  recipient,
  addressWarning = false,
  editableFields = false,
  onBack,
  onSave,
}: {
  recipient: Recipient;
  /** «Address warning» i konfigmenyen: tomt Sted/by, lukket bankkort og
   *  bekreftelse som må krysses av før lagring. */
  addressWarning?: boolean;
  /** «Edit bank info» i konfigmenyen: kontonummer (og SWIFT for ikke-IBAN-land)
   *  som inputfelt i stedet for read-only tekst. */
  editableFields?: boolean;
  /** Satt: viser «Tilbake» til venstre for Lagre, og knappen heter «Lagre». */
  onBack?: () => void;
  /** Mottakeren med det som er endret i feltene. */
  onSave?: (updated: Recipient) => void;
}) {
  const [editIban, setEditIban] = useState(recipient.iban);
  const [editSwift, setEditSwift] = useState(recipient.swift);
  const [address, setAddress] = useState<RecipientAddress>(() => ({
    name: recipient.name,
    country: countryList.find((c) => c.code === (recipient.addressCountry ?? recipient.iso)) ?? null,
    addressLine1: recipient.addressLine1,
    addressLine2: recipient.addressLine2 ?? "",
    postalCode: recipient.postalCode,
    // Sted/by står tom med adressefeilen, så påkrevd-valideringen slår inn
    // med en gang visningen åpnes.
    city: addressWarning ? "" : recipient.city,
  }));
  const [confirmed, setConfirmed] = useState(false);

  // Simulerer oppslagstid mot banken: bankdataene vises som skeleton i 1 s.
  const [bankSkeleton, setBankSkeleton] = useState(true);
  const skeletonTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    skeletonTimer.current = setTimeout(() => setBankSkeleton(false), 1000);
    return () => {
      if (skeletonTimer.current !== null) clearTimeout(skeletonTimer.current);
    };
  }, []);

  // Om mottakerens bank bruker IBAN. Ikke-IBAN-land (Argentina) krever at
  // brukeren oppgir både kontonummer og SWIFT/BIC selv.
  const usesIban = countryList.find((c) => c.code === recipient.iso)?.usesIban ?? true;
  const save = () =>
    onSave?.({
      ...recipient,
      name: address.name.trim() || recipient.name,
      iban: editIban,
      swift: editSwift,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      postalCode: address.postalCode,
      city: address.city,
      addressCountry: address.country?.code,
      address: [
        address.addressLine1,
        address.addressLine2,
        [address.postalCode, address.city].filter(Boolean).join(" "),
        address.country?.name ?? "",
      ].filter(Boolean),
    });

  const cityError = !address.city.trim() ? "Dette feltet må fylles ut." : undefined;

  // Utfylte, ikke-redigerbare bankfelter med skeleton mens banken «slås opp».
  // dnb-skeleton--font maskerer selve teksten; Skeleton alene gir bare stripet
  // bakgrunn. Timingen overstyres på P-en (Eufemia redeklarerer variablene der),
  // og 1 s sveip gir én synlig passering i vinduet.
  const readOnlyField = (label: string, lines: string[]) => (
    <ReadOnlyField
      label={label}
      lines={lines}
      lineStyle={{ "--skeleton-delay": "0s", animationDuration: "1s" } as CSSProperties}
    >
      {(content) => (
        <Skeleton show={bankSkeleton} className={bankSkeleton ? "dnb-skeleton--font" : undefined}>
          {content}
        </Skeleton>
      )}
    </ReadOnlyField>
  );

  // Skillelinje kant til kant, ut av de 16 px paddingen i accordion-innholdet.
  const rowDivider = <Hr className="ip-row-divider" />;
  const accountLabel = usesIban ? "Kontonummer (IBAN)" : "Kontonummer";

  return (
    <div className="ip-recipient-cards" style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
      <style>{recipientCardStyles}</style>
      <List.Container>
        {/* Lukket med adressefeilen, så oppmerksomheten går til adressefeltene. */}
        <List.Item.Accordion icon={bank_medium} title="Mottakers bank" open={!addressWarning}>
          <List.Item.Accordion.Content>
            <List.Cell.Start innerSpace>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px", width: "100%" }}>
                {editableFields ? (
                  <Input
                    label={accountLabel}
                    size="medium"
                    stretch
                    maxLength={accountNumberMaxLength(recipient.iso, editIban)}
                    value={editIban}
                    onChange={({ value }) => setEditIban(value)}
                  />
                ) : (
                  readOnlyField(accountLabel, [editIban])
                )}
                {rowDivider}
                {editableFields && !usesIban ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <Input
                      label="SWIFT/BIC"
                      size="medium"
                      stretch
                      maxLength={swiftBicLength}
                      value={editSwift}
                      onChange={({ value }) => setEditSwift(value)}
                    />
                    <P size="small" style={{ color: "var(--token-color-text-neutral-alternative)" }}>
                      {Math.max(swiftBicLength - editSwift.replace(/\s/g, "").length, 0)} av{" "}
                      {swiftBicLength} tegn gjenstår.
                    </P>
                  </div>
                ) : (
                  readOnlyField("SWIFT/BIC-kode", [editSwift])
                )}
                {rowDivider}
                {readOnlyField("Bankens navn", [recipient.bankName])}
                {rowDivider}
                {readOnlyField("Bankens adresse", recipient.bankAddress)}
              </div>
            </List.Cell.Start>
          </List.Item.Accordion.Content>
        </List.Item.Accordion>
      </List.Container>
      <List.Container>
        <List.Item.Accordion icon={location_medium} title="Mottakers adresse" open>
          <List.Item.Accordion.Content>
            <List.Cell.Start innerSpace>
              <RecipientAddressFields value={address} onChange={setAddress} cityError={cityError} />
            </List.Cell.Start>
          </List.Item.Accordion.Content>
        </List.Item.Accordion>
      </List.Container>
      {/* Bekreftelsen hører til adressefeilen og vises bare med den. */}
      {addressWarning && (
        <List.Container>
          <List.Item.Basic>
            {/* recipientCardStyles nuller containerens padding-right, så right
                må settes her for at teksten ikke skal gå ut til kortkanten. */}
            <List.Cell.Start innerSpace={{ left: "small", right: "small" }}>
              <Checkbox
                label="Jeg bekrefter at informasjonen er korrekt."
                checked={confirmed}
                onChange={({ checked }) => setConfirmed(checked)}
              />
            </List.Cell.Start>
          </List.Item.Basic>
        </List.Container>
      )}
      {/* Etter List.Container-kortene (32 px gap + 16 px margin) gir
          top="small" 48 px til knappene. */}
      <Flex.Horizontal align="center" top="small">
        {onBack && (
          <Button variant="tertiary" text="Tilbake" icon={chevron_left} iconPosition="left" onClick={onBack} />
        )}
        <Button variant="primary" disabled={addressWarning && !confirmed} onClick={save}>
          {onBack ? "Lagre" : "Lagre og fortsett"}
        </Button>
      </Flex.Horizontal>
    </div>
  );
}

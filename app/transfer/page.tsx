"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Theme from "@dnb/eufemia/shared/Theme";
import ToolsPanel from "../paymentsOverview/ToolsPanel";
import useSessionFlag from "../shared/useSessionFlag";
import useFastParam from "../shared/useFastParam";
import RecurringFields, { defaultFrequency, frequencyLabel, type Frequency } from "../shared/RecurringFields";
import { Anchor, Autocomplete, Avatar, Breadcrumb, Button, DatePicker, InputMasked, Switch, Textarea } from "@dnb/eufemia/components";
import { H1, P } from "@dnb/eufemia/elements";
import { chevron_left } from "@dnb/eufemia/icons";

// Overføring mellom egne kontoer. Samme oppbygning og feltstørrelser som
// domesticPayment, men begge kontoene er brukerens egne.

const ownAccounts = [
  { name: "Regninger", number: "1503 11 42087", balance: "5 000,00 kr" },
  { name: "Lønnskonto", number: "7001 19 60764", balance: "7 804,46 kr" },
  { name: "Brukskonto", number: "0539 52 33566", balance: "0,00 kr" },
  { name: "Sparekonto", number: "1234 56 78901", balance: "152 300,00 kr" },
  { name: "Felleskonto", number: "1503 24 78612", balance: "42 500,00 kr" },
  { name: "Aksjesparekonto (ASK)", number: "1503 61 47820", balance: "18 250,00 kr" },
  { name: "Aksjehandel", number: "1503 58 20914", balance: "9 120,00 kr" },
];

/** Infomeldinger under «Fra konto», per kontonummer.
 *  - ASK: uttak kan utløse skatt.
 *  - Aksjehandel: salg gjøres opp to handelsdager etter salget, så overføring
 *    før det kan gi overtrekksrenter. */
const fromAccountInfo: Record<string, React.ReactNode> = {
  "1503 61 47820": (
    <>
      Uttak fra aksjesparekonto kan få skattemessige konsekvenser. Sjekk i spareappen eller i nettbanken for detaljer.{" "}
      {/* target="_blank" gir Anchor launch-ikonet automatisk. */}
      <Anchor
        href="https://m.dnb.no/sparing/aksjesparekonto?tms_click=link_faq_p_aksjesparekonto"
        target="_blank"
        rel="noopener noreferrer"
      >
        Les mer
      </Anchor>
    </>
  ),
  "1503 58 20914":
    "NB! Kontoen kan bli belastet med overtrekksrenter dersom du overfører beløpet du får fra salg av aksjer før oppgjørsdagen, som er to handelsdager etter salget.",
};

/** Valgt konto viser navnet i feltet, og Autocomplete viser saldoen
 *  (suffixValue) til høyre i feltet. I listen står navn og kontonummer. */
const toListItem = (a: (typeof ownAccounts)[number]) => ({
  selectedKey: a.number,
  selectedValue: a.name,
  content: [a.name, a.number],
  suffixValue: a.balance,
});

/** onChange gir `data` som enten streng eller objekt; hent selectedKey trygt. */
const keyOf = (data: unknown): string | null =>
  data && typeof data === "object" && "selectedKey" in data && data.selectedKey != null
    ? String(data.selectedKey)
    : null;

const messageMaxLength = 70;

// Dagens dato leses først på klienten. På serveren er den undefined, så server
// og klient ikke kan regne ut ulik dato og gi hydreringsfeil.
const subscribeNoop = () => () => {};
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function Transfer() {
  // Tools-menyen (oppe til høyre): dark mode, samme som på de andre sidene.
  const [darkMode, setDarkMode] = useSessionFlag("darkMode");
  const [toolsOpen, setToolsOpen] = useSessionFlag("toolsOpen");
  const router = useRouter();
  const [fromKey, setFromKey] = useState<string>(ownAccounts[0].number);
  const [toKey, setToKey] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  // Står på når siden åpnes fra Faste oppdrag (?fast=1), til brukeren endrer den.
  const fastFromUrl = useFastParam();
  const [pickedRecurring, setRecurring] = useState<boolean | undefined>(undefined);
  const recurring = pickedRecurring ?? fastFromUrl;
  const [frequency, setFrequency] = useState<Frequency>(defaultFrequency);
  const [endDate, setEndDate] = useState<string | undefined>(undefined);
  const today = useSyncExternalStore(subscribeNoop, todayIso, () => undefined);
  const [pickedDate, setPickedDate] = useState<string | undefined>(undefined);
  const transferDate = pickedDate ?? today;

  // Kan ikke overføre til samme konto som det trekkes fra.
  const toAccounts = ownAccounts.filter((a) => a.number !== fromKey);

  // Lagrer overføringen for kvitteringen og går dit. Egne nøkler med
  // «transfer»-prefiks, så de ikke blandes med betalingene. Ingen validering
  // ennå; tomme felt vises som «—» på kvitteringen.
  function confirmTransfer() {
    const from = ownAccounts.find((a) => a.number === fromKey);
    const to = ownAccounts.find((a) => a.number === toKey);
    sessionStorage.setItem("transferFromName", from?.name ?? "");
    sessionStorage.setItem("transferFromNumber", from?.number ?? "");
    sessionStorage.setItem("transferToName", to?.name ?? "");
    sessionStorage.setItem("transferToNumber", to?.number ?? "");
    sessionStorage.setItem("transferAmount", amount);
    sessionStorage.setItem("transferMessage", message);
    sessionStorage.setItem("transferPaymentDate", transferDate ?? "");
    sessionStorage.setItem("transferRecurring", String(recurring));
    sessionStorage.setItem("transferFrequency", recurring ? frequencyLabel(frequency) : "");
    sessionStorage.setItem("transferEndDate", recurring ? endDate ?? "" : "");
    router.push("/transferConfirmation");
  }

  return (
    <Theme colorScheme={darkMode ? "dark" : "light"}>
      {/* Toppfelt med brødsmulesti, samme oppsett og sti som på domesticPayment */}
      <div style={{
        background: "var(--token-color-background-page-background, var(--token-color-background-neutral))",
        height: "80px",
        display: "flex",
        alignItems: "flex-end",
        boxSizing: "border-box",
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "32px",
          height: "62px",
          padding: "0 48px",
          maxWidth: "calc(72rem + 96px)",
          margin: "0 auto",
          width: "100%",
          boxSizing: "border-box",
        }}>
          <Breadcrumb
            variant="multiple"
            navText="Sidehierarki"
            data={[
              { text: "Hjem", href: "/" },
              { text: "Betalingsoversikt", href: "/paymentsOverview" },
              { text: "Overføring" },
            ]}
          />
          <div style={{ marginLeft: "auto", display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
            <Avatar size="medium" variant="primary" hasLabel>E</Avatar>
            <Button variant="tertiary" size="small" icon="chevron_down" iconPosition="right">Meg</Button>
          </div>
        </div>
      </div>
      <div style={{ background: "var(--token-color-background-neutral-subtle)", minHeight: "calc(100vh - 80px)", padding: "48px", boxSizing: "border-box" }}>
        <main
          style={{
            background: "var(--token-color-background-neutral)",
            boxShadow: "0px 8px 16px 0px rgba(51,51,51,0.08)",
            padding: "48px 96px",
            display: "flex",
            flexDirection: "column",
            gap: "48px",
            minHeight: "calc(100vh - 176px)",
            boxSizing: "border-box",
            maxWidth: "72rem",
            margin: "0 auto",
            width: "100%",
          }}
        >
          <div>
            <H1 size="x-large" bottom="x-small">Overføring</H1>
            <P>
              Foreta overføringer mellom egne kontoer. Du har fortsatt tilgang til{" "}
              <Anchor href="#" target="_blank" rel="noopener noreferrer" noLaunchIcon>
                gammel løsning
              </Anchor>
              .
            </P>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "32px", maxWidth: "488px", width: "100%" }}>
            <InputMasked
              label="Beløp"
              size="medium"
              style={{ width: "176px" }}
              numberMask={{
                suffix: " kr",
                allowDecimal: true,
                decimalLimit: 2,
                thousandsSeparatorSymbol: " ",
                decimalSymbol: ",",
              }}
              placeholder="Skriv inn beløp"
              value={amount}
              onChange={({ numberValue }) => setAmount(numberValue !== undefined && !isNaN(numberValue) ? String(numberValue) : "")}
            />
            <Autocomplete
              label="Fra konto"
              size="medium"
              data={ownAccounts.map(toListItem)}
              placeholder="Skriv inn eller velg konto"
              stretch
              showSubmitButton
              value={fromKey}
              status={fromAccountInfo[fromKey]}
              statusState="information"
              onChange={({ data }) => {
                const key = keyOf(data);
                if (!key) return;
                setFromKey(key);
                if (key === toKey) setToKey(null);
              }}
            />
            <Autocomplete
              label="Til konto"
              size="medium"
              data={toAccounts.map(toListItem)}
              placeholder="Skriv inn eller velg konto"
              stretch
              showSubmitButton
              value={toKey ?? undefined}
              onChange={({ data }) => setToKey(keyOf(data))}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <Textarea
                label="Melding (valgfritt)"
                size="medium"
                stretch
                rows={1}
                autoResize
                autoResizeMaxRows={6}
                placeholder="Skriv inn melding"
                value={message}
                maxLength={messageMaxLength}
                onChange={({ value }) => setMessage(value)}
              />
              <P size="small" style={{ color: "var(--token-color-text-neutral-alternative)" }}>
                {messageMaxLength - message.length} av {messageMaxLength} tegn gjenstår.
              </P>
            </div>
            {/* Datofeltet med bryteren for fast overføring til høyre. Bryteren
                sentreres mot selve feltet (medium = 2.5rem), ikke mot etiketten. */}
            <div style={{ display: "flex", alignItems: "flex-end", flexWrap: "wrap", gap: "var(--spacing-large)" }}>
              <DatePicker
                label={recurring ? "Startdato" : "Overføringsdato"}
                size="medium"
                showInput
                date={transferDate}
                onChange={({ date }) => {
                  if (date) setPickedDate(date);
                }}
              />
              <div style={{ height: "2.5rem", display: "flex", alignItems: "center" }}>
                <Switch
                  label="Fast overføring"
                  labelPosition="right"
                  checked={recurring}
                  onChange={({ checked }) => setRecurring(checked)}
                />
              </div>
            </div>
            {recurring && (
              <RecurringFields
                frequencyLabel="Overføringen skal skje"
                frequency={frequency}
                onFrequencyChange={setFrequency}
                endDate={endDate}
                onEndDateChange={setEndDate}
                minDate={transferDate}
              />
            )}
            {/* Tilbake + Overfør, samme oppsett som på Betal utland. Tilbake går
                til forrige side i historikken (oversikten eller Faste oppdrag). */}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-small)" }}>
              <Button variant="tertiary" text="Tilbake" icon={chevron_left} iconPosition="left" onClick={() => router.back()} />
              <Button variant="primary" text="Overfør" onClick={confirmTransfer} />
            </div>
          </div>
        </main>
      </div>
      <ToolsPanel
        open={toolsOpen}
        onOpenChange={setToolsOpen}
        toggles={[{ label: "Dark mode", checked: darkMode, onChange: setDarkMode }]}
      />
    </Theme>
  );
}

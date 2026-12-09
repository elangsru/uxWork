"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Theme from "@dnb/eufemia/shared/Theme";
import ToolsPanel from "../paymentsOverview/ToolsPanel";
import useSessionFlag from "../shared/useSessionFlag";
import useFastParam from "../shared/useFastParam";
import RecurringFields, { defaultFrequency, frequencyLabel, type Frequency } from "../shared/RecurringFields";
import { Anchor, Autocomplete, Avatar, Breadcrumb, Button, DatePicker, FormLabel, Input, InputMasked, Switch, Textarea } from "@dnb/eufemia/components";
// HelpButtonInline eksporteres ikke fra pakkeroten — må dyp-importeres,
// samme som på internationalPayment.
import HelpButtonInline, { HelpButtonInlineContent } from "@dnb/eufemia/components/help-button/HelpButtonInline";
import { H1, P } from "@dnb/eufemia/elements";
import { chevron_left } from "@dnb/eufemia/icons";

// Identisk med fromAccountList på internationalPayment
const fromAccountList = [
  { content: ["Lønnskonto", "7001 19 60764"], suffixValue: "NOK 7 804,46" },
  { content: ["Brukskonto", "0539 52 33566"], suffixValue: "NOK 0,00" },
  { content: ["Sparekonto", "1234 56 78901"], suffixValue: "NOK 152 300,00" },
  { content: ["Felleskonto", "1503 24 78612"], suffixValue: "NOK 42 500,00" },
];

const fromAccounts = fromAccountList.map((a, i) => ({
  ...a,
  selectedKey: String(i),
}));

const recipients = [
  { name: "Allente Norge As", number: "6005 07 81871" },
  { name: "Espen Lunar", number: "9602 07 17286" },
];

const toAccounts = recipients.map((r) => ({
  selectedKey: r.number,
  selectedValue: r.name,
  content: [r.name, r.number],
}));

const fromAccountFieldId = "domestic-payment-from-account";
const fromAccountHelpId = `${fromAccountFieldId}-help`;
const fromAccountHelp = {
  content: (
    <>
      Betaling fra valutakonto må gjøres i{" "}
      <Anchor href="#" target="_blank" rel="noopener noreferrer" noLaunchIcon>
        gammel løsning
      </Anchor>
      .
    </>
  ),
};
const messageMaxLength = 70;

const subscribeNoop = () => () => {};
const todayIso = () => new Date().toISOString().slice(0, 10);

export default function DomesticPayment() {
  // Tools-menyen (oppe til høyre): dark mode, samme som på de andre sidene.
  const [darkMode, setDarkMode] = useSessionFlag("darkMode");
  const [toolsOpen, setToolsOpen] = useSessionFlag("toolsOpen");
  const router = useRouter();
  const [selectedFromKey, setSelectedFromKey] = useState<string | null>(null);
  const [selectedToKey, setSelectedToKey] = useState<string | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  // Står på når siden åpnes fra Faste oppdrag (?fast=1), til brukeren endrer den.
  const fastFromUrl = useFastParam();
  const [pickedRecurring, setRecurring] = useState<boolean | undefined>(undefined);
  const recurring = pickedRecurring ?? fastFromUrl;
  const [frequency, setFrequency] = useState<Frequency>(defaultFrequency);
  const [endDate, setEndDate] = useState<string | undefined>(undefined);
  // Dagens dato leses først på klienten (samme mønster som transfer): på
  // serveren og under hydreringen er den undefined, så server og klient ikke
  // kan regne ut ulik dato. Valgt dato overstyrer.
  const today = useSyncExternalStore(subscribeNoop, todayIso, () => undefined);
  const [pickedDate, setPaymentDate] = useState<string | undefined>(undefined);
  const paymentDate = pickedDate ?? today;

  // Lagrer betalingen for kvitteringen og går dit. Egne nøkler med
  // «domestic»-prefiks, så de ikke blandes med Betal utland. Ingen validering
  // ennå; tomme felt vises som «—» på kvitteringen.
  function confirmPayment() {
    const from = selectedFromKey !== null ? fromAccountList[Number(selectedFromKey)] : undefined;
    const to = recipients.find((r) => r.number === selectedToKey);
    sessionStorage.setItem("domesticFromName", from ? String(from.content[0]) : "");
    sessionStorage.setItem("domesticFromNumber", from ? String(from.content[1]) : "");
    sessionStorage.setItem("domesticToName", recipientName || to?.name || "");
    sessionStorage.setItem("domesticToNumber", to?.number ?? "");
    sessionStorage.setItem("domesticAmount", amount);
    sessionStorage.setItem("domesticMessage", message);
    sessionStorage.setItem("domesticPaymentDate", paymentDate ?? "");
    sessionStorage.setItem("domesticRecurring", String(recurring));
    sessionStorage.setItem("domesticFrequency", recurring ? frequencyLabel(frequency) : "");
    sessionStorage.setItem("domesticEndDate", recurring ? endDate ?? "" : "");
    router.push("/domesticPaymentConfirmation");
  }

  return (
    <Theme colorScheme={darkMode ? "dark" : "light"}>
      {/* Toppfelt med brødsmulesti, samme oppsett som på internationalPayment */}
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
              { text: "Betal" },
            ]}
          />
          <div style={{ marginLeft: "auto", display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
            <Avatar size="medium" variant="primary" hasLabel>E</Avatar>
            <Button variant="tertiary" size="small" icon="chevron_down" iconPosition="right">Meg</Button>
          </div>
        </div>
      </div>
      <div style={{ background: "var(--token-color-background-neutral-subtle)", minHeight: "calc(100vh - 80px)", padding: "48px", boxSizing: "border-box" }}>
        <div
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
          {/* Egen wrapper så ingressen ligger tett under tittelen, ikke 48px unna som resten av seksjonene. */}
          <div>
            <H1 size="x-large" bottom="x-small">Betal</H1>
            <P>
              Foreta betaling til mottakere i Norge. Du har fortsatt tilgang til{" "}
              <Anchor href="#" target="_blank" rel="noopener noreferrer" noLaunchIcon>
                gammel løsning
              </Anchor>
              .
            </P>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "32px", maxWidth: "488px", width: "100%" }}>
            <div>
              <FormLabel forId={fromAccountFieldId} style={{ marginBottom: "0.5rem" }}>
                Fra konto
                <span style={{ marginLeft: "0.45em", whiteSpace: "nowrap" }}>
                  <HelpButtonInline contentId={fromAccountHelpId} help={fromAccountHelp} />
                </span>
              </FormLabel>
              <HelpButtonInlineContent contentId={fromAccountHelpId} help={fromAccountHelp} bottom="x-small" />
              <Autocomplete
                id={fromAccountFieldId}
                size="medium"
                data={fromAccounts}
                placeholder="Velg konto"
                stretch
                showSubmitButton
                submitButtonTitle=""
                value={selectedFromKey ?? undefined}
                onChange={({ selectedItem }) => {
                  setSelectedFromKey(typeof selectedItem === "number" ? String(selectedItem) : null);
                }}
              />
            </div>
            <Autocomplete
              label="Til konto"
              size="medium"
              data={toAccounts}
              placeholder="Skriv og velg"
              stretch
              showSubmitButton
              submitButtonTitle=""
              value={selectedToKey ?? undefined}
              onChange={({ selectedItem }) => {
                const r = typeof selectedItem === "number" ? recipients[selectedItem] : undefined;
                setSelectedToKey(r?.number ?? null);
                // Fyll inn mottakernavn fra valgt mottaker
                if (r) setRecipientName(r.name);
              }}
            />
            {/* Like bred som «Til konto» over (stretch, full skjemabredde). */}
            <Input
              label="Mottakernavn"
              size="medium"
              stretch
              value={recipientName}
              onChange={({ value }) => setRecipientName(value)}
            />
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
              placeholder="kr"
              value={amount}
              onChange={({ numberValue }) => setAmount(numberValue !== undefined && !isNaN(numberValue) ? String(numberValue) : "")}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <Textarea
                label="Melding"
                size="medium"
                stretch
                rows={1}
                autoResize
                autoResizeMaxRows={6}
                value={message}
                maxLength={messageMaxLength}
                onChange={({ value }) => setMessage(value)}
              />
              <P size="small" style={{ color: "var(--token-color-text-neutral-alternative)" }}>
                {messageMaxLength - message.length} av {messageMaxLength} tegn gjenstår.
              </P>
            </div>
            {/* Datofeltet med bryteren for fast betaling til høyre. Bryteren
                sentreres mot selve feltet (medium = 2.5rem), ikke mot etiketten. */}
            <div style={{ display: "flex", alignItems: "flex-end", flexWrap: "wrap", gap: "var(--spacing-large)" }}>
              <DatePicker
                label={recurring ? "Startdato" : "Betalingsdato"}
                size="medium"
                showInput
                date={paymentDate}
                onChange={({ date }) => {
                  if (date) setPaymentDate(date);
                }}
              />
              <div style={{ height: "2.5rem", display: "flex", alignItems: "center" }}>
                <Switch
                  label="Fast betaling"
                  labelPosition="right"
                  checked={recurring}
                  onChange={({ checked }) => setRecurring(checked)}
                />
              </div>
            </div>
            {recurring && (
              <RecurringFields
                frequencyLabel="Betalingen skal skje"
                frequency={frequency}
                onFrequencyChange={setFrequency}
                endDate={endDate}
                onEndDateChange={setEndDate}
                minDate={paymentDate}
              />
            )}
            {/* Tilbake + Betal, samme oppsett som på Betal utland. Tilbake går
                til forrige side i historikken (oversikten eller Faste oppdrag). */}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-small)" }}>
              <Button variant="tertiary" text="Tilbake" icon={chevron_left} iconPosition="left" onClick={() => router.back()} />
              <Button variant="primary" text="Betal" onClick={confirmPayment} />
            </div>
          </div>
        </div>
      </div>
      <ToolsPanel
        open={toolsOpen}
        onOpenChange={setToolsOpen}
        toggles={[{ label: "Dark mode", checked: darkMode, onChange: setDarkMode }]}
      />
    </Theme>
  );
}

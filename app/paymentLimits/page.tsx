"use client";

import { useState } from "react";
import Theme from "@dnb/eufemia/shared/Theme";
import ToolsPanel from "../paymentsOverview/ToolsPanel";
import useSessionFlag from "../shared/useSessionFlag";
import { useRouter } from "next/navigation";
import { Avatar, Breadcrumb, Button, Dropdown, FormLabel, FormStatus } from "@dnb/eufemia/components";
// HelpButtonInline eksporteres ikke fra pakkeroten — må dyp-importeres,
// samme som på domesticPayment.
import HelpButtonInline, { HelpButtonInlineContent } from "@dnb/eufemia/components/help-button/HelpButtonInline";
import { chevron_left } from "@dnb/eufemia/icons";
import { H1, P } from "@dnb/eufemia/elements";

// Beløpsgrenser (payment limits). Tittel, ingress og én beløpsgrense per
// kanal; samme sideramme som Faste oppdrag og Overføring.

/** Valgene i begge nedtrekkene, i kroner. */
const limitOptions = [1_000_000, 3_000_000, 5_000_000, 7_000_000, 10_000_000];
const limitData = limitOptions.map((n) => ({
  selectedKey: String(n),
  content: `${n.toLocaleString("nb-NO")} kr`,
}));

/** Samme hjelpetekst bak «?» på begge grensene. */
const limitHelp = {
  content: (
    <>
      Grensene nullstilles den 1. i hver måned. Dersom grensen overskrides vil betaling utført i den aktuelle
      kanalen bli stoppet. Husk derfor å reaktiver betalingsoppdraget i betalingsoversikten etter at grensen er justert.
    </>
  ),
};

/** Én beløpsgrense: etikett med «?» (utvidbar hjelpetekst under, som ved «Fra
 *  konto» på Betal) og Dropdown med valgene over. */
function LimitDropdown({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (value: string) => void;
}) {
  const helpId = `${id}-help`;
  return (
    <div>
      <FormLabel forId={id} style={{ marginBottom: "0.5rem" }}>
        {label}
        <span style={{ marginLeft: "0.45em", whiteSpace: "nowrap" }}>
          <HelpButtonInline contentId={helpId} help={limitHelp} />
        </span>
      </FormLabel>
      <HelpButtonInlineContent contentId={helpId} help={limitHelp} bottom="x-small" />
      <Dropdown
        id={id}
        size="medium"
        title="Velg beløpsgrense"
        value={value ?? undefined}
        data={limitData}
        onChange={({ data }) => {
          const key = data?.selectedKey;
          if (typeof key === "string") onChange(key);
        }}
      />
    </div>
  );
}

export default function PaymentLimits() {
  // Tools-menyen (oppe til høyre): dark mode, samme som på de andre sidene.
  const [darkMode, setDarkMode] = useSessionFlag("darkMode");
  const [toolsOpen, setToolsOpen] = useSessionFlag("toolsOpen");
  const router = useRouter();
  // Dagens grenser (demodata): 10 mill i mobil og nettbank, 5 mill på Telegiro.
  const [onlineLimit, setOnlineLimit] = useState<string | null>("10000000");
  const [telegiroLimit, setTelegiroLimit] = useState<string | null>("5000000");
  // «Lagre» lagrer ingenting ennå; kvitteringen vises til neste endring.
  const [saved, setSaved] = useState(false);
  const change = (set: (v: string) => void) => (v: string) => {
    set(v);
    setSaved(false);
  };

  return (
    <Theme colorScheme={darkMode ? "dark" : "light"}>
      {/* Toppfelt med brødsmulesti, samme oppsett som på standingOrders */}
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
              { text: "Beløpsgrense ved betaling" },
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
          {/* Samme bredde som skjemaet under (488px), så ingressen brytes i
              takt med feltene. */}
          <div style={{ maxWidth: "488px" }}>
            <H1 size="x-large" bottom="x-small">Beløpsgrense ved betaling</H1>
            <P>
              Sett grenser for hvor mye du kan betale eller overføre ut av kontoene dine i løpet av en
              kalendermåned.
            </P>
          </div>

          {/* Samme skjemabredde og luft mellom feltene som på Overføring. */}
          <div style={{ display: "flex", flexDirection: "column", gap: "32px", maxWidth: "488px", width: "100%" }}>
            <LimitDropdown id="limit-online" label="Mobil og nettbank" value={onlineLimit} onChange={change(setOnlineLimit)} />
            <LimitDropdown id="limit-telegiro" label="Telegiro" value={telegiroLimit} onChange={change(setTelegiroLimit)} />
            {saved && <FormStatus state="success" text="Beløpsgrensene er lagret." />}
            {/* Tilbake + Lagre, samme oppsett som Tilbake + Overfør på Overføring.
                Tilbake går til forrige side i historikken. */}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-small)" }}>
              <Button variant="tertiary" text="Tilbake" icon={chevron_left} iconPosition="left" onClick={() => router.back()} />
              <Button variant="primary" text="Lagre" onClick={() => setSaved(true)} />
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

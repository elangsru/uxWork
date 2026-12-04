"use client";

import { useState } from "react";
import Theme from "@dnb/eufemia/shared/Theme";
import ToolsPanel from "../paymentsOverview/ToolsPanel";
import useSessionFlag from "../shared/useSessionFlag";
import { Anchor, Avatar, Breadcrumb, Button } from "@dnb/eufemia/components";
import { H1, P } from "@dnb/eufemia/elements";
import { pay_from, transfer } from "@dnb/eufemia/icons";
import GroupCard from "../paymentsOverview/GroupCard";
import { accountDetails, accountKeys, fmtAmount, relativeDate, type AccountKey, type Transaction } from "../paymentsOverview/data";
// Gruppekortene (GroupCard) og radene er stylet her.
import "../paymentsOverview/paymentsOverview.css";

// Faste oppdrag (standing orders). Samme gruppekort som «Til forfall» på
// Betalingsoversikt, gruppert på konto: kontonavn og saldo i toppraden, og
// foreløpig én fast betaling per konto. Demodata, ikke koblet til oversikten.
const standingOrders: Transaction[] = [
  { id: "fast-kim-olsen", ...relativeDate(6), recipient: "Kim Olsen", amountNok: 500, accountKey: "felleskonto", type: "betaling", avatarKind: "person", toAccount: "1206 33 45871", message: "Konsertbilletter" },
  { id: "fast-ask", ...relativeDate(20), recipient: "ASK", amountNok: 1500, accountKey: "lonnskonto", type: "overforing", icon: "investment" },
];

// Ingen godkjenning av faste oppdrag, men GroupCard krever settet.
const noConfirmed = new Set<string>();

export default function StandingOrders() {
  // Tools-menyen (oppe til høyre): dark mode, samme som på de andre sidene.
  const [darkMode, setDarkMode] = useSessionFlag("darkMode");
  const [toolsOpen, setToolsOpen] = useSessionFlag("toolsOpen");
  // Alle kontoer åpne som standard, som på Betalingsoversikt.
  const [closed, setClosed] = useState<Record<AccountKey, boolean>>({} as Record<AccountKey, boolean>);
  const toggle = (key: AccountKey) => setClosed((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <Theme colorScheme={darkMode ? "dark" : "light"}>
      {/* Toppfelt med brødsmulesti, samme oppsett som på transfer */}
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
              { text: "Faste oppdrag" },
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
          {/* Egen wrapper så ingressen ligger tett under tittelen, som på Overføring. */}
          <div>
            <H1 size="x-large" bottom="x-small">Faste oppdrag</H1>
            <P>
              Oversikt over dine faste overføringer og betalinger. Listen inkluderer også dine sparemål dersom du
              har satt opp dette. Du har fortsatt tilgang til{" "}
              <Anchor href="#" target="_blank" rel="noopener noreferrer" noLaunchIcon>
                gammel løsning
              </Anchor>
              .
            </P>
            {/* Samme knapperad som på Betalingsoversikt: én primærknapp, resten
                sekundære. Går foreløpig til de vanlige skjemaene for overføring
                og betaling. */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--spacing-small)", marginTop: "var(--spacing-large)" }}>
              <Button variant="primary" text="Ny fast overføring" href="/transfer?fast=1" icon={transfer} iconPosition="left" />
              <Button variant="secondary" text="Ny fast betaling" href="/domesticPayment?fast=1" icon={pay_from} iconPosition="left" />
            </div>
          </div>

          {/* Én gruppe per konto, samme rekkefølge som på Betalingsoversikt. */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-large)" }}>
            {accountKeys.map((key) => {
              const acct = accountDetails[key];
              return (
                <GroupCard
                  key={key}
                  open={!closed[key]}
                  onToggle={() => toggle(key)}
                  header={`${acct.name} ${acct.number}`}
                  headerEnd={fmtAmount(acct.balance)}
                  rows={standingOrders.filter((t) => t.accountKey === key)}
                  overlineFor={(tx) => tx.date}
                  confirmedIds={noConfirmed}
                  onConfirm={() => {}}
                />
              );
            })}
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

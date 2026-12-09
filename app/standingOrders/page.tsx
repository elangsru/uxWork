"use client";

import { useState } from "react";
import Theme from "@dnb/eufemia/shared/Theme";
import ToolsPanel from "../paymentsOverview/ToolsPanel";
import useSessionFlag from "../shared/useSessionFlag";
import { Anchor, Avatar, Breadcrumb, Button } from "@dnb/eufemia/components";
// HelpButtonInline eksporteres ikke fra pakkeroten — må dyp-importeres,
// samme som på domesticPayment.
import HelpButtonInline, { HelpButtonInlineContent } from "@dnb/eufemia/components/help-button/HelpButtonInline";
import { H1, H2, P } from "@dnb/eufemia/elements";
import { pay_from, transfer } from "@dnb/eufemia/icons";
import GroupCard from "../paymentsOverview/GroupCard";
import { accountDetails, relativeDate, type Transaction } from "../paymentsOverview/data";
// Gruppekortene (GroupCard) og radene er stylet her.
import "../paymentsOverview/paymentsOverview.css";

// Faste oppdrag (standing orders). Delt i tre seksjoner (fast overføring,
// fast betaling, sparemål). Innenfor hver seksjon brukes samme gruppekort som
// «Til forfall» på Betalingsoversikt, gruppert på konto: kontonavn og nummer i
// toppraden, uten saldo. Demodata, ikke koblet til oversikten.
// Overlinjen over navnet viser neste trekk og frekvens («Neste trekk: 7. desember
// 2026 - Ukentlig»). Meldingen brukeren har skrevet inn vises som tag under
// navnet (samme badge som «eFaktura» på Betalingsoversikt); uten melding ingen tag.
// `from` overstyrer kontoen raden trekkes fra, for kontoer som ikke finnes i
// Betalingsoversikt-dataene (f.eks. ASK). Kortene grupperes på denne kontoen.
// `groupId` skiller kort med samme kontonavn og -nummer (f.eks. duplisert ASK-gruppe).
type FromAccount = { name: string; number: string; groupId?: string };
type StandingOrder = Transaction & { frequency: string; from?: FromAccount };

const askAccount: FromAccount = { name: "ASK-delkonto", number: "xxx" };
const lonnskontoAsk: FromAccount = { ...accountDetails.lonnskonto, groupId: "lonnskonto-ask" };
const groupIdOf = (a: FromAccount) => a.groupId ?? a.number;
const fromAccountOf = (t: StandingOrder): FromAccount => t.from ?? accountDetails[t.accountKey];
// `showAccountNumbers`: seksjonen kan vise mottakerens kontonummer under navnet når
// «Show TO account number» er på. Sparemål og fond aldri. Frakontoen i «Fra:»-toppen
// viser alltid nummeret.
type Section = { key: string; title: string; rows: StandingOrder[]; help?: { content: React.ReactNode }; showAccountNumbers?: boolean };
/** Kontonummer med punktum, som i resten av løsningen (1503.84.20517). */
const dotted = (n: string) => n.replace(/ /g, ".");

// Bygges ved render, ikke på modulnivå: datoene er relative til i dag, og en
// modul som ble lastet på serveren i går ga gårsdagens datoer i SSR-HTML-en
// og hydreringsfeil når klienten regnet ut dagens.
const buildSections = (): Section[] => [
  {
    key: "overforing",
    title: "Fast overføring",
    help: { content: <>Fast overføring mellom egne kontoer i DNB. Det kan være kontoer du selv eier eller som du disponerer.</> },
    showAccountNumbers: true,
    rows: [
      // Intro-kontoene (barnas kontoer). Kontonumre, beløp og frekvens er demodata.
      { id: "fast-intro-aksel", ...relativeDate(3), recipient: "Intro Aksel", amountNok: 300, accountKey: "lonnskonto", type: "overforing", icon: "account", toAccount: "1503 84 20517", message: "Ukelønn", frequency: "Ukentlig" },
      { id: "fast-intro-erika", ...relativeDate(3), recipient: "Intro Erika", amountNok: 300, accountKey: "lonnskonto", type: "overforing", icon: "account", toAccount: "1503 84 20568", message: "Ukelønn", frequency: "Ukentlig" },
      // Kontonummer, dato og frekvens er demodata.
      { id: "fast-sparing-ferie", ...relativeDate(15), recipient: "Sparekonto", amountNok: 700, accountKey: "lonnskonto", type: "overforing", icon: "savings", toAccount: "1503 84 20591", message: "Feriesparing 2027", frequency: "Månedlig" },
    ],
  },
  {
    key: "betaling",
    title: "Fast betaling",
    help: { content: <>Fast betaling er gjentakende betalinger som går til andre personer eller kontoer i andre banker.</> },
    showAccountNumbers: true,
    rows: [
      { id: "fast-kim-olsen", ...relativeDate(6), recipient: "Kim Olsen", amountNok: 500, accountKey: "felleskonto", type: "betaling", avatarKind: "person", toAccount: "1206 33 45871", message: "Husleia", frequency: "Månedlig" },
    ],
  },
  {
    key: "sparemal",
    title: "Sparemål",
    // «?» bak tittelen, samme utvidbare hjelpetekst som ved «Fra konto» på Betal.
    help: {
      content: (
        <>
          Sparemål vises her dersom du har valgt spareregel Fast sparing, men administreres under{" "}
          <Anchor href="https://www.dnb.no/segp/apps/nbp/sparemal?segment=segp#/" target="_blank" rel="noopener noreferrer">
            Sparemål
          </Anchor>
          .
        </>
      ),
    },
    rows: [
      { id: "fast-ny-bil", ...relativeDate(11), recipient: "Ny bil", amountNok: 2000, accountKey: "lonnskonto", type: "overforing", icon: "goal", toAccount: "1503 72 91346", frequency: "Månedlig" },
      // Kontonummer og dato er demodata.
      { id: "fast-buffer", ...relativeDate(11), recipient: "Buffer", amountNok: 500, accountKey: "lonnskonto", type: "overforing", icon: "goal", toAccount: "1503 72 91389", frequency: "Månedlig" },
    ],
  },
];

/** Dager fra i dag til neste gang det er `day`. i måneden (i dag teller med). */
function daysUntilDayOfMonth(day: number): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const next = new Date(today.getFullYear(), today.getMonth(), day);
  if (next < today) next.setMonth(next.getMonth() + 1);
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

// Siste seksjon, bare når «Show savings agreement fund» er på i Configurations.
// Plasseringskonto står som tekst under fondsnavnet; spareavtalenavnet er taggen.
// Månedlig trekk den 12. Beløp er demodata. To kort: ASK-delkonto (Europa Index
// og Teknologi) og Lønnskonto (Europa Index, Plasseringskonto Generell).
const buildFundSection = (): Section => ({
  key: "fond",
  title: "Spareavtaler i fond",
  // «?» bak tittelen, samme utvidbare hjelpetekst som på Sparemål.
  help: {
    content: (
      <>
        Spareavtaler i fond vises her, men administreres under{" "}
        <Anchor href="https://www.dnb.no/segp/apps/nbp/sds-funds/funds/savings-agreements" target="_blank" rel="noopener noreferrer">
          Sparing og investering
        </Anchor>
        .
      </>
    ),
  },
  rows: [
    { id: "fast-fond-europa", ...relativeDate(daysUntilDayOfMonth(12)), recipient: "DNB Europa Index A", amountNok: 1000, accountKey: "lonnskonto", from: askAccount, type: "overforing", icon: "funds", subline: "Plasseringskonto ASK", message: "Konfirmasjon Olivia", frequency: "Månedlig" },
    { id: "fast-fond-teknologi-ask", ...relativeDate(daysUntilDayOfMonth(12)), recipient: "DNB Teknologi", amountNok: 1000, accountKey: "lonnskonto", from: askAccount, type: "overforing", icon: "funds", subline: "Plasseringskonto ASK", message: "Konfirmasjon Olivia", frequency: "Månedlig" },
    { id: "fast-fond-europa-2", ...relativeDate(daysUntilDayOfMonth(12)), recipient: "DNB Europa Index A", amountNok: 200, accountKey: "lonnskonto", from: lonnskontoAsk, type: "overforing", icon: "funds", subline: "Plasseringskonto Generell", message: "Småsparing ferie", frequency: "Månedlig" },
  ],
});

// Ingen godkjenning av faste oppdrag, men GroupCard krever settet.
const noConfirmed = new Set<string>();

export default function StandingOrders() {
  // Tools-menyen (oppe til høyre): dark mode, samme som på de andre sidene.
  const [darkMode, setDarkMode] = useSessionFlag("darkMode");
  const [toolsOpen, setToolsOpen] = useSessionFlag("toolsOpen");
  const [showFundSavings, setShowFundSavings] = useSessionFlag("showSavingsAgreementFund");
  // Plasseringskonto under fondsnavnet; bryteren vises bare når fondseksjonen er på.
  const [showPlacementAccount, setShowPlacementAccount] = useSessionFlag("showPlacementAccount", true);
  // Spareavtalenavn-taggen på fond; samme logikk som plasseringskonto.
  const [showAgreementName, setShowAgreementName] = useSessionFlag("showSavingsAgreementName", true);
  // Sparemål er skjult som standard; bryteren viser seksjonen.
  const [showSavingsGoals, setShowSavingsGoals] = useSessionFlag("showSavingsGoals");
  // Kontonumre på fast overføring og fast betaling; av som standard.
  const [showAccountNumber, setShowAccountNumber] = useSessionFlag("showAccountNumber");
  // Én gang per montering (og per request på serveren), se buildSections.
  const [sections] = useState(buildSections);
  const [fundSection] = useState(buildFundSection);
  const visibleSections = [
    ...sections.filter((s) => s.key !== "sparemal" || showSavingsGoals),
    ...(showFundSavings ? [fundSection] : []),
  ];
  // Alle grupper åpne som standard, som på Betalingsoversikt. Nøkkelen er
  // seksjon + konto, så samme konto kan lukkes i én seksjon uten de andre.
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setClosed((prev) => ({ ...prev, [key]: !prev[key] }));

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
              Oversikt over dine faste overføringer og betalinger. Listen inkluderer også dine sparemål eller spareavtaler i fond dersom du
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

          {/* Én seksjon per type oppdrag. Inni seksjonen én gruppe per konto
              som har oppdrag, samme rekkefølge som på Betalingsoversikt. */}
          {visibleSections.map((section) => (
            <section key={section.key} style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-small)" }}>
              {section.help ? (
                <div>
                  <H2 size="large">
                    {section.title}
                    <span style={{ marginLeft: "0.45em", whiteSpace: "nowrap" }}>
                      <HelpButtonInline contentId={`${section.key}-help`} help={section.help} />
                    </span>
                  </H2>
                  <HelpButtonInlineContent contentId={`${section.key}-help`} help={section.help} top="x-small" />
                </div>
              ) : (
                <H2 size="large">{section.title}</H2>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-large)" }}>
                {/* Ett kort per konto det trekkes fra, i den rekkefølgen
                    kontoene først dukker opp i seksjonen. */}
                {[...new Map(section.rows.map((t) => [groupIdOf(fromAccountOf(t)), fromAccountOf(t)])).values()]
                  .map((acct) => {
                    const groupKey = `${section.key}-${groupIdOf(acct)}`;
                    const withNumbers = showAccountNumber && section.showAccountNumbers;
                    return (
                      <GroupCard
                        key={groupKey}
                        open={!closed[groupKey]}
                        onToggle={() => toggle(groupKey)}
                        header={`Fra: ${acct.name} ${acct.number}`}
                        rows={section.rows
                          .filter((t) => groupIdOf(fromAccountOf(t)) === groupIdOf(acct))
                          // Meldingen blir taggen under navnet; uten melding ingen tag.
                          .map((t) => ({
                            ...t,
                            // Kontonummeret som tekst under navnet, samme stil som plasseringskonto på fond.
                            // Plasseringskonto på fond skjules når «Show plasseringskonto» er av.
                            subline: withNumbers && t.toAccount
                              ? dotted(t.toAccount)
                              : section.key === "fond" && !showPlacementAccount ? undefined : t.subline,
                            // Spareavtalenavn-taggen på fond skjules når «Show savings agreement name» er av.
                            badge: section.key === "fond" && !showAgreementName ? undefined : t.message || undefined,
                          }))}
                        overlineFor={(tx) => {
                          const frequency = section.rows.find((t) => t.id === tx.id)?.frequency;
                          return `Neste trekk: ${tx.date}${frequency ? ` - ${frequency}` : ""}`;
                        }}
                        confirmedIds={noConfirmed}
                        onConfirm={() => {}}
                      />
                    );
                  })}
              </div>
            </section>
          ))}
        </main>
      </div>
      <ToolsPanel
        open={toolsOpen}
        onOpenChange={setToolsOpen}
        toggles={[
          { label: "Show TO account number", checked: showAccountNumber, onChange: setShowAccountNumber },
          { label: "Show savings goals", checked: showSavingsGoals, onChange: setShowSavingsGoals },
          { label: "Show savings agreement fund", checked: showFundSavings, onChange: setShowFundSavings },
          ...(showFundSavings
            ? [
                { label: "Show plasseringskonto", checked: showPlacementAccount, onChange: setShowPlacementAccount },
                { label: "Show savings agreement name", checked: showAgreementName, onChange: setShowAgreementName },
              ]
            : []),
          { label: "Dark mode", checked: darkMode, onChange: setDarkMode },
        ]}
      />
    </Theme>
  );
}

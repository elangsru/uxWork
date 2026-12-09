"use client";

import { useState, useSyncExternalStore } from "react";
import Theme from "@dnb/eufemia/shared/Theme";
import ToolsPanel from "../paymentsOverview/ToolsPanel";
import useSessionFlag from "../shared/useSessionFlag";
import { Anchor, Autocomplete, Avatar, Breadcrumb, Button, Card, Dialog, Filter, Grid, Stat } from "@dnb/eufemia/components";
// HelpButtonInline eksporteres ikke fra pakkeroten — må dyp-importeres,
// samme som på domesticPayment.
import HelpButtonInline, { HelpButtonInlineContent } from "@dnb/eufemia/components/help-button/HelpButtonInline";
import { H1, H3, P } from "@dnb/eufemia/elements";
import { pay_from, transfer } from "@dnb/eufemia/icons";
import FilterBox from "../paymentsOverview/FilterBox";
import EditDomesticPaymentForm from "../paymentsOverview/EditDomesticPaymentForm";
import EditTransferForm from "../paymentsOverview/EditTransferForm";
import GroupCard from "../paymentsOverview/GroupCard";
import { frequencies, type Frequency } from "../shared/RecurringFields";
import { RECIPIENT_FILTER_LABEL, recipientOptionsFor, selectedNames } from "../paymentsOverview/NameFilters";
import { ALL_ACCOUNTS, LOCALE, accountDetails, fmtAmount, isoLocalDate, relativeDate, type Transaction } from "../paymentsOverview/data";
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
// `endDate`: stoppdato (ISO), forhåndsutfylt som «Sluttdato» i redigeringsmodalen.
type StandingOrder = Transaction & { frequency: string; from?: FromAccount; endDate?: string };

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
      // Kontonummer, dato, frekvens og stoppdato er demodata.
      { id: "fast-sparing-ferie", ...relativeDate(15), recipient: "Sparekonto", amountNok: 700, accountKey: "lonnskonto", type: "overforing", icon: "savings", toAccount: "1503 84 20591", message: "Feriesparing 2027", frequency: "Månedlig", endDate: "2027-06-30" },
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

// «Frekvens» i filterpanelet. Lagres som «/frekvens/<verdi>», samme format som
// Filter.Selection, så hvert valg blir sin egen tag.
const FREQUENCY_FILTER_KEY = "/frekvens";
const FREQUENCY_FILTER_LABEL = "Frekvens";
// «Alle mottakere» i Mottaker-nedtrekket. Kan ikke kollidere med et navn.
const ALL_RECIPIENTS = "__alle__";

/** Belastningskonto-nedtrekket: kontoene det trekkes fra i de synlige
 *  seksjonene, filtrert på kontonummer. Saldo der den er kjent, som på
 *  «Til forfall» på Betalingsoversikt. */
function accountOptionsFor(sections: Section[]) {
  const accounts = new Map(sections.flatMap((s) => s.rows.map(fromAccountOf)).map((a) => [a.number, a]));
  return [
    { selectedKey: ALL_ACCOUNTS, content: ["Alle kontoer"] },
    ...[...accounts.values()].map((a) => {
      const balance = Object.values(accountDetails).find((d) => d.number === a.number)?.balance;
      return {
        selectedKey: a.number,
        content: [a.name, a.number.replace(/\./g, " ")],
        ...(balance !== undefined && { suffixValue: `kr ${balance.toLocaleString(LOCALE)}` }),
      };
    }),
  ];
}

// «Er siden hydrert?» — false på serveren og under hydreringen, true etterpå.
// Siden forhåndsrendres ved bygging, så datoer regnet ut på serveren er
// byggedagens; de vises derfor først når klienten har tatt over.
const subscribeNever = () => () => {};
const getHydrated = () => true;
const getHydratedOnServer = () => false;

/** Sum og antall trekk fra i dag til og med `end` (ISO-dato). Ukentlige
 *  oppdrag trekkes hver 7. dag fra neste trekk, så de kan telle flere ganger
 *  i en måned; månedlige én gang. Bare kommende trekk: dataene vet ikke hva
 *  som allerede er trukket. */
function sumUntil(rows: StandingOrder[], end: string): { amount: number; count: number } {
  let amount = 0;
  let count = 0;
  for (const t of rows) {
    const [y, m, d] = t.dateValue.split("-").map(Number);
    const step = t.frequency === "Ukentlig" ? 7 : null;
    for (let date = new Date(y, m - 1, d); isoLocalDate(date) <= end; date.setDate(date.getDate() + (step ?? 0))) {
      amount += t.amountNok;
      count += 1;
      if (step === null) break;
    }
  }
  return { amount, count };
}

/** Lønnsdag i måneden (demo: alltid den 20.). */
const PAYDAY = 20;

/** Søndag denne uken, siste dag denne måneden og dagen før neste lønn, som
 *  ISO-datoer, pluss selve lønnsdagen. Er det lønningsdag i dag, er neste
 *  lønn om en måned. */
function periodEnds(): { week: string; month: string; payday: string; nextPayday: string } {
  const today = new Date();
  const sunday = new Date(today);
  sunday.setDate(today.getDate() + ((7 - today.getDay()) % 7));
  const nextPayday = new Date(today.getFullYear(), today.getMonth() + (today.getDate() >= PAYDAY ? 1 : 0), PAYDAY);
  const dayBefore = new Date(nextPayday);
  dayBefore.setDate(nextPayday.getDate() - 1);
  return {
    week: isoLocalDate(sunday),
    month: isoLocalDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    payday: isoLocalDate(dayBefore),
    nextPayday: isoLocalDate(nextPayday),
  };
}

const fmtDayMonth = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { day: "numeric", month: "long" });
};

/** «Ukentlig» → «ukentlig» osv., verdien RecurringFields bruker. */
const frequencyValue = (label: string): Frequency =>
  frequencies.find((f) => f.label === label)?.value ?? "manedlig";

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
  // Summeringskortene (denne uken / denne måneden); av som standard.
  const [showAggregatedSum, setShowAggregatedSum] = useSessionFlag("showAggregatedSum");
  // Én gang per montering (og per request på serveren), se buildSections.
  const [sections] = useState(buildSections);
  const [fundSection] = useState(buildFundSection);
  const hydrated = useSyncExternalStore(subscribeNever, getHydrated, getHydratedOnServer);
  const shownSections = [
    ...sections.filter((s) => s.key !== "sparemal" || showSavingsGoals),
    ...(showFundSavings ? [fundSection] : []),
  ];
  // Filtervalgene. Konto og mottaker er vanlige enkeltvalg-nedtrekk øverst
  // (ingen tags); frekvens styres av Filter.Root (tags og «Fjern alle»).
  const [accountNumber, setAccountNumber] = useState<string | null>(null);
  const [recipient, setRecipient] = useState<string | null>(null);
  const [frequencies, setFrequencies] = useState<string[]>([]);
  const allRows = shownSections.flatMap((s) => s.rows);
  const accountOptions = accountOptionsFor(shownSections);
  // Mottakerlisten i seksjoner: fast overføring (egne kontoer) uten overskrift
  // øverst, deretter Betalingsmottakere (fast betaling), Sparemål og Fond.
  // Eufemia: groups er titlene, groupIndex peker på tittelen; bare første
  // gruppe kan være uten tittel.
  const recipientGroups = [
    { title: undefined, rows: shownSections.find((s) => s.key === "overforing")?.rows ?? [] },
    { title: "Betalingsmottakere", rows: shownSections.find((s) => s.key === "betaling")?.rows ?? [] },
    { title: "Sparemål", rows: shownSections.find((s) => s.key === "sparemal")?.rows ?? [] },
    { title: "Fond", rows: shownSections.find((s) => s.key === "fond")?.rows ?? [] },
  ].filter((g, i) => i === 0 || g.rows.length > 0);
  const recipientGroupTitles = recipientGroups.map((g) => g.title);
  const recipientOptions = [
    { selectedKey: ALL_RECIPIENTS, content: "Alle mottakere", groupIndex: 0 },
    ...recipientGroups.flatMap((g, groupIndex) => recipientOptionsFor(g.rows).map((o) => ({ ...o, groupIndex }))),
  ];
  const frequencyOptions = [...new Set(allRows.map((t) => t.frequency))].map((f) => ({ value: f, label: f }));
  const matches = (t: StandingOrder) =>
    (accountNumber === null || fromAccountOf(t).number === accountNumber) &&
    (recipient === null || t.recipient === recipient) &&
    (frequencies.length === 0 || frequencies.includes(t.frequency));
  // Seksjoner uten treff skjules helt.
  const visibleSections = shownSections
    .map((s) => ({ ...s, rows: s.rows.filter(matches) }))
    .filter((s) => s.rows.length > 0);
  // Summene følger seksjonene som er slått på i Configurations (sparemål,
  // fond), men ikke filteret. Regnes bare på klienten (datoene er relative til
  // i dag), på serveren vises skeleton.
  const ends = hydrated ? periodEnds() : null;
  const summary = ends && {
    week: sumUntil(allRows, ends.week),
    month: sumUntil(allRows, ends.month),
    // Trekk fra i dag til og med dagen før neste lønn.
    payday: sumUntil(allRows, ends.payday),
  };
  // Alle grupper åpne som standard, som på Betalingsoversikt. Nøkkelen er
  // seksjon + konto, så samme konto kan lukkes i én seksjon uten de andre.
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setClosed((prev) => ({ ...prev, [key]: !prev[key] }));
  // Fast overføring som er åpnet i redigeringsmodalen. «Lagre» lukker modalen
  // og viser «Endringen er lagret» i raden (saveTokens, som på Betalingsoversikt).
  const [editOrder, setEditOrder] = useState<StandingOrder | null>(null);
  const [saveTokens, setSaveTokens] = useState<Record<string, number>>({});
  const saveOrder = () => {
    if (editOrder === null) return;
    const id = editOrder.id;
    setSaveTokens((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    setEditOrder(null);
  };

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

          {/* Sum faste oppdrag denne uken, denne måneden og frem til lønn (den 20.),
              over filteret, side om side
              (under hverandre på små skjermer). Eufemia Stat i Card. Bare når
              «Show aggregated sum» er på i Configurations. */}
          {showAggregatedSum && (
          <Grid.Container columns={{ small: 1, medium: 3, large: 3 }} columnGap="medium" rowGap="medium">
            {([
              { key: "week", label: "Denne uken" },
              { key: "month", label: "Denne måneden" },
              { key: "payday", label: "Frem til lønn" },
            ] as const).map(({ key, label }, i) => {
              const value = summary?.[key];
              return (
                <Grid.Item key={key} span={{ small: "full", medium: [i + 1, i + 1], large: [i + 1, i + 1] }}>
                  <Card style={{ height: "100%" }}>
                    <Stat.Root skeleton={!value}>
                      <Stat.Label>{label}</Stat.Label>
                      <Stat.Content direction="vertical">
                        <Stat.Currency value={value?.amount ?? 0} decimals={2} srLabel={`Sum faste oppdrag ${label.toLowerCase()}`} />
                        <Stat.Info>
                          {value && ends
                            ? key === "payday"
                              ? `${value.count} trekk før lønn ${fmtDayMonth(ends.nextPayday)}`
                              : `${value.count} trekk til og med ${fmtDayMonth(ends[key])}`
                            : "Laster"}
                        </Stat.Info>
                      </Stat.Content>
                    </Stat.Root>
                  </Card>
                </Grid.Item>
              );
            })}
          </Grid.Container>
          )}

          {/* Samme filterboks som «Til forfall» på Betalingsoversikt:
              Belastningskonto og Mottaker øverst, filterknappen ved siden av
              Mottaker, og Frekvens inne i panelet. */}
          <Filter.Root
            id="so-filter"
            onChange={({ filters }) => {
              setFrequencies(selectedNames(filters, FREQUENCY_FILTER_KEY));
            }}
          >
            <FilterBox
              fields={[
                <Autocomplete
                  key="konto"
                  label="Belastningskonto"
                  size="medium"
                  data={accountOptions}
                  placeholder="Alle"
                  stretch
                  showSubmitButton
                  submitButtonTitle=""
                  onChange={({ data }) => {
                    const key =
                      data && typeof data === "object" && "selectedKey" in data ? String(data.selectedKey) : null;
                    setAccountNumber(key === null || key === ALL_ACCOUNTS ? null : key);
                  }}
                  // X i feltet nullstiller til alle kontoer.
                  showClearButton
                  onClear={() => setAccountNumber(null)}
                />,
                <div key="mottaker" className="po-date-filter">
                  <div style={{ flex: "1 1 14rem", minWidth: 0 }}>
                    {/* Ett valg om gangen, som Belastningskonto: valget står i
                        feltet og byttes ved å velge en annen fra listen. */}
                    <Autocomplete
                      label={RECIPIENT_FILTER_LABEL}
                      size="medium"
                      data={recipientOptions}
                      groups={recipientGroupTitles}
                      placeholder="Alle"
                      stretch
                      showSubmitButton
                      submitButtonTitle=""
                      onChange={({ data }) => {
                        const key =
                          data && typeof data === "object" && "selectedKey" in data ? String(data.selectedKey) : null;
                        setRecipient(key === null || key === ALL_RECIPIENTS ? null : key);
                      }}
                      // X i feltet nullstiller til alle mottakere.
                      showClearButton
                      onClear={() => setRecipient(null)}
                    />
                  </div>
                  <Filter.PanelButton />
                </div>,
              ]}
            >
              <Filter.Panel>
                <Filter.Selection
                  label={FREQUENCY_FILTER_LABEL}
                  filterKey={FREQUENCY_FILTER_KEY}
                  defaultOpen
                  data={frequencyOptions}
                />
              </Filter.Panel>
              {/* Bare når noe er valgt, ellers gir den tomme raden ekstra luft. */}
              {frequencies.length > 0 && <Filter.ActiveFilters />}
            </FilterBox>
          </Filter.Root>

          {visibleSections.length === 0 && <P>Ingen faste oppdrag passer filteret.</P>}

          {/* Én seksjon per type oppdrag. Inni seksjonen én gruppe per konto
              som har oppdrag, samme rekkefølge som på Betalingsoversikt. */}
          {visibleSections.map((section) => (
            <section key={section.key} style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-small)" }}>
              {section.help ? (
                <div>
                  <H3>
                    {section.title}
                    <span style={{ marginLeft: "0.45em", whiteSpace: "nowrap" }}>
                      <HelpButtonInline contentId={`${section.key}-help`} help={section.help} />
                    </span>
                  </H3>
                  <HelpButtonInlineContent contentId={`${section.key}-help`} help={section.help} top="x-small" />
                </div>
              ) : (
                <H3>{section.title}</H3>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-large)" }}>
                {/* Ett kort per konto det trekkes fra, i den rekkefølgen
                    kontoene først dukker opp i seksjonen. */}
                {[...new Map(section.rows.map((t) => [groupIdOf(fromAccountOf(t)), fromAccountOf(t)])).values()]
                  .map((acct) => {
                    const groupKey = `${section.key}-${groupIdOf(acct)}`;
                    const withNumbers = showAccountNumber && section.showAccountNumbers;
                    const groupRows = section.rows.filter((t) => groupIdOf(fromAccountOf(t)) === groupIdOf(acct));
                    // Sum-rad nederst i kortet, som på Betalingsoversikt: antall og
                    // samlet beløp for oppdragene av denne typen fra kontoen. Ingen
                    // sum når kortet bare har ett oppdrag.
                    const groupTotal = groupRows.reduce((sum, t) => sum + t.amountNok, 0);
                    return (
                      <GroupCard
                        key={groupKey}
                        open={!closed[groupKey]}
                        onToggle={() => toggle(groupKey)}
                        header={`Fra: ${acct.name} ${acct.number}`}
                        rows={groupRows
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
                          // Datoen fylles inn etter hydrering, se getHydrated.
                          return `Neste trekk: ${hydrated ? tx.date : "…"}${frequency ? ` - ${frequency}` : ""}`;
                        }}
                        sum={
                          groupRows.length > 1
                            ? { label: `Sum ${groupRows.length} trekk`, amounts: [{ text: fmtAmount(groupTotal) }] }
                            : undefined
                        }
                        confirmedIds={noConfirmed}
                        onConfirm={() => {}}
                        // Fast overføring og fast betaling kan redigeres.
                        onRowClick={
                          section.key === "overforing" || section.key === "betaling"
                            ? (tx) => setEditOrder(section.rows.find((t) => t.id === tx.id) ?? null)
                            : undefined
                        }
                        saveTokens={saveTokens}
                      />
                    );
                  })}
              </div>
            </section>
          ))}
        </main>
      </div>
      {/* Samme modal som på Betalingsoversikt (overføring eller betaling), med
          «Fast overføring»/«Fast betaling» slått på og dato, frekvens og
          stoppdato forhåndsutfylt. */}
      <Dialog
        title={editOrder?.type === "betaling" ? "Betaling til" : "Overføring til"}
        open={editOrder !== null}
        omitTriggerButton
        className="po-edit-dialog"
        onClose={() => setEditOrder(null)}
      >
        {/* Monteres på nytt for hver åpning, så feltene starter fra oppdraget. */}
        {editOrder &&
          (editOrder.type === "betaling" ? (
            // Fast betaling bruker betalingsvisningen (som Kim Olsen på
            // Betalingsoversikt), med «Fast betaling»-bryteren.
            <EditDomesticPaymentForm
              tx={editOrder}
              accountName={fromAccountOf(editOrder).name}
              onClose={() => setEditOrder(null)}
              onSave={saveOrder}
              recurring={{ frequency: frequencyValue(editOrder.frequency), endDate: editOrder.endDate }}
            />
          ) : (
            <EditTransferForm
              tx={editOrder}
              accountName={fromAccountOf(editOrder).name}
              onClose={() => setEditOrder(null)}
              onSave={saveOrder}
              recurring={{ frequency: frequencyValue(editOrder.frequency), endDate: editOrder.endDate }}
            />
          ))}
      </Dialog>
      <ToolsPanel
        open={toolsOpen}
        onOpenChange={setToolsOpen}
        toggles={[
          { label: "Show TO account number", checked: showAccountNumber, onChange: setShowAccountNumber },
          { label: "Show aggregated sum", checked: showAggregatedSum, onChange: setShowAggregatedSum },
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

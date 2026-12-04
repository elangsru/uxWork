"use client";

import { useState, useEffect, type CSSProperties } from "react";
import Theme from "@dnb/eufemia/shared/Theme";
import { Avatar, Breadcrumb, Button, FormStatus, Icon, List, Switch } from "@dnb/eufemia/components";
import FeedbackModule from "../shared/FeedbackModule";
import { H1, H2, Hr, P } from "@dnb/eufemia/elements";
import { filter, close } from "@dnb/eufemia/icons";

const PAYMENT = {
  fromName: "Lønnskonto",
  fromNumber: "7001 19 60764",
  toName: "Espen Lunar",
  toNumber: "9602 07 17286",
  amount: "1,00 kr",
  date: "21. september 2025",
};

export default function InternationalPaymentConfirmation() {
  const [toolsOpen, setToolsOpen] = useState(false);
  // På som standard; kan slås av med «Show feedback» i Configurations.
  const [showFeedback, setShowFeedback] = useState(true);
  const [showDateInfo, setShowDateInfo] = useState(false);
  const [fullWidth, setFullWidth] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [message, setMessage] = useState("");
  const [paymentType, setPaymentType] = useState("sepa");
  const [costOption, setCostOption] = useState("delt");
  const [fromName, setFromName] = useState("");
  const [fromNumber, setFromNumber] = useState("");
  const [toName, setToName] = useState("");
  const [toNumber, setToNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [amountInNok, setAmountInNok] = useState(false);
  const [currencyCode, setCurrencyCode] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  // Tilfeldig transaksjons-ID på 10 tegn (store bokstaver og tall). Lages på
  // klienten etter mount, så server og klient ikke får ulik verdi.
  const [transactionId, setTransactionId] = useState("");

  useEffect(() => {
    // Egen nøkkel: skjemastegene lagrer «fullWidth» som av, men kvitteringen
    // skal åpne i full bredde uansett hva som var valgt der.
    const fw = sessionStorage.getItem("confirmationFullWidth");
    const dm = sessionStorage.getItem("darkMode");
    const to = sessionStorage.getItem("toolsOpen");
    setFullWidth(fw === null ? true : fw === "true");
    setDarkMode(dm === "true");
    setToolsOpen(to === "true");
    setMessage(sessionStorage.getItem("message") ?? "");
    setPaymentType(sessionStorage.getItem("paymentType") ?? "sepa");
    setCostOption(sessionStorage.getItem("costOption") ?? "delt");
    setFromName(sessionStorage.getItem("fromName") ?? "");
    setFromNumber(sessionStorage.getItem("fromNumber") ?? "");
    setToName(sessionStorage.getItem("toName") ?? "");
    setToNumber(sessionStorage.getItem("toNumber") ?? "");
    setAmount(sessionStorage.getItem("amount") ?? "");
    setAmountInNok(sessionStorage.getItem("amountInNok") === "true");
    setCurrencyCode(sessionStorage.getItem("currencyCode") ?? "");
    setPaymentDate(sessionStorage.getItem("paymentDate") ?? "");
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    setTransactionId(Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join(""));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) sessionStorage.setItem("confirmationFullWidth", String(fullWidth));
  }, [fullWidth, hydrated]);

  useEffect(() => {
    if (hydrated) sessionStorage.setItem("darkMode", String(darkMode));
  }, [darkMode, hydrated]);

  useEffect(() => {
    if (hydrated) sessionStorage.setItem("toolsOpen", String(toolsOpen));
  }, [toolsOpen, hydrated]);

  if (!hydrated) {
    return <div style={{ minHeight: "100vh", background: "var(--token-color-background-neutral-subtle)" }} />;
  }

  const isEuropa = paymentType === "europa";
  const isSepa = paymentType === "sepa";
  const cost = isEuropa
    ? 30
    : isSepa
    ? 0
    : costOption === "jeg"
    ? 410
    : costOption === "mottaker"
    ? 0
    : 60;
  // Betalingstypen vises i grått under beløpet; tittelen er bare «Pris».
  const costLabel = isEuropa
    ? "Europa-betaling"
    : isSepa
    ? "SEPA-betaling"
    : "Cross border-betaling";
  const fmtNok = (v: number) => v.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtDate = (iso: string) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });
  };
  const costDisplay = isEuropa
    ? "kr 30,00"
    : isSepa
    ? "kr 0,00"
    : `NOK ${fmtNok(cost)}`;

  const exchangeRates: Record<string, number> = {
    EUR: 10.84, USD: 9.85, GBP: 12.85, SEK: 0.95, DKK: 1.46, CHF: 11.5, JPY: 0.064, NOK: 1,
  };
  const rate = currencyCode ? exchangeRates[currencyCode] ?? 1 : 1;
  const amountNum = parseFloat(amount.replace(",", ".")) || 0;
  const foreignAmount = amountInNok ? amountNum / rate : amountNum;
  const nokAmount = amountInNok ? amountNum : amountNum * rate;

  return (
    <Theme colorScheme={darkMode ? "dark" : "light"}>
      <style>{`
        /* Eufemia 11.17.0-tilpasninger, se paymentsOverview.css for samme grep.
           --list-item-cell-height (ny, 32px) gir lista nye min-høyder og
           marger; med linjehøyden blir radene som i 11.16.1.
           --ip-card-stroke: kantfargen på kortene var #f2f2f5 (stroke- og
           background-neutral-alternative i 11.16.1). I 11.17.0 ble de
           #f8f8f8 og #ccc. Nærmeste nå er stroke-neutral-subtle (#ebebeb);
           i mørk modus er stroke-neutral-alternative fortsatt #333 som før. */
        .eufemia-theme { --ip-card-stroke: var(--token-color-stroke-neutral-subtle); }
        .eufemia-theme__color-scheme--dark { --ip-card-stroke: var(--token-color-stroke-neutral-alternative); }
        .eufemia-theme .dnb-list--variant-basic { --list-item-cell-height: var(--line-height-basis); }
        /* Unntak: rader med 32px-avatar (medium). Der er 2rem nettopp Eufemias
           mål for å midtstille navnet mot avataren; med linjehøyden sto navnet
           4px over avatarens midte. */
        .eufemia-theme .dnb-list--variant-basic :is(.dnb-list__item, .dnb-list__item__accordion__header, .dnb-list__item__action__button):has(> .dnb-list__item__start .dnb-avatar--size-medium) { --list-item-cell-height: 2rem; }
        /* 11.17.0 toppjusterer tittelen. Før sto den midt i rader med tolinjers
           verdi til høyre (Betalt til, Beløp). */
        .receipt-list .dnb-list__item__title { align-self: center; }
        .receipt-list .dnb-list__item::after { display: none !important; }
        .receipt-list .dnb-list__item { border-radius: 0 !important; }
        .receipt-list .dnb-list__item:not(:last-child) {
          border-bottom: 1px solid var(--token-color-stroke-neutral-subtle);
        }
        /* Infoboks under Dato: ingen skillelinje over, og tett under raden. */
        .receipt-list .dnb-list__item__footer-separator { display: none; }
        .receipt-list .dnb-list__item__footer { padding-top: 0; }
      `}</style>
      {/* Toppfelt med brødsmulesti, samme oppsett som på Betal utland */}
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
              { text: "Betal utland" },
            ]}
          />
          <div style={{ marginLeft: "auto", display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
            <Avatar size="medium" variant="primary" hasLabel>E</Avatar>
            <Button variant="tertiary" size="small" icon="chevron_down" iconPosition="right">Meg</Button>
          </div>
        </div>
      </div>
      <div
        style={{
          background: "var(--token-color-background-neutral-subtle)",
          minHeight: "calc(100vh - 80px)",
          padding: "48px",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            background: "var(--token-color-background-neutral)",
            boxShadow: "0px 8px 16px 0px rgba(51,51,51,0.08)",
            padding: "48px 96px",
            display: "flex",
            flexDirection: "column",
            gap: "32px",
            minHeight: "calc(100vh - 176px)",
            boxSizing: "border-box",
            maxWidth: "72rem",
            margin: "0 auto",
            width: "100%",
            alignItems: "stretch",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "32px", maxWidth: fullWidth ? "100%" : "488px", width: "100%" }}>
            {/* Hero etter malen «Hero/status» i Figma: ingen boks, innholdet står
                rett på siden. Avstander fra malen:
                - 40px (responsive-layout-xl) mellom tittel og innhold og mellom
                  tekstblokkene: large + x-small (32 + 8px), Eufemias måte å
                  kombinere trinn på.
                - 56px (layout-3xl = --spacing-xx-large) under hero. Over hero
                  brukes kortets 48px toppadding, så tittelen står på samme
                  høyde som på de andre sidene og ikke hopper ved navigering.
                - 16px (--spacing-small) mellom knappene.
                Kortet har 48px toppadding og 32px gap mellom barna, så det
                trekkes fra der malens tall ellers ville blitt for store. */}
            <section
              aria-labelledby="receipt-status-title"
              style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing-large) + var(--spacing-x-small))" }}
            >
              {/* Tittel og knapper side om side med illustrasjonen; brytes under
                  hverandre når det blir trangt (minst 288px hver, som i malen). */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--spacing-xx-large) calc(var(--spacing-large) + var(--spacing-x-small))", alignItems: "flex-start" }}>
                <div
                  style={{
                    flex: "1 1 0",
                    minWidth: "18rem",
                    maxWidth: "35rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "calc(var(--spacing-large) + var(--spacing-x-small))",
                  }}
                >
                  {/* Sidetittelen er selve kvitteringen; «Betal utland» står i
                      brødsmulestien og fanetittelen. */}
                  <H1 id="receipt-status-title" size="x-large" style={{ margin: 0 }}>Betalingen er lagt til forfall</H1>
                  <P style={{ margin: 0 }}>Du finner den i betalingsoversikten der den kan redigeres frem til forfall.</P>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--spacing-small)" }}>
                    <Button variant="primary" text="Ny betaling" href="/internationalPayment" />
                    <Button variant="tertiary" text="Til betalingsoversikt" href="/paymentsOverview" />
                  </div>
                </div>
                {/* Dekorativ: tittelen sier allerede at betalingen er lagt til forfall. */}
                <div style={{ flex: "1 1 0", minWidth: "18rem", display: "flex", justifyContent: "center" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/illustrations/payment-complete.svg" alt="" width={232} height={232} />
                </div>
              </div>
            </section>
            {/* Skillelinje i full bredde av kortet: trekkes ut over kortets
                96px sidepadding, som «Divider» i malen. 56px over (hero sin
                bunnpadding) og 48px under (malens «Application slot»,
                = --spacing-x-large), minus kortets 32px gap på hver side. */}
            <Hr
              space={0}
              style={{
                marginInline: "-96px",
                width: "calc(100% + 192px)",
                marginTop: "calc(var(--spacing-xx-large) - 32px)",
                marginBottom: "calc(var(--spacing-x-large) - 32px)",
              }}
            />

          {/* Detaljer */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <H2 style={{ margin: 0 }}>Detaljer</H2>
            <div
              className="receipt-list"
              style={{
                outline: "1px solid var(--ip-card-stroke)",
                borderRadius: "var(--token-radius-lg)",
                overflow: "hidden",
              }}
            >
              <List.Container striped>
                <List.Item.Basic>
                  <List.Cell.Title>Dato</List.Cell.Title>
                  <List.Cell.End>{fmtDate(paymentDate)}</List.Cell.End>
                  {/* «Show date info» i Configurations: infoboks venstrestilt under
                      raden. Simulerer at valgt dato var helg/helligdag; datoen
                      selv flyttes ikke. */}
                  {showDateInfo && (
                    <List.Cell.Footer>
                      <FormStatus
                        state="information"
                        text="Valgte dato er en helg/helligdag og er justert til neste virkedag."
                      />
                    </List.Cell.Footer>
                  )}
                </List.Item.Basic>
                <List.Item.Basic>
                  <List.Cell.Title>Betalt fra</List.Cell.Title>
                  <List.Cell.End>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.3 }}>
                      <span>{fromName || "—"}</span>
                      {fromName && (
                        <span style={{ color: "var(--token-color-text-neutral-alternative)", fontSize: "var(--font-size-small)", fontWeight: "var(--font-weight-regular)" }}>{fromNumber}</span>
                      )}
                    </div>
                  </List.Cell.End>
                </List.Item.Basic>
                <List.Item.Basic>
                  <List.Cell.Title>Betalt til</List.Cell.Title>
                  <List.Cell.End>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.3 }}>
                      <span>{toName || "—"}</span>
                      {toName && (
                        <span style={{ color: "var(--token-color-text-neutral-alternative)", fontSize: "var(--font-size-small)", fontWeight: "var(--font-weight-regular)" }}>{toNumber}</span>
                      )}
                    </div>
                  </List.Cell.End>
                </List.Item.Basic>
                <List.Item.Basic>
                  <List.Cell.Title>Beløp</List.Cell.Title>
                  <List.Cell.End>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.3 }}>
                      {/* Beløpet brukeren tastet står øverst; det omregnede står
                          i grått under som estimat. Med «NOK» på i steg 1 er det
                          NOK øverst og valutaen under, ellers omvendt. */}
                      <span>
                        {amountInNok ? `NOK ${fmtNok(nokAmount)}` : `${currencyCode || "—"} ${fmtNok(foreignAmount)}`}
                      </span>
                      <span style={{ color: "var(--token-color-text-neutral-alternative)", fontSize: "var(--font-size-small)", fontWeight: "var(--font-weight-regular)" }}>
                        ≈ {amountInNok ? `${currencyCode || "—"} ${fmtNok(foreignAmount)}` : `NOK ${fmtNok(nokAmount)}`} (estimert)
                      </span>
                    </div>
                  </List.Cell.End>
                </List.Item.Basic>
                {message && (
                  <List.Item.Basic>
                    <List.Cell.Title>Melding</List.Cell.Title>
                    <List.Cell.End>&ldquo;{message}&rdquo;</List.Cell.End>
                  </List.Item.Basic>
                )}
                {/* Prisen (f.eks. SEPA-betaling) står sist, etter meldingen. */}
                <List.Item.Basic>
                  <List.Cell.Title>Pris</List.Cell.Title>
                  <List.Cell.End>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.3 }}>
                      <span>{costDisplay}</span>
                      <span style={{ color: "var(--token-color-text-neutral-alternative)", fontSize: "var(--font-size-small)", fontWeight: "var(--font-weight-regular)" }}>{costLabel}</span>
                    </div>
                  </List.Cell.End>
                </List.Item.Basic>
                <List.Item.Basic>
                  <List.Cell.Title>TransaksjonsID</List.Cell.Title>
                  <List.Cell.End>{transactionId}</List.Cell.End>
                </List.Item.Basic>
              </List.Container>
            </div>
          </div>

          {/* Samme tilbakemeldingsmodul som på Betalingsoversikt. */}
          {showFeedback && <FeedbackModule question="Hva synes du om løsningen for å betale til utlandet?" />}
          </div>
        </div>
      </div>

      {/* Tools button */}
      <div style={{ position: "fixed", top: "21px", right: "20px", zIndex: 100, display: "flex", borderRadius: "50%", boxShadow: "var(--shadow-default)" }}>
        <Button
          variant="primary"
          icon={filter}
          aria-label="Tools menu"
          onClick={() => setToolsOpen((o) => !o)}
          style={{ borderRadius: "50%", width: "44px", height: "44px", padding: 0 }}
        />
      </div>

      {/* Tools popover */}
      {toolsOpen && (
        <div
          style={{
            position: "fixed",
            top: "77px",
            right: "20px",
            maxHeight: "calc(100vh - 97px)",
            overflowY: "auto",
            background: "var(--token-color-background-neutral)",
            border: "1px solid var(--token-color-stroke-neutral-subtle, #ebebeb)",
            filter: "drop-shadow(0px 8px 8px rgba(0,0,0,0.08))",
            borderRadius: "var(--token-radius-md, 8px)",
            minWidth: "440px",
            maxWidth: "560px",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            zIndex: 99,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <P size="basis" style={{ fontWeight: 500, margin: 0 }}>Configurations menu</P>
              <button
                onClick={() => setToolsOpen(false)}
                aria-label="Lukk"
                style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <Icon icon={close} size="small" />
              </button>
            </div>
            {/* contain: teksten bidrar ikke til panelets bredde, den brytes i stedet. */}
            <P size="basis" style={{ margin: 0, contain: "inline-size" }}>
              For experimenting and simulation purpose - not visible to end user.
            </P>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--token-color-background-neutral-subtle, #f8f8f8)", borderRadius: "var(--token-radius-md, 8px)", padding: "16px" }}>
            <P size="basis" style={{ margin: 0 }}>Full width</P>
            <Switch label="Full width" labelSrOnly checked={fullWidth} onChange={({ checked }) => setFullWidth(checked)} />
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--token-color-background-neutral-subtle, #f8f8f8)", borderRadius: "var(--token-radius-md, 8px)", padding: "16px" }}>
            <P size="basis" style={{ margin: 0 }}>Dark mode</P>
            <Switch label="Dark mode" labelSrOnly checked={darkMode} onChange={({ checked }) => setDarkMode(checked)} />
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--token-color-background-neutral-subtle, #f8f8f8)", borderRadius: "var(--token-radius-md, 8px)", padding: "16px" }}>
            <P size="basis" style={{ margin: 0 }}>Show feedback</P>
            <Switch label="Show feedback" labelSrOnly checked={showFeedback} onChange={({ checked }) => setShowFeedback(checked)} />
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--token-color-background-neutral-subtle, #f8f8f8)", borderRadius: "var(--token-radius-md, 8px)", padding: "16px" }}>
            <P size="basis" style={{ margin: 0 }}>Show date info</P>
            <Switch label="Show date info" labelSrOnly checked={showDateInfo} onChange={({ checked }) => setShowDateInfo(checked)} />
          </div>

        </div>
      )}
    </Theme>
  );
}

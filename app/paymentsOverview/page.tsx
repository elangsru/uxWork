"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Theme from "@dnb/eufemia/shared/Theme";
import { Anchor, Autocomplete, Avatar, Breadcrumb, Button, DatePicker, Dialog, Filter, List, ProgressIndicator, Skeleton, Switch, Tabs, TermDefinition, ToggleButton } from "@dnb/eufemia/components";
import { H1, P } from "@dnb/eufemia/elements";
import { Field } from "@dnb/eufemia/extensions/forms";
import { globe, pay_from, refresh, transfer } from "@dnb/eufemia/icons";

import "./paymentsOverview.css";
import EditDomesticPaymentForm from "./EditDomesticPaymentForm";
import EditPaymentForm from "./EditPaymentForm";
import EditTransferForm from "./EditTransferForm";
import DelayedSelection from "./DelayedSelection";
import FilterBox from "./FilterBox";
import FeedbackModule from "../shared/FeedbackModule";
import GroupCard from "./GroupCard";
import GroupingRow from "./GroupingRow";
import ToolsPanel from "./ToolsPanel";
import { useDelayedFilters } from "./useDelayedFilters";
import { useDelayedValue } from "./useDelayedValue";
import { DEFAULT_FIELD_STATUS, FIELD_LABELS, FIELD_STATUS_OPTIONS, type FieldStatus, type FieldStatusMap } from "./fieldStatus";
import {
  ALL_ACCOUNTS,
  DEMO_WARNINGS,
  LOCALE,
  SELF_OWNER,
  ON_BEHALF_RANDOM_COUNT,
  accountDetails,
  accountKeys,
  accountOptions,
  accountOptionsWithoutBalance,
  compareOwners,
  buildCompletedTransactions,
  buildTransactions,
  fmtAmount,
  isoLocalDate,
  makePoolInvoice,
  onBehalfPeople,
  type AccountKey,
  type Transaction,
} from "./data";

// «Er komponenten hydrert?» uten setState i en effect — det siste gir
// kaskaderender og er en lintfeil (react-hooks/set-state-in-effect).
// useSyncExternalStore returnerer getServerSnapshot (false) på serveren og
// gjennom hydreringen, og getSnapshot (true) etterpå; React håndterer
// overgangen selv. Kilden endrer seg aldri, så subscribe er en no-op.
// De tre må ligge på modulnivå: nye funksjoner per render ville fått React til
// å abonnere på nytt hver gang.
const subscribeNever = () => () => {};
const getHydrated = () => true;
const getHydratedOnServer = () => false;

// Egne nøkkel-namespace per tab og gruppering, ellers ville de delt
// åpne/lukket-tilstand for samme kontonavn.
const EFAKTURA_PREFIX = "ef:";
const EFAKTURA_EIER_PREFIX = "ef-eier:";
const UTFORT_PREFIX = "utf:";

const NO_OWNER = "Uten eier";

// 2 sekunders skeleton før fakturaene kommer inn, og like mange plassholdere som
// fakturaer på vei (maks SKELETON_COUNT per klikk). Docs: skeleton-animasjonen
// starter først etter 5 sekunder, så her vises den statiske plassholderen.
const SKELETON_COUNT = 3;
const LOAD_DELAY_MS = 2000;
// Så mange ubekreftede eFakturaer vises med en gang «Show on behalf of eInvoices tab» slås
// på, før man trykker «Hent flere».
const DEFAULT_EFAKTURA_COUNT = 5;

// Beløpsfilteret: to felt, Min og Maks, lagret som ett filter «/belop» med
// { min, max } så det blir én tag. Begge grensene er inklusive, og et tomt felt
// betyr ingen grense i den retningen.
const AMOUNT_FILTER_KEY = "/belop";
const AMOUNT_FILTER_LABEL = "Beløp";
type AmountRange = { min?: number; max?: number };
function isAmountRange(v: unknown): v is AmountRange {
  return typeof v === "object" && v !== null && ("min" in v || "max" in v);
}
function amountRangeLabel({ min, max }: AmountRange) {
  const nok = (n: number) => `kr ${n.toLocaleString(LOCALE)}`;
  if (min !== undefined && max !== undefined) return `${nok(min)}–${nok(max)}`;
  if (min !== undefined) return `Fra ${nok(min)}`;
  return `Til ${nok(max!)}`;
}

/**
 * Min/Maks-feltene i filterpanelet. Leser verdien fra Filter.Root, så «Fjern
 * alle» og krysset på taggen tømmer feltene også.
 */
function AmountRangeFilter({ pending = false }: { pending?: boolean }) {
  const { getFilter, setFilter } = Filter.useFilterContext();
  const current = getFilter(AMOUNT_FILTER_KEY)?.value;
  const range: AmountRange = isAmountRange(current) ? current : {};
  // Feltet det sist ble skrevet i: spinneren for «Response delay» står der.
  const [lastEdited, setLastEdited] = useState<"min" | "max">("max");
  const spinner = <ProgressIndicator size="small" title="Laster" />;
  const update = (next: AmountRange) => {
    const empty = next.min === undefined && next.max === undefined;
    setFilter(
      AMOUNT_FILTER_KEY,
      empty
        ? undefined
        : { value: next, label: amountRangeLabel(next), categoryLabel: AMOUNT_FILTER_LABEL },
    );
  };
  return (
    <Filter.Item label={AMOUNT_FILTER_LABEL} filterKey={AMOUNT_FILTER_KEY} defaultOpen>
      <div className="po-amountfilter">
        {/* Spinneren ligger inne i feltet det skrives i, helt til høyre (se
            CSS), så feltene beholder bredden. */}
        <div className="po-amountfilter__field">
          <Field.Currency
            label="Min"
            labelSrOnly
            placeholder="Minimum kr"
            size="medium"
            width="stretch"
            currency="NOK"
            minimum={0}
            value={range.min}
            onChange={(v) => {
              setLastEdited("min");
              update({ ...range, min: v ?? undefined });
            }}
          />
          {pending && lastEdited === "min" && spinner}
        </div>
        <div className="po-amountfilter__field">
          <Field.Currency
            label="Maks"
            labelSrOnly
            placeholder="Maksimum kr"
            size="medium"
            width="stretch"
            currency="NOK"
            minimum={0}
            value={range.max}
            onChange={(v) => {
              setLastEdited("max");
              update({ ...range, max: v ?? undefined });
            }}
          />
          {pending && lastEdited === "max" && spinner}
        </div>
      </div>
    </Filter.Item>
  );
}

// «Mottatt eFaktura fra» i filterpanelet, bare når «Show on behalf of eInvoices tab»
// er på. Lagres som ett filter med eierens navn som verdi, så det blir én tag.
const RECEIVED_FROM_FILTER_KEY = "/mottatt-fra";
const RECEIVED_FROM_FILTER_LABEL = "Mottatt eFaktura fra";

// «Mottaker» i filterpanelet på «Til forfall» og «Utførte». Hver valgt
// mottaker lagres som «/mottaker/<navn>», så de blir hver sin tag.
const RECIPIENT_FILTER_KEY = "/mottaker";
const RECIPIENT_FILTER_LABEL = "Mottaker";

/** Alle mottakerne i listen, alfabetisk, til «Mottaker»-nedtrekket. Kontonummeret
 *  vises under navnet når det finnes. */
function recipientOptionsFor(list: Transaction[]): OwnerOption[] {
  return [...new Map(list.map((t) => [t.recipient, t.toAccount]))]
    .sort(([a], [b]) => a.localeCompare(b, LOCALE))
    .map(([name, account]) => ({
      selectedKey: name,
      selectedValue: name,
      content: account ? [name, account] : name,
    }));
}

/** Navnene valgt i et flervalgsfilter, fra nøklene «<filterKey>/<navn>». */
function selectedNames(filters: Record<string, unknown>, filterKey: string): string[] {
  const prefix = `${filterKey}/`;
  return Object.keys(filters)
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length));
}

type OwnerOption = {
  selectedKey: string;
  selectedValue?: string;
  content: string | string[];
};

/**
 * Nedtrekk med navn i filterpanelet, brukt til «Mottatt eFaktura fra» (samme
 * liste som Fakturaeier på eFaktura-tabben).
 * Kontrollert via Filter.Root, så krysset på taggen og «Fjern alle» tømmer
 * feltet også. onSelect får navnet før filteret settes, så en person som ennå
 * ikke er lastet kan hentes inn først.
 */
function NameSelectFilter({
  filterKey,
  label,
  options,
  onSelect,
}: {
  filterKey: string;
  label: string;
  options: OwnerOption[];
  onSelect?: (name: string) => void;
}) {
  return (
    <Filter.Item label={label} filterKey={filterKey} defaultOpen>
      <div className="po-receivedfrom">
        <NameSelectField filterKey={filterKey} label={label} options={options} onSelect={onSelect} labelSrOnly />
      </div>
    </Filter.Item>
  );
}

/** Selve nedtrekket i NameSelectFilter. Koblet til Filter.Root, så det gir
 *  tag og tømmes av «Fjern alle». */
function NameSelectField({
  filterKey,
  label,
  options,
  onSelect,
  labelSrOnly = false,
}: {
  filterKey: string;
  label: string;
  options: OwnerOption[];
  onSelect?: (name: string) => void;
  labelSrOnly?: boolean;
}) {
  const { getFilter, setFilter } = Filter.useFilterContext();
  const current = getFilter(filterKey)?.value;
  const selected = typeof current === "string" ? current : undefined;
  return (
    <>
      {/* value tar ikke null, og undefined gjør feltet ukontrollert — så
          feltet remountes når filteret endres utenfra (taggen, «Fjern alle»). */}
        <Autocomplete
          key={selected ?? ""}
          label={label}
          labelSrOnly={labelSrOnly}
          size="medium"
          data={options}
          value={selected}
          placeholder="Alle"
          stretch
          showSubmitButton
          submitButtonTitle=""
          showClearButton
          onChange={({ data }) => {
            const owner =
              data && typeof data === "object" && "selectedKey" in data
                ? String(data.selectedKey)
                : null;
            if (owner === null) {
              setFilter(filterKey, undefined);
              return;
            }
            onSelect?.(owner);
            setFilter(filterKey, {
              value: owner,
              label: owner,
              categoryLabel: label,
            });
          }}
          onClear={() => setFilter(filterKey, undefined)}
        />
    </>
  );
}

/** MultiNameSelectField som eget punkt i filterpanelet, med samme bredde som
 *  «Mottatt eFaktura fra». Brukes til «Mottaker» på «Utførte». */
function MultiNameSelectFilter({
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
function MultiNameSelectField({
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

/** Fjerner «Mottatt eFaktura fra» fra Filter.Root når svitsjen slås av, ellers
 *  ville taggen og filtreringen blitt stående uten noe felt å endre dem i. */
function ReceivedFromSync({ active }: { active: boolean }) {
  const { removeFilter } = Filter.useFilterContext();
  useEffect(() => {
    if (!active) removeFilter(RECEIVED_FROM_FILTER_KEY);
  }, [active, removeFilter]);
  return null;
}

// Status på en betaling: stoppet = har et demovarsel som vises; ubekreftet =
// eFaktura som ikke er godkjent ennå; alt annet er aktivt. Brukes av
// redigeringsdialogene (initiallyStopped).
type PaymentStatus = "aktiv" | "stoppet" | "ubekreftet";
// Typefilteret står enten som ToggleButtons over listen eller, når «Show type
// filter» er av, som Filter.Selection øverst i filterpanelet. paymentTypes er
// kilden i begge tilfeller; TypeFilterSync speiler den inn i panelet.
const TYPE_FILTER_KEY = "/type";
const TYPE_FILTER_LABEL = "Type";
const PAYMENT_TYPE_OPTIONS = [
  { value: "overforing", label: "Overføring" },
  { value: "betaling", label: "Betaling" },
  { value: "utland", label: "Betaling utland" },
  { value: "avtalegiro", label: "AvtaleGiro" },
  { value: "efaktura", label: "eFaktura" },
];

/** Typen en betaling filtreres på. Utenlandsbetalinger har type «betaling» i
 *  dataene (samme betalingsmodal-logikk), men kjennes igjen på flagget og har
 *  sitt eget filter, så «Betaling» betyr innenlands. */
function filterTypeOf(t: Transaction): string {
  return t.flagIso ? "utland" : t.type;
}

/**
 * Filter.Root eier sin egen filter-state, så ved bytte av plassering kopieres
 * valgte typer inn i panelet (og fjernes igjen ved bytte tilbake). Kjører bare
 * når plasseringen endres; typene leses via ref så vanlige klikk ikke trigger.
 */
function TypeFilterSync({ inPanel, types }: { inPanel: boolean; types: string[] }) {
  const { setFilter, removeFilter, filters } = Filter.useFilterContext();
  const latest = useRef({ types, filters, setFilter, removeFilter });
  useEffect(() => {
    latest.current = { types, filters, setFilter, removeFilter };
  });
  useEffect(() => {
    const { types, filters, setFilter, removeFilter } = latest.current;
    const prefix = `${TYPE_FILTER_KEY}/`;
    if (inPanel) {
      for (const value of types) {
        const option = PAYMENT_TYPE_OPTIONS.find((o) => o.value === value);
        setFilter(prefix + value, {
          value,
          label: option?.label ?? value,
          categoryLabel: TYPE_FILTER_LABEL,
        });
      }
    } else {
      for (const key of Object.keys(filters)) {
        if (key.startsWith(prefix)) removeFilter(key);
      }
    }
  }, [inPanel]);
  return null;
}

type DateRange = { start: string; end: string };
type DateShortcut = {
  title: string;
  startDate: () => Date;
  endDate: () => Date;
  closeOnSelect?: boolean;
};

/** Snarveien som gir akkurat dette datointervallet, eller null (manuelt valg
 *  i kalenderen). Første treff vinner hvis to snarveier gir samme intervall. */
/** Siste 30 dager t.o.m. i dag, som «YYYY-MM-DD». Standardperioden på
 *  «Utførte», og samme datoer som snarveien «Siste 30 dg». */
function last30Days(): DateRange {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - 30);
  return { start: isoLocalDate(start), end: isoLocalDate(end) };
}

function shortcutIndex(shortcuts: DateShortcut[], { start, end }: DateRange): number | null {
  const i = shortcuts.findIndex(
    (sc) => isoLocalDate(sc.startDate()) === start && isoLocalDate(sc.endDate()) === end,
  );
  return i === -1 ? null : i;
}

/** Snarveiene med spinner bak navnet på den som venter. DatePicker typer
 *  title som string, men sender den rett til Button sin text, som tar
 *  ReactNode — derav casten. */
function withPendingShortcut(shortcuts: DateShortcut[], pending: number | null) {
  return shortcuts.map((sc, i) =>
    i === pending
      ? {
          ...sc,
          title: (
            <span className="po-pending-label">
              {sc.title}
              <ProgressIndicator size="small" title="Laster" />
            </span>
          ) as unknown as string,
        }
      : sc,
  );
}

/** Ankeret innledningsteksten lenker til. */
const FEEDBACK_ID = "tilbakemelding";

export default function PaymentsOverview() {
  const today = new Date();
  const inOneYear = new Date(today);
  inOneYear.setFullYear(today.getFullYear() + 1);
  const oneYearAgo = new Date(today);
  oneYearAgo.setFullYear(today.getFullYear() - 1);
  const monthName = today.toLocaleDateString(LOCALE, { month: "long" });
  const currentMonthLabel = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  const prevMonthName = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    .toLocaleDateString(LOCALE, { month: "long" });
  const prevMonthLabel = prevMonthName.charAt(0).toUpperCase() + prevMonthName.slice(1);

  const [paymentTypes, setPaymentTypes] = useState<string[]>([]);
  // Typene listen faktisk filtreres på. Følger paymentTypes, men med
  // «Response delay» fra Tools-menyen når valget gjøres med ToggleButtons:
  // knappen viser valget med en gang, listen oppdateres etter forsinkelsen.
  // pendingType er knappen som venter, og får en spinner bak navnet.
  const [appliedTypes, setAppliedTypes] = useState<string[]>([]);
  const [pendingType, setPendingType] = useState<string | null>(null);
  const typeDelayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (typeDelayTimer.current !== null) clearTimeout(typeDelayTimer.current);
    },
    [],
  );
  const [showSaldo, setShowSaldo] = useState(false);
  const [showTypeFilter, setShowTypeFilter] = useState(false);
  const [showSaldoSwitch, setShowSaldoSwitch] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  // Form state (Tools-menyen): status per felt i redigeringsskjemaene.
  // activeFieldStatus er undefined når bryteren er av, og skjemaene følger da
  // sine egne regler. Valgene beholdes når bryteren slås av og på igjen.
  const [fieldStatusEnabled, setFieldStatusEnabled] = useState(false);
  const [fieldStatus, setFieldStatus] = useState<FieldStatusMap>(DEFAULT_FIELD_STATUS);
  const activeFieldStatus = fieldStatusEnabled ? fieldStatus : undefined;
  // Response delay (Tools-menyen): kunstig forsinkelse i hele sekunder, for å
  // se hvordan interaksjoner oppfører seg med ventetid (f.eks. ventespinner).
  // "0" = None: ingen lastetilstand. Foreløpig koblet til «Godkjenn» på
  // eFaktura (TransactionRow).
  const [delaySeconds, setDelaySeconds] = useState("0");
  const responseDelayMs = Number(delaySeconds) * 1000;
  // Samme forsinkelse for filterpanelene (type og beløp), én per
  // fane siden de har hver sin Filter.Root.
  const forfallDelay = useDelayedFilters(responseDelayMs, [
    TYPE_FILTER_KEY,
    AMOUNT_FILTER_KEY,
  ]);
  const completedDelay = useDelayedFilters(responseDelayMs, [TYPE_FILTER_KEY, AMOUNT_FILTER_KEY]);

  // Typevalg fra ToggleButtons. Et nytt klikk mens et annet venter starter
  // ventetiden på nytt med hele det nye valget, så listen hopper ikke innom
  // et mellomsteg.
  const changePaymentTypes = (next: string[]) => {
    const clicked =
      next.find((v) => !paymentTypes.includes(v)) ?? paymentTypes.find((v) => !next.includes(v)) ?? null;
    setPaymentTypes(next);
    if (typeDelayTimer.current !== null) clearTimeout(typeDelayTimer.current);
    typeDelayTimer.current = null;
    if (responseDelayMs <= 0) {
      setPendingType(null);
      setAppliedTypes(next);
      return;
    }
    setPendingType(clicked);
    typeDelayTimer.current = setTimeout(() => {
      typeDelayTimer.current = null;
      setPendingType(null);
      setAppliedTypes(next);
    }, responseDelayMs);
  };
  const [showWarnings, setShowWarnings] = useState(false);
  const [showFeedback, setShowFeedback] = useState(true);
  const [showUnconfirmed, setShowUnconfirmed] = useState(false);
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());
  // Tomt intervall som standard: siden lander på alle betalinger, og feltene
  // viser bare placeholder.
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  // Datoene listen filtreres på. startDate/endDate er det feltet viser og
  // følger valget med en gang; disse venter på «Response delay» når valget
  // kommer fra en snarveisknapp i kalenderen (se forfallDates).
  const [appliedStartDate, setAppliedStartDate] = useState("");
  const [appliedEndDate, setAppliedEndDate] = useState("");
  const [groupBy, setGroupBy] = useState("konto");
  const [efakturaGroupBy, setEfakturaGroupBy] = useState("fakturaeier");
  const [efakturaOwnerFilter, setEfakturaOwnerFilter] = useState<string | null>(null);
  const [efakturaAccountFilter, setEfakturaAccountFilter] = useState<AccountKey | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [selectedAccountKey, setSelectedAccountKey] = useState<AccountKey | null>(null);
  const [amountRange, setAmountRange] = useState<AmountRange>({});
  const [receivedFrom, setReceivedFrom] = useState<string | null>(null);
  // «Mottaker» i filterpanelet på «Til forfall»: flervalg, én tag per navn.
  const [recipients, setRecipients] = useState<string[]>([]);
  const [showOnBehalfOf, setShowOnBehalfOf] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [completedGroupBy, setCompletedGroupBy] = useState("konto");
  // «Utførte» har egen filtertilstand: valgene i «Til forfall» skal ikke følge
  // med over, og datoene peker motsatt vei (bakover i tid).
  const [completedAccountKey, setCompletedAccountKey] = useState<AccountKey | null>(null);
  // Kontovelgeren: spinner i feltet (i stedet for saldoen) til tiden er ute.
  const forfallAccount = useDelayedValue<AccountKey | null>(responseDelayMs, setSelectedAccountKey);
  const completedAccount = useDelayedValue<AccountKey | null>(responseDelayMs, setCompletedAccountKey);
  // «Utførte» åpner på siste 30 dager, samme periode som snarveien «Siste 30
  // dg». Eldre betalinger kommer først når man velger en lengre periode.
  const [completedStartDate, setCompletedStartDate] = useState(() => last30Days().start);
  const [completedEndDate, setCompletedEndDate] = useState(() => last30Days().end);
  const [appliedCompletedStartDate, setAppliedCompletedStartDate] = useState(() => last30Days().start);
  const [appliedCompletedEndDate, setAppliedCompletedEndDate] = useState(() => last30Days().end);
  // Snarveisknappene i datovelgerne. Definert her så onChange kan kjenne igjen
  // hvilken knapp som ble trykket (se shortcutIndex).
  const forfallShortcuts: DateShortcut[] = [
    {
      title: "Neste 30 dg",
      startDate: () => new Date(),
      endDate: () => {
        const d = new Date();
        d.setDate(d.getDate() + 30);
        return d;
      },
      closeOnSelect: false,
    },
    {
      title: currentMonthLabel,
      startDate: () => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
      },
      endDate: () => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth() + 1, 0);
      },
      closeOnSelect: false,
    },
    {
      title: "Neste 7 dg",
      startDate: () => new Date(),
      endDate: () => {
        const d = new Date();
        d.setDate(d.getDate() + 7);
        return d;
      },
      closeOnSelect: false,
    },
    {
      title: "Denne uken",
      startDate: () => {
        const d = new Date();
        const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
        d.setDate(d.getDate() + diff);
        return d;
      },
      endDate: () => {
        const d = new Date();
        const diff = d.getDay() === 0 ? 0 : 7 - d.getDay();
        d.setDate(d.getDate() + diff);
        return d;
      },
      closeOnSelect: false,
    },
  ];
  const completedShortcuts: DateShortcut[] = [
    {
      title: "Siste 90 dg",
      startDate: () => {
        const d = new Date();
        d.setDate(d.getDate() - 90);
        return d;
      },
      endDate: () => new Date(),
      closeOnSelect: false,
    },
    {
      title: "Siste 30 dg",
      startDate: () => {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        return d;
      },
      endDate: () => new Date(),
      closeOnSelect: false,
    },
    {
      title: prevMonthLabel,
      startDate: () => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth() - 1, 1);
      },
      endDate: () => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 0);
      },
      closeOnSelect: false,
    },
    {
      title: currentMonthLabel,
      startDate: () => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
      },
      endDate: () => new Date(),
      closeOnSelect: false,
    },
  ];

  // Datovelgeren: snarveisknappene i kalenderen venter på «Response delay» og
  // viser spinner bak navnet; pendingShortcut er indeksen til knappen som venter.
  // Manuelle valg i kalenderen og «Nullstill» brukes med en gang.
  const [forfallPendingShortcut, setForfallPendingShortcut] = useState<number | null>(null);
  const [completedPendingShortcut, setCompletedPendingShortcut] = useState<number | null>(null);
  const forfallDates = useDelayedValue<DateRange>(responseDelayMs, ({ start, end }) => {
    setAppliedStartDate(start);
    setAppliedEndDate(end);
    setForfallPendingShortcut(null);
  });
  const completedDates = useDelayedValue<DateRange>(responseDelayMs, ({ start, end }) => {
    setAppliedCompletedStartDate(start);
    setAppliedCompletedEndDate(end);
    setCompletedPendingShortcut(null);
  });
  const [completedTypes, setCompletedTypes] = useState<string[]>([]);
  const [completedAmountRange, setCompletedAmountRange] = useState<AmountRange>({});
  const [completedRecipients, setCompletedRecipients] = useState<string[]>([]);

  const mounted = useSyncExternalStore(subscribeNever, getHydrated, getHydratedOnServer);

  // «Oppdatert kl» under tittelen: når siden ble lastet. Siden rendres først
  // etter mount (se mounted), så server og klient regner aldri ut hver sin.
  const [updatedAt] = useState(() =>
    new Date().toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" }),
  );
  // Personene bak «Show on behalf of eInvoices tab» trekkes én gang og står stabilt resten av
  // komponentens liv, så de er de samme hver gang svitsjen slås på. Verdien lages
  // i state-initialisereren, ikke i en effect. Serveren trekker også et sett, men
  // det rendres aldri — første render viser «Laster …» — så Math.random() her kan
  // ikke gi hydration mismatch.
  const [pool] = useState(() => onBehalfPeople(ON_BEHALF_RANDOM_COUNT));
  const activePool = showOnBehalfOf ? pool : [];

  // Innlastede eiere legges til i stedet for å mutere basislisten, så startdataen
  // blir stående som én kilde og tilleggene er lette å nullstille.
  const [extraTransactions, setExtraTransactions] = useState<Transaction[]>([]);
  // Bygges per montering, ikke på modulnivå (se buildTransactions i data.ts).
  const [transactions] = useState(buildTransactions);
  const [completedTransactions] = useState(buildCompletedTransactions);
  // Antall fakturaer på vei, 0 når ingenting hentes. Styrer både knappen og
  // hvor mange plassholdere som vises.
  const [loadingCount, setLoadingCount] = useState(0);
  const loadingMore = loadingCount > 0;

  // Samme grunn som i TransactionRow: forlater man siden midt i hentingen, skal
  // ikke timeren kalle setState etterpå.
  const loadMoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelLoadMore = () => {
    if (loadMoreTimer.current !== null) clearTimeout(loadMoreTimer.current);
    loadMoreTimer.current = null;
  };
  useEffect(() => cancelLoadMore, []);

  // Sortert kronologisk, ikke i innsettingsrekkefølge: «Hent flere» legger
  // fakturaene bakerst, men de forfaller midt inne i basislisten. Både
  // radrekkefølgen og runningBalanceMap leser denne rekkefølgen, så uten
  // sorteringen fikk en godkjent slik faktura laveste saldo mens radene over den
  // viste en saldo som ikke hadde trukket den fra.
  const allTransactions = [...transactions, ...extraTransactions].sort((a, b) =>
    a.dateValue.localeCompare(b.dateValue),
  );

  /** En transaksjon som faktisk trekkes fra saldo: bekreftet, eller aldri
   *  ubekreftet til å begynne med. */
  const isSettled = (t: Transaction) => !t.unconfirmed || confirmedIds.has(t.id);

  // Stoppede betalinger som er reaktivert i raden: varselet forsvinner og
  // status blir aktiv. Bare i minnet, som confirmedIds.
  const [resumedIds, setResumedIds] = useState<Set<string>>(new Set());
  const resume = (id: string) => setResumedIds((prev) => new Set([...prev, id]));
  const isStopped = (t: Transaction) => showWarnings && !!DEMO_WARNINGS[t.id] && !resumedIds.has(t.id);

  const statusOf = (t: Transaction): PaymentStatus =>
    !isSettled(t) ? "ubekreftet" : isStopped(t) ? "stoppet" : "aktiv";

  const confirm = (id: string) => setConfirmedIds((prev) => new Set([...prev, id]));
  // eFakturaer i eFaktura-fanen som er godkjent, men som fortsatt viser
  // kvitteringen i raden. De holdes i listen til kvitteringen har fadet og
  // raden har krympet bort — ellers forsvant raden i samme øyeblikk.
  const [receiptIds, setReceiptIds] = useState<Set<string>>(new Set());
  const receiptDone = (tx: Transaction) =>
    setReceiptIds((prev) => {
      const next = new Set(prev);
      next.delete(tx.id);
      return next;
    });
  const efakturaConfirm = (id: string) => {
    setReceiptIds((prev) => new Set([...prev, id]));
    confirm(id);
  };

  // Foreløpig kan bare José Martinez (utland), Tibber (eFaktura), Happybytes
  // (AvtaleGiro), Kim Olsen
  // (innenlands betaling) og overføringene Sparing bryllup, ASK, DNB Global
  // index og Boliglånet åpnes i modalen.
  const [editPayment, setEditPayment] = useState<Transaction | null>(null);
  // Tittelen settes ved åpning og står igjen når editPayment nullstilles, så
  // den ikke skifter til «Betaling til» mens en overføring lukkes.
  const [editTitle, setEditTitle] = useState("Betaling til");
  // Teller per betaling for «Lagre» i modalen. Raden viser «Endringen er
  // lagret» når tallet øker (se TransactionRow).
  const [saveTokens, setSaveTokens] = useState<Record<string, number>>({});
  const savePayment = () => {
    if (editPayment === null) return;
    const id = editPayment.id;
    setSaveTokens((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    setEditPayment(null);
  };
  const openPayment = (tx: Transaction) => {
    if (!["jose-martinez", "tibber", "happybytes", "kim-olsen", "intro-aksel", "ask", "dnb-global-index", "boliglaanet"].includes(tx.id)) return;
    setEditTitle(tx.type === "overforing" ? "Overføring til" : "Betaling til");
    setEditPayment(tx);
  };

  // Innehaveren selv står uten nummer — «Espen Langsrud (deg)» har ingen rad
  // her, og labelen faller tilbake til rent navn når eieren mangler oppslag.
  const ownerSsnMap: Record<string, string> = Object.fromEntries(
    activePool.map((p) => [p.name, p.ssn]),
  );
  const ownerLabel = (owner: string) => {
    const ssn = ownerSsnMap[owner];
    return ssn ? `${owner} (${ssn})` : owner;
  };

  const usedOwners = new Set(
    allTransactions.map((t) => t.invoiceOwner).filter((o): o is string => Boolean(o)),
  );
  // Hentes i samme rekkefølge som de står i nedtrekket.
  const remainingOwnerNames = activePool
    .map((p) => p.name)
    .filter((n) => !usedOwners.has(n))
    .sort(compareOwners);

  function loadOwners(names: string[]) {
    const nye = names
      .filter((owner) => !usedOwners.has(owner))
      .map((owner) => {
        const nr = pool.findIndex((p) => p.name === owner);
        return makePoolInvoice(pool[nr], nr);
      });
    if (nye.length === 0) return;
    // Dedupliseres på id inne i oppdateringen, ikke bare mot usedOwners over.
    // «Hent flere» venter 2 sekunder før den kaller hit, og i mellomtiden kan
    // samme person ha blitt hentet inn via nedtrekket — da ville den ytre
    // sjekken vært utdatert og gitt to rader med samme id.
    setExtraTransactions((prev) => {
      const finnes = new Set(prev.map((t) => t.id));
      const ufiltrert = nye.filter((t) => !finnes.has(t.id));
      return ufiltrert.length === 0 ? prev : [...prev, ...ufiltrert];
    });
  }

  function loadMoreOwners() {
    if (loadingMore) return;
    const picked = remainingOwnerNames.slice(0, SKELETON_COUNT);
    if (picked.length === 0) return;
    setLoadingCount(picked.length);
    loadMoreTimer.current = setTimeout(() => {
      loadMoreTimer.current = null;
      loadOwners(picked);
      setLoadingCount(0);
    }, LOAD_DELAY_MS);
  }

  // Velges en person som ennå ikke er lastet, hentes hen inn først — deretter
  // filtreres visningen til den personen, slik at gruppen faktisk vises.
  function selectEfakturaOwner(owner: string | null) {
    if (owner !== null && !usedOwners.has(owner)) loadOwners([owner]);
    setEfakturaOwnerFilter(owner);
  }

  // På: personene fylles på med en gang, i nedtrekkets rekkefølge, til det
  // står DEFAULT_EFAKTURA_COUNT fakturaer — resten venter på «Hent flere». Av:
  // personene og fakturaene deres fjernes, og en henting som er på vei avbrytes.
  // Eierfilteret nullstilles begge veier — nedtrekket er ukontrollert og
  // remountes på svitsjen (se key), så filter og felt holdes like.
  /** «Revert» i Configurations: alle valg i menyen tilbake til
   *  startverdiene over. På vegne av slås av via toggleShowOnBehalfOf, så
   *  pågående lasting avbrytes og eier-filteret tømmes. */
  function resetConfig() {
    setShowUnconfirmed(false);
    if (showOnBehalfOf) toggleShowOnBehalfOf(false);
    setShowCompleted(false);
    setShowWarnings(false);
    setShowFeedback(true);
    setShowTypeFilter(false);
    setShowSaldoSwitch(false);
    setShowSaldo(false);
    setDarkMode(false);
    setFieldStatusEnabled(false);
    setFieldStatus(DEFAULT_FIELD_STATUS);
    setDelaySeconds("0");
  }

  function toggleShowOnBehalfOf(on: boolean) {
    setShowOnBehalfOf(on);
    setEfakturaOwnerFilter(null);
    if (on) {
      const fill = Math.max(0, DEFAULT_EFAKTURA_COUNT - unconfirmedEfakturaCount);
      loadOwners(
        pool
          .map((p) => p.name)
          .sort(compareOwners)
          .slice(0, fill),
      );
    } else {
      cancelLoadMore();
      setLoadingCount(0);
      setExtraTransactions([]);
    }
  }

  // ReceivedFromSync fjerner filteret i Filter.Root når svitsjen slås av, men
  // det skjer i en effect — guarden hindrer én render med utdatert filtrering.
  const activeReceivedFrom = showOnBehalfOf ? receivedFrom : null;

  const visibleTransactions = allTransactions.filter(
    (t) =>
      (selectedAccountKey === null || t.accountKey === selectedAccountKey) &&
      (appliedTypes.length === 0 || appliedTypes.includes(filterTypeOf(t))) &&
      // Tom dato = ingen grense i den retningen (etter «Nullstill»).
      (appliedStartDate === "" || t.dateValue >= appliedStartDate) &&
      (appliedEndDate === "" || t.dateValue <= appliedEndDate) &&
      (amountRange.min === undefined || t.amountNok >= amountRange.min) &&
      (amountRange.max === undefined || t.amountNok <= amountRange.max) &&
      (recipients.length === 0 || recipients.includes(t.recipient)) &&
      // eFaktura uten eier er dine egne.
      (activeReceivedFrom === null ||
        (t.type === "efaktura" && (t.invoiceOwner ?? SELF_OWNER) === activeReceivedFrom)) &&
      // «Mottatt eFaktura fra» henter de ubekreftede fakturaene inn i listen,
      // også når «Show unconfirmed eInvoices» er av — fakturaer på vegne av
      // andre er alltid ubekreftede.
      (showUnconfirmed ||
        activeReceivedFrom !== null ||
        isSettled(t)),
  );

  // Ubekreftede eFakturaer har sin egen tab og er derfor uavhengige av «Til
  // forfall»-filterboksen og «Show unconfirmed eInvoices»-switchen.
  const unconfirmedEfakturas = allTransactions.filter(
    (t) => t.unconfirmed && !confirmedIds.has(t.id) && t.type === "efaktura",
  );
  // Telleren i tab-tittelen viser alt som venter, uavhengig av eierfilteret —
  // filteret er en visning, ikke en endring i hvor mange som trenger handling.
  const unconfirmedEfakturaCount = unconfirmedEfakturas.length;
  const efakturaLabel =
    unconfirmedEfakturaCount > 0 && showUnconfirmed
      ? `eFaktura (${unconfirmedEfakturaCount} ny)`
      : "eFaktura";

  // Alternativene utledes av den UFILTRERTE listen, ellers ville nedtrekket
  // krympe til det ene valget så snart man filtrerte. I tillegg listes personer
  // som ennå ikke er lastet inn — de ser like ut som de øvrige, og et valg der
  // henter inn fakturaen først og filtrerer deretter til personen.
  // content som array gir navn på én linje og fødselsnummer på neste, samme
  // oppbygning som Belastningskonto bruker for kontonummeret. Eiere uten nummer
  // («Espen Langsrud (deg)») får bare navnet, altså én linje.
  const ownerOption = (owner: string) => {
    const ssn = ownerSsnMap[owner];
    return { selectedKey: owner, content: ssn ? [owner, ssn] : owner };
  };

  const efakturaOwnerOptions = [
    ...new Set([
      ...unconfirmedEfakturas.map((t) => t.invoiceOwner ?? NO_OWNER),
      ...remainingOwnerNames,
    ]),
  ]
    .sort(compareOwners)
    .map(ownerOption);

  // «Mottaker» på «Til forfall»: alle du har betalinger til som listen kan
  // vise — ubekreftede eFakturaer bare når de vises i listen.
  const forfallRecipientOptions = recipientOptionsFor(
    allTransactions.filter((t) => showUnconfirmed || isSettled(t)),
  );

  // Deg og alle personene bak svitsjen, også de som ennå ikke er lastet — et
  // valg der henter fakturaen inn først, som i Fakturaeier.
  const receivedFromOptions = [SELF_OWNER, ...activePool.map((p) => p.name)]
    .sort(compareOwners)
    .map(ownerOption);

  const efakturaAccountOptions = accountKeys
    .filter((k) => unconfirmedEfakturas.some((t) => t.accountKey === k))
    .map((k) => ({
      selectedKey: k,
      content: [accountDetails[k].name, accountDetails[k].number],
    }));

  const visibleEfakturas = allTransactions.filter(
    (t) =>
      t.unconfirmed &&
      t.type === "efaktura" &&
      (!confirmedIds.has(t.id) || receiptIds.has(t.id)) &&
      (efakturaOwnerFilter === null || (t.invoiceOwner ?? NO_OWNER) === efakturaOwnerFilter) &&
      (efakturaAccountFilter === null || t.accountKey === efakturaAccountFilter),
  );

  const isGroupOpen = (key: string) => (key in openGroups ? openGroups[key] : true);
  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !isGroupOpen(key) }));

  // Slår sammen med forrige tilstand i stedet for å erstatte hele mappet, slik
  // at «Åpne alle» i én tab ikke nullstiller den andre tabben.
  function toggleAllFor(keys: string[]) {
    const newState = !keys.every((k) => isGroupOpen(k));
    setOpenGroups((prev) => {
      const updates: Record<string, boolean> = { ...prev };
      keys.forEach((k) => {
        updates[k] = newState;
      });
      return updates;
    });
  }

  const forfallKontoKeys = accountKeys.filter((k) =>
    visibleTransactions.some((t) => t.accountKey === k),
  );
  const dateKeys = [...new Set(visibleTransactions.map((t) => t.dateValue))].sort();
  const currentGroupKeys = groupBy === "konto" ? forfallKontoKeys : dateKeys;

  // Gruppene følger den filtrerte listen, ellers ville «Åpne alle» operert på
  // nøkler for grupper som ikke er på skjermen.
  // Samme rekkefølge som i Fakturaeier-nedtrekket.
  const efakturaOwners = [
    ...new Set(visibleEfakturas.map((t) => t.invoiceOwner ?? NO_OWNER)),
  ].sort(compareOwners);
  const efakturaGroupKeys =
    efakturaGroupBy === "konto"
      ? accountKeys
          .filter((k) => visibleEfakturas.some((t) => t.accountKey === k))
          .map((k) => `${EFAKTURA_PREFIX}${k}`)
      : efakturaOwners.map((o) => `${EFAKTURA_EIER_PREFIX}${o}`);

  const runningBalanceMap = (() => {
    const map: Record<string, number> = {};
    accountKeys.forEach((accountKey) => {
      let running = accountDetails[accountKey].balance;
      visibleTransactions
        .filter((t) => t.accountKey === accountKey && isSettled(t))
        .forEach((tx) => {
          running -= tx.amountNok;
          map[tx.id] = running;
        });
    });
    return map;
  })();

  const sumLabel = (txs: Transaction[]) => {
    const settled = txs.filter(isSettled).length;
    const unconfirmed = txs.length - settled;
    return `Sum ${settled} transaksjon${settled !== 1 ? "er" : ""}${
      unconfirmed > 0 ? ` (${unconfirmed} ubekreftet)` : ""
    }`;
  };

  const accountOverline = (tx: Transaction) =>
    `${accountDetails[tx.accountKey].name} ${accountDetails[tx.accountKey].number}`;

  const rowBalance = showSaldo ? (tx: Transaction) => runningBalanceMap[tx.id] : undefined;
  const rowWarning = showWarnings
    ? (tx: Transaction) => (isStopped(tx) ? DEMO_WARNINGS[tx.id] : undefined)
    : undefined;

  // «Til forfall», gruppert på konto. Eneste gruppering med sum-rad: den viser
  // hva som er igjen på kontoen etter at betalingene er trukket fra.
  const forfallKontoGroups = forfallKontoKeys.map((accountKey) => {
    const acct = accountDetails[accountKey];
    const txs = visibleTransactions.filter((t) => t.accountKey === accountKey);
    const total = txs.filter(isSettled).reduce((s, t) => s + t.amountNok, 0);
    const remaining = acct.balance - total;
    const lastDate = txs.reduce((max, t) => (t.dateValue > max.dateValue ? t : max), txs[0]).date;

    return (
      <GroupCard
        key={accountKey}
        open={isGroupOpen(accountKey)}
        onToggle={() => toggleGroup(accountKey)}
        header={`${acct.name} ${acct.number}`}
        // Saldoen står alltid i overskriften; svitsjen styrer bare «Penger til overs».
        headerEnd={fmtAmount(acct.balance)}
        rows={txs}
        overlineFor={(tx) => tx.date}
        balanceFor={rowBalance}
        warningFor={rowWarning}
        onResume={resume}
        saveTokens={saveTokens}
        // Sum-raden vises alltid. «Penger til overs» og saldoen etter
        // trekk hører til svitsjen.
        sum={
          showSaldo
            ? {
                label: sumLabel(txs),
                subline: {
                  // Året strippes: gruppen dekker uker, ikke år.
                  text: `Penger til overs ${lastDate.replace(/\s+\d{4}$/, "")}`,
                  negative: remaining < 0,
                },
                amounts: [
                  { text: fmtAmount(total) },
                  { text: fmtAmount(remaining), negative: remaining < 0 },
                ],
              }
            : { label: sumLabel(txs), amounts: [{ text: fmtAmount(total) }] }
        }
        confirmedIds={confirmedIds}
        onConfirm={confirm}
        approveDelayMs={responseDelayMs}
        // Ingen onConfirmReceipt: «Til forfall» tester kvittering som
        // FormStatus i raden i stedet for dialog. eFaktura-fanen har fortsatt
        // dialogen, der faller raden ut av listen ved godkjenning.
        onRowClick={openPayment}
      />
    );
  });

  // «Til forfall», gruppert på dato. Ingen saldo i headeren — en dato har ingen
  // saldo — og ingen sum-rad.
  const forfallDatoGroups = dateKeys.map((dateValue) => {
    const txs = visibleTransactions.filter((t) => t.dateValue === dateValue);

    return (
      <GroupCard
        key={dateValue}
        open={isGroupOpen(dateValue)}
        onToggle={() => toggleGroup(dateValue)}
        header={txs[0].date}
        rows={txs}
        overlineFor={accountOverline}
        balanceFor={rowBalance}
        warningFor={rowWarning}
        onResume={resume}
        saveTokens={saveTokens}
        confirmedIds={confirmedIds}
        onConfirm={confirm}
        approveDelayMs={responseDelayMs}
        onRowClick={openPayment}
      />
    );
  });

  // eFaktura, gruppert på kontoforslag. Saldo vises, men ingen sum-rad:
  // ubekreftede beløp er ikke trukket fra ennå.
  const efakturaKontoGroups = accountKeys
    .filter((k) => visibleEfakturas.some((t) => t.accountKey === k))
    .map((accountKey) => {
      const acct = accountDetails[accountKey];
      const groupKey = `${EFAKTURA_PREFIX}${accountKey}`;

      return (
        <GroupCard
          key={groupKey}
          open={isGroupOpen(groupKey)}
          onToggle={() => toggleGroup(groupKey)}
          header={`${acct.name} ${acct.number}`}
          headerEnd={fmtAmount(acct.balance)}
          rows={visibleEfakturas.filter((t) => t.accountKey === accountKey)}
          overlineFor={(tx) => tx.date}
          confirmedIds={confirmedIds}
          onConfirm={efakturaConfirm}
          approveDelayMs={responseDelayMs}
          onReceiptDone={receiptDone}
          collapseOnDone
          onRowClick={openPayment}
        />
      );
    });

  // eFaktura, gruppert på fakturaeier. Kontoen flyttes til overline på hver rad,
  // ettersom den ikke lenger er gruppenøkkel — datoen beholdes der også, begge
  // er relevante for en faktura.
  const efakturaEierGroups = efakturaOwners.map((owner) => {
    const groupKey = `${EFAKTURA_EIER_PREFIX}${owner}`;

    return (
      <GroupCard
        key={groupKey}
        open={isGroupOpen(groupKey)}
        onToggle={() => toggleGroup(groupKey)}
        header={ownerLabel(owner)}
        rows={visibleEfakturas.filter((t) => (t.invoiceOwner ?? NO_OWNER) === owner)}
        overlineFor={(tx) => `${tx.date} · ${accountOverline(tx)}`}
        confirmedIds={confirmedIds}
        onConfirm={efakturaConfirm}
        approveDelayMs={responseDelayMs}
        onReceiptDone={receiptDone}
        collapseOnDone
        onRowClick={openPayment}
      />
    );
  });

  // Alle du har betalt til, alfabetisk, til «Mottaker»-nedtrekket. Kontonummeret
  // står som andre linje, så det kan søkes på og skiller like navn; feltet
  // viser bare navnet når det er valgt.

  const completedRecipientOptions = recipientOptionsFor(completedTransactions);

  // «Utførte», nyeste først, filtrert på samme måte som «Til forfall», pluss
  // mottaker.
  const completedSorted = completedTransactions
    .filter(
      (t) =>
        (completedAccountKey === null || t.accountKey === completedAccountKey) &&
        (completedTypes.length === 0 || completedTypes.includes(filterTypeOf(t))) &&
        (appliedCompletedStartDate === "" || t.dateValue >= appliedCompletedStartDate) &&
        (appliedCompletedEndDate === "" || t.dateValue <= appliedCompletedEndDate) &&
        (completedAmountRange.min === undefined || t.amountNok >= completedAmountRange.min) &&
        (completedAmountRange.max === undefined || t.amountNok <= completedAmountRange.max) &&
        (completedRecipients.length === 0 || completedRecipients.includes(t.recipient)),
    )
    .sort((a, b) => b.dateValue.localeCompare(a.dateValue));
  const completedKontoKeys = accountKeys.filter((k) =>
    completedSorted.some((t) => t.accountKey === k),
  );
  // «Dato»-grupperingen på «Utførte» samler per måned (YYYY-MM), ikke per dag.
  const completedDateKeys = [...new Set(completedSorted.map((t) => t.dateValue.slice(0, 7)))];
  const completedGroupKeys = (
    completedGroupBy === "konto" ? completedKontoKeys : completedDateKeys
  ).map((k) => `${UTFORT_PREFIX}${k}`);

  // Radene er skrivebeskyttet: ingen godkjenning og ingen betalingsmodal.
  const noop = () => {};

  // Gruppert på konto. Ingen saldo eller sum-rad her, i motsetning til «Til forfall».
  const completedKontoGroups = completedKontoKeys.map((accountKey) => {
    const acct = accountDetails[accountKey];
    const groupKey = `${UTFORT_PREFIX}${accountKey}`;
    const txs = completedSorted.filter((t) => t.accountKey === accountKey);

    return (
      <GroupCard
        key={groupKey}
        open={isGroupOpen(groupKey)}
        onToggle={() => toggleGroup(groupKey)}
        header={`${acct.name} ${acct.number}`}
        rows={txs}
        overlineFor={(tx) => tx.date}
        confirmedIds={confirmedIds}
        onConfirm={noop}
      />
    );
  });

  const completedDatoGroups = completedDateKeys.map((monthValue) => {
    const groupKey = `${UTFORT_PREFIX}${monthValue}`;
    const txs = completedSorted.filter((t) => t.dateValue.startsWith(monthValue));
    const [year, month] = monthValue.split("-").map(Number);
    const monthLabel = new Date(year, month - 1, 1).toLocaleDateString(LOCALE, {
      month: "long",
      year: "numeric",
    });

    return (
      <GroupCard
        key={groupKey}
        open={isGroupOpen(groupKey)}
        onToggle={() => toggleGroup(groupKey)}
        header={monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}
        rows={txs}
        // «dd.mm fra <kontonavn> <kontonummer>»
        overlineFor={(tx) =>
          `${tx.dateValue.slice(8, 10)}.${tx.dateValue.slice(5, 7)} fra ${accountOverline(tx)}`
        }
        confirmedIds={confirmedIds}
        onConfirm={noop}
      />
    );
  });

  if (!mounted) {
    return (
      <Theme colorScheme="light">
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "2rem",
          }}
        >
          <P>Laster …</P>
        </main>
      </Theme>
    );
  }

  const forfallPanel = (
    <div className="po-tabpanel">
      {/* Filter.Root omslutter hele boksen så filterknappen kan stå ved siden av
          forfallsdato, mens panelet åpnes i full bredde nederst i boksen. */}
      <Filter.Root
        id="po-forfall-filter"
        onChange={({ filters }) => forfallDelay.onFilters(filters, () => {
          const amount = filters[AMOUNT_FILTER_KEY]?.value;
          setAmountRange(isAmountRange(amount) ? amount : {});
          setRecipients(selectedNames(filters, RECIPIENT_FILTER_KEY));
          const from = filters[RECEIVED_FROM_FILTER_KEY]?.value;
          setReceivedFrom(typeof from === "string" ? from : null);
          // Bare når typen bor i panelet; ellers styres den av ToggleButtons.
          if (!showTypeFilter) {
            const types = PAYMENT_TYPE_OPTIONS.map((o) => o.value).filter(
              (v) => `${TYPE_FILTER_KEY}/${v}` in filters,
            );
            // Typen bor nå i panelet; en ventende knapp fra ToggleButtons
            // skal ikke overstyre valget når timeren går ut.
            if (typeDelayTimer.current !== null) clearTimeout(typeDelayTimer.current);
            typeDelayTimer.current = null;
            setPendingType(null);
            setPaymentTypes(types);
            setAppliedTypes(types);
          }
        })}
      >
      <TypeFilterSync inPanel={!showTypeFilter} types={paymentTypes} />
      <ReceivedFromSync active={showOnBehalfOf} />
      <FilterBox
        fields={[
          // Spinneren ligger oppå saldoen i feltet, og saldoen skjules så
          // lenge kontovalget venter på «Response delay» (se CSS).
          <div
            key="konto"
            className={forfallAccount.pending ? "po-account-picker po-account-picker--pending" : "po-account-picker"}
          >
            <Autocomplete
              label="Belastningskonto"
              size="medium"
              data={accountOptions}
              placeholder="Alle"
              stretch
              showSubmitButton
              submitButtonTitle=""
              onChange={({ data }) => {
                const key =
                  data && typeof data === "object" && "selectedKey" in data
                    ? String(data.selectedKey)
                    : null;
                forfallAccount.set(key === null || key === ALL_ACCOUNTS ? null : (key as AccountKey));
              }}
            />
            {forfallAccount.pending && <ProgressIndicator size="small" title="Laster" />}
          </div>,
          <div key="dato" className="po-date-filter">
          <DatePicker
            label="Forfallsdato"
            range
            showInput
            size="medium"
            startDate={startDate}
            endDate={endDate}
            minDate={isoLocalDate(today)}
            maxDate={isoLocalDate(inOneYear)}
            stretch
            submitButtonText="OK"
            showResetButton
            resetButtonText="Nullstill"
            // Innebygd reset nullstiller bare DatePickerens egen tilstand; state
            // her må tømmes også. "" (ikke undefined) får feltene til å tømmes.
            onReset={() => {
              setStartDate("");
              setEndDate("");
              setForfallPendingShortcut(null);
              forfallDates.setNow({ start: "", end: "" });
            }}
            onChange={({ startDate: s, endDate: e }) => {
              if (s) setStartDate(s);
              if (e) setEndDate(e);
              const next = { start: s || startDate, end: e || endDate };
              const i = shortcutIndex(forfallShortcuts, next);
              setForfallPendingShortcut(i);
              if (i === null) forfallDates.setNow(next);
              else forfallDates.set(next);
            }}
            shortcuts={withPendingShortcut(forfallShortcuts, forfallDates.pending ? forfallPendingShortcut : null)}
          />
            <Filter.PanelButton />
          </div>,
        ]}
      >
        {/* Rendres bare når noe skal stå i raden: tom får den likevel
            boksens 16 px gap. */}
        {(showTypeFilter || showSaldoSwitch) && (
          <div className="po-typefilter">
            {showTypeFilter && (
              <ToggleButton.Group
                label={TYPE_FILTER_LABEL}
                multiselect
                values={paymentTypes}
                onChange={({ values }) => changePaymentTypes(values as string[])}
              >
                {PAYMENT_TYPE_OPTIONS.map((o) => {
                  const label = o.value === "efaktura" ? efakturaLabel : o.label;
                  const pending = pendingType === o.value;
                  return (
                    <ToggleButton
                      key={o.value}
                      // Spinneren står i teksten, ikke i icon: ikonslottet gir
                      // SVG-en fill: currentcolor, som fyller ringen helt.
                      text={
                        pending ? (
                          <span className="po-pending-label">
                            {label}
                            <ProgressIndicator size="small" title="Laster" />
                          </span>
                        ) : (
                          label
                        )
                      }
                      value={o.value}
                    />
                  );
                })}
              </ToggleButton.Group>
            )}
            {showSaldoSwitch && (
              <div className="po-saldoswitch">
                <Switch
                  label="Penger til overs"
                  labelSrOnly
                  checked={showSaldo}
                  onChange={({ checked }) => setShowSaldo(checked)}
                />
                <TermDefinition content="Når aktiv vises forventet fremtidig saldo etter at betalinger til forfall er trukket fra. Betalinger merket med rødt indikerer at saldo kan gå i minus.">
                  Penger til overs
                </TermDefinition>
              </div>
            )}
          </div>
        )}
        <Filter.Panel>
          {!showTypeFilter && (
            <DelayedSelection
              label={TYPE_FILTER_LABEL}
              filterKey={TYPE_FILTER_KEY}
              defaultOpen
              data={PAYMENT_TYPE_OPTIONS}
              pendingValue={forfallDelay.pendingIn(TYPE_FILTER_KEY)}
            />
          )}
          <MultiNameSelectFilter
            filterKey={RECIPIENT_FILTER_KEY}
            label={RECIPIENT_FILTER_LABEL}
            options={forfallRecipientOptions}
          />
          {showOnBehalfOf && (
            <NameSelectFilter
              filterKey={RECEIVED_FROM_FILTER_KEY}
              label={RECEIVED_FROM_FILTER_LABEL}
              options={receivedFromOptions}
              onSelect={(owner) => {
                if (owner !== SELF_OWNER && !usedOwners.has(owner)) loadOwners([owner]);
              }}
            />
          )}
          <AmountRangeFilter pending={forfallDelay.isPending(AMOUNT_FILTER_KEY)} />
        </Filter.Panel>
        {/* Aktive valg fra filterpanelet som tags, uten kategorinavn — bare
            selve verdien. Leser samme state via Filter.Root. Står under
            panelet, som i Eufemias Filter-eksempler (Panel → ActiveFilters).
            Rendres bare når noe er valgt: tom etterlater komponenten en
            høydeanimasjon på 0 px som likevel får boksens 16 px gap. */}
        {(amountRange.min !== undefined ||
          amountRange.max !== undefined ||
          recipients.length > 0 ||
          activeReceivedFrom !== null ||
          (!showTypeFilter && paymentTypes.length > 0)) && (
          <Filter.ActiveFilters />
        )}
      </FilterBox>
      </Filter.Root>

      <GroupingRow
        value={groupBy}
        onChange={setGroupBy}
        options={[
          { label: "Konto", value: "konto" },
          { label: "Dato", value: "dato" },
        ]}
        allOpen={currentGroupKeys.every((k) => isGroupOpen(k))}
        onToggleAll={() => toggleAllFor(currentGroupKeys)}
      />

      {groupBy === "konto" ? forfallKontoGroups : forfallDatoGroups}
    </div>
  );

  const completedPanel = (
    <div className="po-tabpanel">
      <Filter.Root
        id="po-utforte-filter"
        onChange={({ filters }) => completedDelay.onFilters(filters, () => {
          const amount = filters[AMOUNT_FILTER_KEY]?.value;
          setCompletedAmountRange(isAmountRange(amount) ? amount : {});
          setCompletedRecipients(selectedNames(filters, RECIPIENT_FILTER_KEY));
          setCompletedTypes(
            PAYMENT_TYPE_OPTIONS.map((o) => o.value).filter(
              (v) => `${TYPE_FILTER_KEY}/${v}` in filters,
            ),
          );
        })}
      >
      {/* Ingen saldo i kontovelgeren her: den er ikke relevant for utførte. */}
      <FilterBox
        fields={[
          // Spinneren ligger oppå feltet så lenge kontovalget venter på
          // «Response delay» (se CSS).
          <div
            key="konto"
            className={completedAccount.pending ? "po-account-picker po-account-picker--pending" : "po-account-picker"}
          >
            <Autocomplete
              label="Belastningskonto"
              size="medium"
              data={accountOptionsWithoutBalance}
              placeholder="Alle"
              stretch
              showSubmitButton
              submitButtonTitle=""
              onChange={({ data }) => {
                const key =
                  data && typeof data === "object" && "selectedKey" in data
                    ? String(data.selectedKey)
                    : null;
                completedAccount.set(key === null || key === ALL_ACCOUNTS ? null : (key as AccountKey));
              }}
            />
            {completedAccount.pending && <ProgressIndicator size="small" title="Laster" />}
          </div>,
          // Samme oppbygning som «Forfallsdato» på «Til forfall».
          <div key="dato" className="po-date-filter">
          <DatePicker
            label="Belastningsdato"
            range
            showInput
            size="medium"
            startDate={completedStartDate}
            endDate={completedEndDate}
            minDate={isoLocalDate(oneYearAgo)}
            maxDate={isoLocalDate(today)}
            stretch
            submitButtonText="OK"
            showResetButton
            resetButtonText="Nullstill"
            onReset={() => {
              // Tilbake til standardperioden, ikke tomt: hele året skal
              // man velge selv.
              const range = last30Days();
              setCompletedStartDate(range.start);
              setCompletedEndDate(range.end);
              setCompletedPendingShortcut(null);
              completedDates.setNow(range);
            }}
            onChange={({ startDate: s, endDate: e }) => {
              if (s) setCompletedStartDate(s);
              if (e) setCompletedEndDate(e);
              const next = { start: s || completedStartDate, end: e || completedEndDate };
              const i = shortcutIndex(completedShortcuts, next);
              setCompletedPendingShortcut(i);
              if (i === null) completedDates.setNow(next);
              else completedDates.set(next);
            }}
            shortcuts={withPendingShortcut(completedShortcuts, completedDates.pending ? completedPendingShortcut : null)}
          />
            <Filter.PanelButton />
          </div>,
        ]}
      >
        <Filter.Panel>
          <DelayedSelection
            label={TYPE_FILTER_LABEL}
            filterKey={TYPE_FILTER_KEY}
            defaultOpen
            data={PAYMENT_TYPE_OPTIONS}
            pendingValue={completedDelay.pendingIn(TYPE_FILTER_KEY)}
          />
          <MultiNameSelectFilter
            filterKey={RECIPIENT_FILTER_KEY}
            label={RECIPIENT_FILTER_LABEL}
            options={completedRecipientOptions}
          />
          <AmountRangeFilter pending={completedDelay.isPending(AMOUNT_FILTER_KEY)} />
        </Filter.Panel>
        {(completedRecipients.length > 0 ||
          completedAmountRange.min !== undefined ||
          completedAmountRange.max !== undefined ||
          completedTypes.length > 0) && <Filter.ActiveFilters />}
      </FilterBox>
      </Filter.Root>

      <GroupingRow
        value={completedGroupBy}
        onChange={setCompletedGroupBy}
        options={[
          { label: "Konto", value: "konto" },
          { label: "Dato", value: "dato" },
        ]}
        allOpen={completedGroupKeys.every((k) => isGroupOpen(k))}
        onToggleAll={() => toggleAllFor(completedGroupKeys)}
      />

      {completedGroupBy === "konto" ? completedKontoGroups : completedDatoGroups}
    </div>
  );

  const efakturaPanel = (
    <div className="po-efaktura po-tabpanel">
      {/* Tomtilstanden venter til siste kvittering er ferdig, ellers ville
          den overtatt idet den siste fakturaen ble godkjent. */}
      {unconfirmedEfakturaCount === 0 && receiptIds.size === 0 ? (
        <div className="po-empty">
          <P>Du har ingen ubekreftede eFakturaer.</P>
        </div>
      ) : (
        <>
          {/* Filteret rendres også når det gir null treff, ellers ville brukeren
              ikke hatt noen vei tilbake. */}
          <FilterBox
            fields={[
              <Autocomplete
                key={`eier-${showOnBehalfOf}`}
                label="Fakturaeier"
                size="medium"
                data={efakturaOwnerOptions}
                placeholder="Alle"
                stretch
                showSubmitButton
                submitButtonTitle=""
                showClearButton
                onChange={({ data }) => {
                  const key =
                    data && typeof data === "object" && "selectedKey" in data
                      ? String(data.selectedKey)
                      : null;
                  selectEfakturaOwner(key);
                }}
                onClear={() => setEfakturaOwnerFilter(null)}
              />,
              <Autocomplete
                key="konto"
                label="Foreslått belastningskonto"
                size="medium"
                data={efakturaAccountOptions}
                placeholder="Alle"
                stretch
                showSubmitButton
                submitButtonTitle=""
                showClearButton
                onChange={({ data }) => {
                  const key =
                    data && typeof data === "object" && "selectedKey" in data
                      ? (String(data.selectedKey) as AccountKey)
                      : null;
                  setEfakturaAccountFilter(key);
                }}
                onClear={() => setEfakturaAccountFilter(null)}
              />,
            ]}
          />

          {visibleEfakturas.length === 0 ? (
            <div className="po-empty">
              <P>Ingen ubekreftede eFakturaer matcher filteret.</P>
            </div>
          ) : (
            <>
              <GroupingRow
                value={efakturaGroupBy}
                onChange={setEfakturaGroupBy}
                options={[
                  { label: "Fakturaeier", value: "fakturaeier" },
                  { label: "Kontoforslag", value: "konto" },
                ]}
                allOpen={efakturaGroupKeys.every((k) => isGroupOpen(k))}
                onToggleAll={() => toggleAllFor(efakturaGroupKeys)}
              />

              {efakturaGroupBy === "konto" ? efakturaKontoGroups : efakturaEierGroups}

              {/* Plassholdergrupper mens «Hent flere» henter. Én per faktura som
                  er på vei, med samme ramme og oppbygning som de virkelige
                  gruppene, så layouten ikke hopper når innholdet kommer. Teksten
                  er bare bredde-referanse for Eufemias skeleton og leses ikke opp
                  — Skeleton setter aria-busy på wrapperen.
                  Merk: docs foreslår element={false} for å droppe wrapperen, men i
                  11.0.2 kaster det «Element type is invalid … got: boolean» fra
                  SpaceElement. Standard div-wrapper brukes derfor, og den blir
                  flex-barn av .po-efaktura — så avstanden mellom plassholderne
                  settes med marginBottom i stedet for containerens gap. */}
              {loadingMore && (
                <Skeleton show>
                  {Array.from({ length: loadingCount }, (_, i) => (
                    <div
                      key={`skeleton-${i}`}
                      className="po-group"
                      style={{
                        marginBottom: i < loadingCount - 1 ? "var(--spacing-large)" : 0,
                      }}
                    >
                      <List.Container>
                        <List.Item.Basic skeleton className="po-group__skeleton-head">
                          <List.Cell.Title className="po-group__title">
                            Henter fakturaeier
                          </List.Cell.Title>
                        </List.Item.Basic>
                        <List.Item.Basic skeleton className="po-row">
                          <List.Cell.Title>
                            <List.Cell.Title.Overline>0. måned 0000</List.Cell.Title.Overline>
                            Henter faktura
                          </List.Cell.Title>
                          <List.Cell.End>kr 0 000,00</List.Cell.End>
                        </List.Item.Basic>
                      </List.Container>
                    </div>
                  ))}
                </Skeleton>
              )}

              {/* De 32px kommer fra gap på .po-tabpanel: fragmentet lager ingen
                  flex-item, så denne diven er søsken til gruppene. */}
              {remainingOwnerNames.length > 0 && (
                <div className="po-loadmore">
                  <Button
                    variant="secondary"
                    text="Hent flere"
                    icon={refresh}
                    iconPosition="left"
                    disabled={loadingMore}
                    onClick={loadMoreOwners}
                  />
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );

  return (
    <Theme colorScheme={darkMode ? "dark" : "light"}>
      <>
        {/* Toppfelt med brødsmulesti, samme oppsett som på transactionDetails */}
        <div className="po-topbar">
          <div className="po-topbar__inner">
            <Breadcrumb
              variant="multiple"
              navText="Sidehierarki"
              data={[
                { text: "Hjem", href: "/" },
                { text: "Betalingsoversikt" },
              ]}
            />
            <div className="po-topbar__user">
              <Avatar size="medium" variant="primary" hasLabel>E</Avatar>
              <Button variant="tertiary" size="small" icon="chevron_down" iconPosition="right">Meg</Button>
            </div>
          </div>
        </div>
        <div className="po-page">
          <div className="po-card">
            <div className="po-hero">
              <div className="po-hero__head">
                {/* Tittel og «Oppdatert» i egen stack med 8 px gap, som
                    sidehodet på startsiden og transactionDetails. */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <H1 size="x-large" style={{ margin: 0 }}>Betalingsoversikt</H1>
                  <P size="x-small" style={{ margin: 0, color: "var(--token-color-text-neutral-alternative)" }}>
                    Oppdatert kl {updatedAt}
                  </P>
                </div>
                {/* Oppfordringen til tilbakemelding følger modulen: «tilbakemeldinger»
                    lenker ned til den, og den delen fjernes når modulen er slått
                    av i Tools-menyen. Setningen om gammel løsning står alltid,
                    som på Betal, Betal utland og Overføring. */}
                <P>
                  {showFeedback && (
                    <>
                      Gi oss gjerne <Anchor href={`#${FEEDBACK_ID}`}>tilbakemeldinger</Anchor> på hvordan du
                      opplever den nye oversikten. Forbedringer og nye funksjoner legges til fortløpende.{" "}
                    </>
                  )}
                  Du har fortsatt tilgang til{" "}
                  <Anchor href="#" target="_blank" rel="noopener noreferrer" noLaunchIcon>
                    gammel løsning
                  </Anchor>
                  .
                </P>
              </div>
              <div className="po-actions">
                <Button variant="primary" text="Overfør" href="/transfer" icon={transfer} iconPosition="left" />
                <Button variant="secondary" text="Betal" href="/domesticPayment" icon={pay_from} iconPosition="left" />
                <Button variant="secondary" text="Betal utland" href="/internationalPayment" icon={globe} iconPosition="left" />
              </div>
            </div>

            {/* Fanerad bare når minst én ekstra fane er slått på i Tools-menyen:
                «Ubekreftede eFakturaer» følger «Show on behalf of eInvoices tab»,
                «Utførte» følger «Show completed payments tab». Ellers bare «Til forfall»,
                uten fanerad. key remounter Tabs når fanesettet endres, så en
                fane som forsvinner ikke blir stående valgt.
                Render-funksjonen får TabsSelectedKey (string | number) — ikke
                annotér den. */}
            {showOnBehalfOf || showCompleted ? (
              <Tabs
                key={`${showOnBehalfOf}-${showCompleted}`}
                className="po-tabs"
                breakout={false}
                data={[
                  { title: "Til forfall", key: "forfall" },
                  ...(showOnBehalfOf
                    ? [
                        {
                          title:
                            unconfirmedEfakturaCount > 0
                              ? // «+» så lenge det finnes flere eiere å hente — telleren
                                // viser da «minst så mange», ikke et endelig antall.
                                `Ubekreftede eFakturaer (${unconfirmedEfakturaCount}${
                                  remainingOwnerNames.length > 0 ? "+" : ""
                                })`
                              : "Ubekreftede eFakturaer",
                          key: "efakturaer",
                        },
                      ]
                    : []),
                  ...(showCompleted ? [{ title: "Utførte", key: "utforte" }] : []),
                ]}
              >
                {(key) =>
                  key === "efakturaer" ? efakturaPanel : key === "utforte" ? completedPanel : forfallPanel
                }
              </Tabs>
            ) : (
              forfallPanel
            )}

            {showFeedback && <FeedbackModule id={FEEDBACK_ID} question="Hva synes du om betalingsoversikten?" />}
          </div>
        </div>

        <ToolsPanel
          open={toolsOpen}
          onOpenChange={setToolsOpen}
          onReset={resetConfig}
          toggles={[
            {
              label: "Show unconfirmed eInvoices",
              checked: showUnconfirmed,
              onChange: setShowUnconfirmed,
            },
            {
              label: "Show on behalf of eInvoices tab",
              checked: showOnBehalfOf,
              onChange: toggleShowOnBehalfOf,
            },
            { label: "Show completed payments tab", checked: showCompleted, onChange: setShowCompleted },
            { label: "Show warnings", checked: showWarnings, onChange: setShowWarnings },
            { label: "Show feedback module", checked: showFeedback, onChange: setShowFeedback },
            { label: "Show toggle buttons (type)", checked: showTypeFilter, onChange: setShowTypeFilter },
            {
              label: "Show money left over",
              checked: showSaldoSwitch,
              // Skjules svitsjen, slås også saldoen av — ellers står den på uten
              // noen måte å skru den av igjen.
              onChange: (checked) => {
                setShowSaldoSwitch(checked);
                if (!checked) setShowSaldo(false);
              },
            },
            { label: "Dark mode", checked: darkMode, onChange: setDarkMode },
          ]}
          groups={[
            {
              label: "Form state",
              checked: fieldStatusEnabled,
              onChange: setFieldStatusEnabled,
              selects: FIELD_LABELS.map(({ key, label }) => ({
                label,
                value: fieldStatus[key],
                options: FIELD_STATUS_OPTIONS,
                onChange: (value: string) =>
                  setFieldStatus((prev) => ({ ...prev, [key]: value as FieldStatus })),
              })),
            },
          ]}
          selects={[
            {
              label: "Response delay",
              value: delaySeconds,
              options: [
                { value: "0", label: "None" },
                ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} sek` })),
              ],
              onChange: setDelaySeconds,
            },
          ]}
        />

        {/* Bredden settes i CSS (.po-edit-dialog): feltene (488px) pluss
            modalens sidepadding, så luften er lik på begge sider. */}
        <Dialog
          title={editTitle}
          open={editPayment !== null}
          omitTriggerButton
          className="po-edit-dialog"
          onClose={() => setEditPayment(null)}
        >
          {/* Monteres på nytt for hver åpning, så feltene starter fra
              betalingen og ikke fra forrige redigering. */}
          {editPayment &&
            (editPayment.type === "overforing" ? (
              <EditTransferForm
                tx={editPayment}
                accountName={accountDetails[editPayment.accountKey].name}
                onClose={() => setEditPayment(null)}
                onSave={savePayment}
                saveDelayMs={responseDelayMs}
                initiallyStopped={statusOf(editPayment) === "stoppet"}
                fieldStatus={activeFieldStatus}
                // Avdrag på lån kan verken endres, stoppes eller slettes her.
                readOnly={editPayment.icon === "loan"}
              />
            ) : editPayment.flagIso ? (
              <EditPaymentForm
                tx={editPayment}
                accountName={accountDetails[editPayment.accountKey].name}
                onClose={() => setEditPayment(null)}
                onSave={savePayment}
                saveDelayMs={responseDelayMs}
                initiallyStopped={statusOf(editPayment) === "stoppet"}
                fieldStatus={activeFieldStatus}
                // Betalingen til José Martinez kan ikke endres: alle felt deaktivert.
                disabled={editPayment.id === "jose-martinez"}
                onTitleChange={setEditTitle}
              />
            ) : (
              <EditDomesticPaymentForm
                tx={editPayment}
                accountName={accountDetails[editPayment.accountKey].name}
                onClose={() => setEditPayment(null)}
                onSave={savePayment}
                saveDelayMs={responseDelayMs}
                initiallyStopped={statusOf(editPayment) === "stoppet"}
                fieldStatus={activeFieldStatus}
              />
            ))}
        </Dialog>
      </>
    </Theme>
  );
}

// Data, typer og formatering for Betalingsoversikt.
//
// Alt her er syntetisk demodata. Skilt ut fra page.tsx slik at siden inneholder
// tilstand og komposisjon, ikke datasett.

/** Én locale for hele siden. Samme verdi som Eufemias egen `LOCALE` i
 *  `@dnb/eufemia/shared/defaults`, så tall og datoer følger komponentene.
 *  (Filen brukte tidligere «no-NO» for beløp og «nb-NO» for datoer — samme
 *  output, men to sannheter.) */
export const LOCALE = "nb-NO";

export const accountDetails = {
  felleskonto: { name: "Felleskonto", number: "1503.24.78612", balance: 42500 },
  lonnskonto: { name: "Lønnskonto", number: "6082.19.47531", balance: 789 },
} as const;

export type AccountKey = keyof typeof accountDetails;

export const accountKeys = Object.keys(accountDetails) as AccountKey[];

/** Beløp uten valutaenhet, brukt på transaksjonsradene der «kr» er underforstått. */
export function fmtAmount(value: number): string {
  return value.toLocaleString(LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtNok(value: number): string {
  return "kr " + fmtAmount(value);
}

function fmtKr(value: number): string {
  return "kr " + value.toLocaleString(LOCALE);
}

/** Kontonummeret vises med punktum i gruppeoverskriftene og med mellomrom i
 *  nedtrekket. Én kilde, to visninger. */
function spacedNumber(number: string): string {
  return number.replace(/\./g, " ");
}

/** Sentinel for «Alle kontoer» i belastningskonto-nedtrekket. Ikke en AccountKey,
 *  så den kan ikke forveksles med en faktisk konto. */
export const ALL_ACCOUNTS = "alle";

/** Utledet av accountDetails, slik at saldo og kontonummer har én kilde.
 *  `selectedKey` gjør at onChange kan lese valget direkte i stedet for å
 *  strengmatche på content[0]. */
export const accountOptions = [
  { selectedKey: ALL_ACCOUNTS, content: ["Alle kontoer"] },
  ...accountKeys.map((key) => ({
    selectedKey: key,
    content: [accountDetails[key].name, spacedNumber(accountDetails[key].number)],
    suffixValue: fmtKr(accountDetails[key].balance),
  })),
];

/** Samme valg uten saldo, for «Utførte»: der er saldoen ikke relevant. */
export const accountOptionsWithoutBalance = accountOptions.map((option) => ({
  selectedKey: option.selectedKey,
  content: option.content,
}));

/** Innehaveren av nettbanken. Står alltid øverst blant fakturaeierne. */
export const SELF_OWNER = "Espen Langsrud (deg)";

/** Innehaveren først, deretter de andre alfabetisk på fornavn. Navnene lagres
 *  som «Fornavn Etternavn», så en vanlig strengsammenligning sorterer på
 *  fornavn — med norsk locale, så Æ, Ø og Å havner etter Z. */
export function compareOwners(a: string, b: string): number {
  if (a === SELF_OWNER) return b === SELF_OWNER ? 0 : -1;
  if (b === SELF_OWNER) return 1;
  return a.localeCompare(b, LOCALE);
}

// «Show on behalf of eInvoices» i verktøypanelet legger til personer du mottar eFaktura
// på vegne av: Erika med sin faste faktura, pluss så mange tilfeldige personer.
// Navnene trekkes fra listene under, og hver får én faktura fra en tilfeldig
// utsteder.
export const ON_BEHALF_RANDOM_COUNT = 4;

const FIRST_NAMES = [
  "Anders", "Astrid", "Bjørn", "Eirik", "Hanne", "Ida", "Jonas", "Kristin",
  "Magnus", "Marte", "Nora", "Ola", "Sigrid", "Thomas", "Tone", "Åse",
];
const LAST_NAMES = [
  "Andersen", "Berg", "Dahl", "Eriksen", "Haugen", "Johansen", "Larsen",
  "Lie", "Moen", "Nilsen", "Olsen", "Pedersen", "Solberg", "Strand",
];

const MORE_RECIPIENTS = [
  "Fjordkraft AS",
  "If Skadeforsikring",
  "Telia Norge AS",
  "Storebrand ASA",
  "Gjensidige Forsikring",
  "Elvia AS",
];

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

// Kalles først etter hydrering — aldri på modulnivå eller under den første
// renderen. Math.random() der ville gitt ulik verdi på server og klient og
// dermed hydration mismatch.
export function randomSyntheticSsn(): string {
  const dag = String(1 + Math.floor(Math.random() * 28)).padStart(2, "0");
  const maaned = String(81 + Math.floor(Math.random() * 12)); // 81–92 = måned + 80
  const aar = String(55 + Math.floor(Math.random() * 45));
  const rest = String(Math.floor(Math.random() * 100000)).padStart(5, "0");
  return `${dag}${maaned}${aar} ${rest}`;
}

/** Fakturaen en person i poolen får. Dagene regnes fra i dag først når
 *  fakturaen lages, ikke på modulnivå. */
type PoolInvoiceSpec = {
  id: string;
  recipient: string;
  amountNok: number;
  accountKey: AccountKey;
  daysFromToday: number;
};

/** Fødselsnummeret vises under navnet i Fakturaeier-nedtrekket og i
 *  gruppeoverskriften. `invoice` gir personen en fast faktura i stedet for en
 *  tilfeldig. */
export type PoolPerson = { name: string; ssn: string; invoice?: PoolInvoiceSpec };

const ERIKA: PoolPerson = {
  name: "Erika Mogård Langsrud",
  ssn: "010276 88990",
  invoice: {
    id: "sector-alarm",
    recipient: "Sector Alarm AS",
    amountNok: 312,
    accountKey: "felleskonto",
    daysFromToday: 12,
  },
};

/** Erika pluss `randomCount` unike, tilfeldige personer. Samme regel som
 *  randomSyntheticSsn: kalles bare etter hydrering. */
export function onBehalfPeople(randomCount: number): PoolPerson[] {
  const taken = new Set([SELF_OWNER, ERIKA.name]);
  const people: PoolPerson[] = [ERIKA];
  while (people.length < randomCount + 1) {
    const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    if (taken.has(name)) continue;
    taken.add(name);
    people.push({ name, ssn: randomSyntheticSsn() });
  }
  return people;
}

// toISOString() ville gitt UTC-datoen. Mellom midnatt og 02:00 norsk tid ligger
// den ett døgn bak datoen som vises i overline og i DatePickeren — velger man da
// datoen man ser, filtrerer datofilteret bort raden. Strengen bygges derfor av de
// lokale feltene, så dateValue og den viste datoen alltid er samme døgn.
export function isoLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function relativeDate(daysFromToday: number): {
  date: string;
  dateValue: string;
} {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return {
    dateValue: isoLocalDate(d),
    date: d.toLocaleDateString(LOCALE, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  };
}

export interface Transaction {
  id: string;
  date: string;
  dateValue: string;
  recipient: string;
  amountNok: number;
  /** Settes bare når beløpet ikke kan utledes av amountNok — altså når
      betalingen er i en annen valuta. Ellers formateres amountNok med fmtNok,
      så tallet og teksten ikke kan drive fra hverandre. */
  amountDisplay?: string;
  accountKey: AccountKey;
  type: "overforing" | "betaling" | "avtalegiro" | "efaktura";
  unconfirmed?: boolean;
  badge?: string;
  icon?: "transfer" | "account" | "goal" | "loan" | "savings" | "investment" | "funds";
  /** Avgjør avatarens fallback. Eufemia: person → bokstavversjon, selskap → ikon.
      Bokstaven utledes av Avatar selv fra `recipient` — ikke lagre den her. */
  avatarKind?: "person" | "company";
  flagIso?: string;
  /** Personen fakturaen er adressert til. Brukes til gruppering på
      «Ubekreftede eFakturaer»-tabben, og går på tvers av konto. */
  invoiceOwner?: string;
  /** Mottakerens kontonummer, og KID eller melding. Foreløpig bare satt på
      rader som kan åpnes i betalingsmodalen, og på utførte betalinger
      (kontonummeret vises i «Mottaker»-filteret). */
  toAccount?: string;
  kid?: string;
  message?: string;
  /** Tekstlinje rett under navnet (over badgen), f.eks. «Spareavtalenavn xxx». */
  subline?: string;
}

// Datoene er relative til i dag, så listene bygges ved render (useState i
// siden), ikke på modulnivå — ellers serverer en dev-server som har stått over
// natten gårsdagens datoer, og klienten får hydreringsfeil.
export const buildTransactions = (): Transaction[] => [
  { id: "kim-olsen", ...relativeDate(6), recipient: "Kim Olsen", amountNok: 500, accountKey: "felleskonto", type: "betaling", avatarKind: "person", toAccount: "1206 33 45871", message: "Konsertbilletter" },
  { id: "intro-aksel", ...relativeDate(9), recipient: "Sparing bryllup", amountNok: 300, accountKey: "felleskonto", type: "overforing", icon: "savings" },
  { id: "happybytes", ...relativeDate(9), recipient: "Happybytes", amountNok: 299, accountKey: "lonnskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "1506 22 81734", kid: "0091827364510" },
  { id: "asker-kommune", ...relativeDate(15), recipient: "Asker Kommune", amountNok: 1545, accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", unconfirmed: true, invoiceOwner: SELF_OWNER },
  { id: "fremtind", ...relativeDate(16), recipient: "Fremtind Forsikring AS", amountNok: 1129, accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", unconfirmed: true, invoiceOwner: SELF_OWNER },
  { id: "boliglaanet", ...relativeDate(18), recipient: "Boliglånet", amountNok: 12345, accountKey: "felleskonto", type: "overforing", icon: "loan", message: "LÅN" },
  { id: "ask", ...relativeDate(20), recipient: "ASK", amountNok: 1500, accountKey: "lonnskonto", type: "overforing", icon: "investment" },
  { id: "dnb-global-index", ...relativeDate(22), recipient: "DNB Global index", amountNok: 2000, accountKey: "lonnskonto", type: "overforing", icon: "funds", kid: "7400318265014" },
  { id: "jose-martinez", ...relativeDate(24), recipient: "José Martinez", amountNok: 5234.98, amountDisplay: "EUR 500,00", accountKey: "felleskonto", type: "betaling", avatarKind: "person", flagIso: "ES" },
  { id: "tibber", ...relativeDate(29), recipient: "Tibber AS", amountNok: 2445, accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "1503 40 21187", kid: "0004812753902" },
];

/** Dag `day` i forrige kalendermåned, uansett dagens dato — så «Utførte» alltid
 *  har betalinger i mer enn én måned. Dagen kappes til månedens lengde. */
export function dayInPreviousMonth(day: number): {
  date: string;
  dateValue: string;
} {
  const today = new Date();
  const lastDay = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  const d = new Date(today.getFullYear(), today.getMonth() - 1, Math.min(day, lastDay));
  return {
    dateValue: isoLocalDate(d),
    date: d.toLocaleDateString(LOCALE, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  };
}

/** Liten deterministisk PRNG (mulberry32). Listen bygges på modulnivå og
 *  rendres både på server og klient — Math.random() ville gitt ulike rader og
 *  hydreringsfeil. Med fast frø ser listen tilfeldig ut, men er lik begge steder. */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type CompletedSpec = Omit<Transaction, "id" | "date" | "dateValue" | "amountNok"> & {
  /** Beløpsspenn [min, max]. Like tall = fast beløp. */
  amount: [number, number];
};

/** Mottakere for eldre utførte betalinger. Fra 45 til 360 dager siden, så
 *  «Siste 90 dg» og lengre perioder gir flere betalinger. Boliglånet trekkes
 *  hver måned; resten trekkes tilfeldig, så samme mottaker ikke gjentas tett. */
const OLDER_COMPLETED_POOL: CompletedSpec[] = [
  { recipient: "Tibber AS", amount: [900, 3300], accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "1503 40 21187" },
  { recipient: "Telenor Norge AS", amount: [649, 649], accountKey: "lonnskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "7058 05 11274" },
  { recipient: "ASK", amount: [1500, 1500], accountKey: "lonnskonto", type: "overforing", icon: "investment", toAccount: "1503 61 47820" },
  { recipient: "Oslo Kommune", amount: [3870, 3870], accountKey: "felleskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "6345 06 12893" },
  { recipient: "Fremtind Forsikring AS", amount: [1129, 1129], accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "1644 02 93518" },
  { recipient: "Sparing bryllup", amount: [300, 1000], accountKey: "felleskonto", type: "overforing", icon: "savings", toAccount: "1503 24 90215" },
  { recipient: "DNB Global index", amount: [1000, 2500], accountKey: "lonnskonto", type: "overforing", icon: "funds", toAccount: "1503 77 20418" },
  { recipient: "Kari Nordmann", amount: [150, 900], accountKey: "felleskonto", type: "betaling", avatarKind: "person", message: "Middag", toAccount: "1207 18 66342" },
  { recipient: "Kim Olsen", amount: [200, 1200], accountKey: "felleskonto", type: "betaling", avatarKind: "person", message: "Konsertbilletter", toAccount: "1206 33 45871" },
  { recipient: "Ola Hansen", amount: [100, 600], accountKey: "lonnskonto", type: "betaling", avatarKind: "person", message: "Lunsj", toAccount: "1254 71 30982" },
  { recipient: "Ingrid Berg", amount: [250, 1500], accountKey: "felleskonto", type: "betaling", avatarKind: "person", message: "Hytteleie", toAccount: "9710 44 58213" },
  { recipient: "Happybytes", amount: [299, 299], accountKey: "lonnskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "1506 22 81734" },
  { recipient: "Hafslund Nett AS", amount: [400, 1100], accountKey: "felleskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "7032 05 18822" },
  { recipient: "Altibox AS", amount: [699, 699], accountKey: "felleskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "3000 23 41987" },
  { recipient: "Sats Norge AS", amount: [549, 549], accountKey: "lonnskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "1503 99 02741" },
  { recipient: "Statens vegvesen", amount: [290, 3500], accountKey: "lonnskonto", type: "betaling", avatarKind: "company", toAccount: "7694 05 05139" },
  { recipient: "Skatteetaten", amount: [2000, 9000], accountKey: "felleskonto", type: "betaling", avatarKind: "company", toAccount: "6345 06 10290" },
  { recipient: "Obos Eiendom AS", amount: [4250, 4250], accountKey: "felleskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "1503 12 66340" },
  { recipient: "If Skadeforsikring", amount: [860, 860], accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "6005 05 61402" },
];

const BOLIGLAN: CompletedSpec = { recipient: "Boliglånet", amount: [12345, 12345], accountKey: "felleskonto", type: "overforing", icon: "loan", message: "LÅN", toAccount: "1503 87 30196" };

/** Betalinger og overføringer som allerede er trukket, for «Utførte»-tabben.
 *  Negative dager = tilbake i tid. Ingen ubekreftede her: en utført betaling er
 *  per definisjon godkjent. */
export const buildCompletedTransactions = (): Transaction[] => [
  { id: "utfort-tibber", ...relativeDate(-1), recipient: "Tibber AS", amountNok: 2318, accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "1503 40 21187" },
  { id: "utfort-sparing", ...relativeDate(-3), recipient: "Sparing bryllup", amountNok: 300, accountKey: "felleskonto", type: "overforing", icon: "savings", toAccount: "1503 24 90215" },
  { id: "utfort-kari", ...relativeDate(-4), recipient: "Kari Nordmann", amountNok: 450, accountKey: "felleskonto", type: "betaling", avatarKind: "person", message: "Middag", toAccount: "1207 18 66342" },
  { id: "utfort-telenor", ...relativeDate(-7), recipient: "Telenor Norge AS", amountNok: 649, accountKey: "lonnskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "7058 05 11274" },
  { id: "utfort-ask", ...relativeDate(-10), recipient: "ASK", amountNok: 1500, accountKey: "lonnskonto", type: "overforing", icon: "investment", toAccount: "1503 61 47820" },
  { id: "utfort-boliglaanet", ...relativeDate(-12), recipient: "Boliglånet", amountNok: 12345, accountKey: "felleskonto", type: "overforing", icon: "loan", message: "LÅN", toAccount: "1503 87 30196" },
  { id: "utfort-fremtind", ...relativeDate(-16), recipient: "Fremtind Forsikring AS", amountNok: 1129, accountKey: "lonnskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "1644 02 93518" },
  { id: "utfort-oslo-kommune", ...relativeDate(-21), recipient: "Oslo Kommune", amountNok: 3870, accountKey: "felleskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "6345 06 12893" },
  // Forrige måned
  { id: "utfort-forrige-hafslund", ...dayInPreviousMonth(26), recipient: "Hafslund Nett AS", amountNok: 812.4, accountKey: "felleskonto", type: "efaktura", avatarKind: "company", badge: "eFaktura", toAccount: "7032 05 18822" },
  { id: "utfort-forrige-ingrid", ...dayInPreviousMonth(20), recipient: "Ingrid Berg", amountNok: 1250, accountKey: "felleskonto", type: "betaling", avatarKind: "person", message: "Hytteleie", toAccount: "9710 44 58213" },
  { id: "utfort-forrige-sats", ...dayInPreviousMonth(15), recipient: "Sats Norge AS", amountNok: 549, accountKey: "lonnskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "1503 99 02741" },
  { id: "utfort-forrige-ola", ...dayInPreviousMonth(9), recipient: "Ola Hansen", amountNok: 280, accountKey: "lonnskonto", type: "betaling", avatarKind: "person", message: "Kino", toAccount: "1254 71 30982" },
  { id: "utfort-forrige-altibox", ...dayInPreviousMonth(3), recipient: "Altibox AS", amountNok: 699, accountKey: "felleskonto", type: "avtalegiro", avatarKind: "company", badge: "AvtaleGiro", toAccount: "3000 23 41987" },
  // Eldre enn 30 dager. «Utførte» åpner på siste 30 dager, så disse vises
  // først når man velger en lengre periode i datovelgeren.
  ...olderCompleted(),
];

function olderCompleted(): Transaction[] {
  const rand = seededRandom(20261202);
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const out: Transaction[] = [];
  // Mottakere brukt i forrige måned, så samme navn ikke dukker opp to måneder på rad.
  let lastMonth = new Set<string>();
  for (let month = 0; month < 11; month++) {
    const base = 45 + month * 30;
    const candidates = OLDER_COMPLETED_POOL.filter((s) => !lastMonth.has(s.recipient));
    // Fisher–Yates på kandidatene, ta 3–5 tilfeldige.
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const picked = [BOLIGLAN, ...candidates.slice(0, between(3, 5))];
    lastMonth = new Set(picked.map((s) => s.recipient));
    picked.forEach(({ amount: [min, max], ...spec }, i) => {
      // Boliglånet trekkes på fast dag; resten spres tilfeldig i måneden.
      const days = spec.recipient === BOLIGLAN.recipient ? base + 10 : base + between(0, 29);
      if (days > 360) return;
      // Hele kroner for de fleste, øre av og til så tallene ikke ser konstruerte ut.
      const amountNok = min === max ? min : between(min, max) + (rand() < 0.3 ? between(1, 99) / 100 : 0);
      out.push({
        ...spec,
        id: `utfort-eldre-${month}-${i}`,
        ...relativeDate(-days),
        amountNok,
      });
    });
  }
  return out;
}

/** Demovarsler, slått på med «Show warnings» i verktøypanelet. Lå tidligere som
 *  en nøstet ternær inne i to ulike renderere, med samme tekst duplisert. */
export const DEMO_WARNINGS: Record<string, string> = {
  "intro-aksel": "Overføringen ble stoppet, det var ikke nok penger på konto.",
  happybytes:
    "Betalingen ble stoppet fordi beløpet overstiger den månedlige beløpsgrensen for AvtaleGiro.",
  tibber: "Betalingen ble stoppet. Månedlig maksgrense er passert. Juster grensen under innstillinger.",
};

/** Fakturaen til person nr i poolen. Uten fast faktura utledes feltene av
 *  plassen, så samme person alltid får samme utsteder, konto og forfallsdato —
 *  uansett om hen kommer inn via «Hent flere» eller ved å bli valgt i
 *  nedtrekket. */
export function makePoolInvoice(person: PoolPerson, nr: number): Transaction {
  const spec = person.invoice ?? {
    id: `lastet-${nr}`,
    recipient: MORE_RECIPIENTS[nr % MORE_RECIPIENTS.length],
    amountNok: 200 + Math.floor(Math.random() * 4000),
    accountKey: nr % 2 === 0 ? "lonnskonto" : "felleskonto",
    daysFromToday: 17 + nr,
  };
  return {
    id: spec.id,
    ...relativeDate(spec.daysFromToday),
    recipient: spec.recipient,
    amountNok: spec.amountNok,
    accountKey: spec.accountKey,
    type: "efaktura",
    avatarKind: "company",
    badge: `eFaktura på vegne av ${person.name}`,
    unconfirmed: true,
    invoiceOwner: person.name,
  };
}

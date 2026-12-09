"use client";

import Theme from "@dnb/eufemia/shared/Theme";
import { Avatar, Breadcrumb, Button } from "@dnb/eufemia/components";
import Table, { Td, Th, Tr } from "@dnb/eufemia/components/Table";
import { H1, H2, P } from "@dnb/eufemia/elements";
import { chevron_right, launch } from "@dnb/eufemia/icons";

type Project = {
  label: string;
  /** Uten href finnes ingen prototype ennå: navnet vises som tekst. */
  href?: string;
  jiraUrl?: string;
  /** Én eller flere Confluence-sider. Uten `label` vises siste ledd i URL-en. */
  confluence?: { url: string; label?: string }[];
};

/** Siste ledd i URL-en, f.eks. «MINBANK-48056» fra en Jira-lenke. */
const lastSegment = (url: string) => url.replace(/\/+$/, "").split("/").pop() ?? url;

const groups: { title: string; projects: Project[] }[] = [
  {
    title: "Payments",
    projects: [
      {
        label: "Transfers",
        href: "/transfer",
        confluence: [{ label: "Requirements", url: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/2644475908/Transfer+-+Web+Modernisation+plan" }],
      },
      {
        label: "Domestic payments",
        href: "/domesticPayment",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/MINBANK-48056",
        confluence: [{ label: "Requirements", url: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/2642575439/Domestic+Payments+-+Web+Modernisation+plan" }],
      },
      {
        label: "International payments",
        href: "/internationalPayment",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/MINBANK-48322",
        confluence: [{ label: "Requirements", url: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/2641658655/International+Payments+-+Web+Modernisation+plan" }],
      },
      {
        label: "Pending payments overview",
        href: "/paymentsOverview",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/RCP-5048",
        confluence: [
          { label: "Pending payments", url: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/2642509881/Pending+payments+Payments+Overview+-+Web+Modernisation+plan" },
          { label: "Completed payments", url: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/2639924485/Completed+Payments+-+Web+Modernisation+plan" },
        ],
      },
      {
        label: "Standing orders",
        href: "/standingOrders",
        jiraUrl: "https://dnb-asa.atlassian.net/jira/browse/RCP-3682",
        confluence: [{ label: "Requirements", url: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/2660106241/Standing+Order+-+Web+Modernisation+plan" }],
      },
      {
        label: "Payment limits",
        href: "/paymentLimits",
        confluence: [{ label: "Requirements", url: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/2658500696/Payment+limits+-+Web+Modernisation+plan" }],
      },
    ],
  },
  {
    title: "Account/Cards/Payments",
    projects: [
      {
        label: "Transaction details",
        href: "/transactionDetails",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/RCP-5150",
      },
    ],
  },
  {
    title: "Others",
    projects: [
      {
        label: "Payment confirmation (concept)",
        href: "/paymentConfirmation",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/MINBANK-49516",
      },
      {
        label: "growthHacking",
        href: "/growthHacking",
      },
    ],
  },
];

export default function Home() {
  return (
    <Theme colorScheme="light">
      {/* Toppfelt med brødsmulesti og sidemal, samme oppsett som på
          domesticPayment. Startsiden er «Hjem», så stien har bare det ene
          leddet. */}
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
            data={[{ text: "Hjem" }]}
          />
          <div style={{ marginLeft: "auto", display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
            <Avatar size="medium" variant="primary" hasLabel>E</Avatar>
            <Button variant="tertiary" size="small" icon="chevron_down" iconPosition="right">Meg</Button>
          </div>
        </div>
      </div>
      <div style={{ background: "var(--token-color-background-neutral-subtle)", minHeight: "calc(100vh - 80px)", padding: "48px", boxSizing: "border-box" }}>
        <main
          lang="en"
          style={{
            background: "var(--token-color-background-neutral)",
            boxShadow: "0px 8px 16px 0px rgba(51,51,51,0.08)",
            padding: "48px 96px",
            display: "flex",
            flexDirection: "column",
            gap: "32px",
            alignItems: "flex-start",
            minHeight: "calc(100vh - 176px)",
            boxSizing: "border-box",
            maxWidth: "72rem",
            margin: "0 auto",
            width: "100%",
          }}
        >
          {/* Sidehode som på transactionDetails: tittel og byline i egen
              stack med 8 px gap, ikke som egne barn av kortet (32 px gap). */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <H1 size="x-large" style={{ margin: 0 }} suppressHydrationWarning>
              Design to code projects
            </H1>
            <P size="x-small" style={{ margin: 0, color: "var(--token-color-text-neutral-alternative)" }}>
              by Espen Langsrud
            </P>
            <P top="small" style={{ margin: 0 }}>
              Links to various frontend prototypes and their corresponding requirements on Confluence and Jira. After
              opening the prototype use the configuration menu top right to simulate features and/or various states.
            </P>
          </div>
          {/* Én tabell per hovedoverskrift. Prototype-knappen i første kolonne,
              Confluence og Jira som lenker med bare siste ledd i URL-en. */}
          {groups.map((g) => (
            <section key={g.title} style={{ width: "100%" }}>
              <H2 size="large" bottom="small">
                {g.title}
              </H2>
              <Table.ScrollView>
                <Table outline style={{ tableLayout: "fixed" }}>
                  <caption className="dnb-sr-only">{g.title}</caption>
                  {/* Faste kolonnebredder, så kolonnene står likt i alle tabellene. */}
                  <colgroup>
                    <col style={{ width: "44%" }} />
                    <col style={{ width: "30%" }} />
                    <col style={{ width: "26%" }} />
                  </colgroup>
                  <thead>
                    <Tr>
                      <Th>Prototype</Th>
                      <Th>Confluence</Th>
                      <Th>Jira</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {g.projects.map((p) => (
                      <Tr key={p.label}>
                        <Td>
                          {p.href ? (
                            <Button
                              variant="tertiary"
                              text={p.label}
                              icon={chevron_right}
                              iconPosition="right"
                              href={p.href}
                            />
                          ) : (
                            p.label
                          )}
                        </Td>
                        <Td>
                          {/* Flere sider stables under hverandre i cellen. */}
                          {p.confluence && (
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--spacing-x-small)" }}>
                              {p.confluence.map((c) => (
                                <Button
                                  key={c.url}
                                  variant="tertiary"
                                  text={c.label ?? lastSegment(c.url)}
                                  icon={launch}
                                  iconPosition="right"
                                  href={c.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                />
                              ))}
                            </div>
                          )}
                        </Td>
                        <Td>
                          {p.jiraUrl && (
                            <Button
                              variant="tertiary"
                              text={lastSegment(p.jiraUrl)}
                              icon={launch}
                              iconPosition="right"
                              href={p.jiraUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            />
                          )}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </Table.ScrollView>
            </section>
          ))}
        </main>
      </div>
    </Theme>
  );
}

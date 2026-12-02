"use client";

import Theme from "@dnb/eufemia/shared/Theme";
import { Avatar, Breadcrumb, Button } from "@dnb/eufemia/components";
import Table, { Td, Th, Tr } from "@dnb/eufemia/components/Table";
import { H1, H2, P } from "@dnb/eufemia/elements";
import { chevron_right, launch } from "@dnb/eufemia/icons";

type Project = {
  label: string;
  href: string;
  jiraUrl?: string;
  confluenceUrl?: string;
  /** Lenketekst for Confluence. Uten den vises siste ledd i URL-en. */
  confluenceLabel?: string;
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
        confluenceUrl: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/127445268/Create+transfer",
        confluenceLabel: "Requirements",
      },
      {
        label: "Domestic payments",
        href: "/domesticPayment",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/MINBANK-48056",
        confluenceUrl: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/127441051/Create+domestic+payment",
        confluenceLabel: "Requirements",
      },
      {
        label: "International payments",
        href: "/internationalPayment",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/MINBANK-48322",
        confluenceUrl: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/127450431/Create+international+payment",
        confluenceLabel: "Requirements",
      },
      {
        label: "Pending payments overview",
        href: "/paymentsOverview",
        jiraUrl: "https://dnb-asa.atlassian.net/browse/RCP-5048",
        confluenceUrl: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/127447407/List+payments",
        confluenceLabel: "Requirements",
      },
      {
        label: "Payment agreements",
        href: "/standingOrders",
        confluenceUrl: "https://dnb-asa.atlassian.net/wiki/spaces/PMDT/pages/127487305/Payment+agreements",
        confluenceLabel: "Requirements",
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
          </div>
          {/* Én tabell per hovedoverskrift. Prototype-knappen i første kolonne,
              Confluence og Jira som lenker med bare siste ledd i URL-en. */}
          {groups.map((g) => (
            <section key={g.title} style={{ width: "100%" }}>
              <H2 size="large" bottom="small">
                {g.title}
              </H2>
              <Table.ScrollView>
                <Table outline>
                  <caption className="dnb-sr-only">{g.title}</caption>
                  {/* Faste kolonnebredder, så kolonnene står likt i alle tabellene. */}
                  <colgroup>
                    <col style={{ width: "50%" }} />
                    <col style={{ width: "22%" }} />
                    <col style={{ width: "28%" }} />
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
                      <Tr key={p.href}>
                        <Td>
                          <Button
                            variant="tertiary"
                            text={p.label}
                            icon={chevron_right}
                            iconPosition="right"
                            href={p.href}
                          />
                        </Td>
                        <Td>
                          {p.confluenceUrl && (
                            <Button
                              variant="tertiary"
                              text={p.confluenceLabel ?? lastSegment(p.confluenceUrl)}
                              icon={launch}
                              iconPosition="right"
                              href={p.confluenceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            />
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

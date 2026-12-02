"use client";

import Theme from "@dnb/eufemia/shared/Theme";
import { Avatar, Breadcrumb, Button } from "@dnb/eufemia/components";
import { H1 } from "@dnb/eufemia/elements";

// Faste oppdrag (standing orders). Foreløpig bare sideskall med tittel,
// samme oppsett som transfer og domesticPayment.
export default function StandingOrders() {
  return (
    <Theme colorScheme="light">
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
          <H1 size="x-large">Faste oppdrag</H1>
        </main>
      </div>
    </Theme>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Flex } from "@dnb/eufemia/components";
import { SubmitIndicator } from "@dnb/eufemia/extensions/forms/Form";
import { Hr } from "@dnb/eufemia/elements";
import { refresh, stop, trash } from "@dnb/eufemia/icons";

/**
 * Knapperaden nederst i betalingsmodalen, delt av EditPaymentForm og
 * EditDomesticPaymentForm. Går over hele modalens bredde (ikke bare 488px-
 * feltene), så «Slett» flukter med «Lukk» oppe til høyre.
 *
 * Ingen av knappene lagrer, stopper eller sletter ennå. Lagre viser spinner
 * like lenge som «Response delay» i Tools-menyen (som «Godkjenn») og kaller så onSave (eller onClose
 * uten den) — siden lukker modalen og viser «Endringen er lagret» i raden; Slett lukker
 * med en gang; Stopp veksler (etter samme «Response delay») bare til «Gjenopprett» og tilbake, slik at modalen blir
 * stående og brukeren ser at betalingen er stoppet. Tilstanden eies av
 * skjemaet, som også viser varselet under mottakeren.
 */
export default function EditPaymentActions({
  onClose,
  onSave,
  saveDelayMs = 0,
  stopped,
  onToggleStop,
  locked = false,
  hideStop = false,
}: {
  onClose: () => void;
  /** Kalles i stedet for onClose når Lagre er ferdig. */
  onSave?: () => void;
  /** Spinnertid på Lagre, fra «Response delay». 0: lagret med en gang. */
  saveDelayMs?: number;
  stopped: boolean;
  onToggleStop: () => void;
  /** Stopp og Slett er ikke tillatt (avdrag på lån). Knappene vises
   *  deaktivert, så det er tydelig at handlingene finnes men er sperret. */
  locked?: boolean;
  /** Skjuler Stopp/Gjenopprett (redigering av faste oppdrag). Slett skyves
   *  da selv helt til høyre. */
  hideStop?: boolean;
}) {
  const [saving, setSaving] = useState(false);
  // Stopp/Gjenopprett venter like lenge som Lagre før tilstanden veksler.
  const [toggling, setToggling] = useState(false);
  const busy = saving || toggling;

  // Modalen kan lukkes (Lukk, Escape) mens Lagre eller Stopp venter. Uten
  // opprydding ville timeren kalt videre på et skjema som allerede er borte.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (saveTimer.current !== null) clearTimeout(saveTimer.current);
      if (toggleTimer.current !== null) clearTimeout(toggleTimer.current);
    },
    [],
  );

  const toggleStop = () => {
    if (saveDelayMs <= 0) {
      onToggleStop();
      return;
    }
    setToggling(true);
    toggleTimer.current = setTimeout(() => {
      toggleTimer.current = null;
      setToggling(false);
      onToggleStop();
    }, saveDelayMs);
  };

  const save = () => {
    const done = onSave ?? onClose;
    if (saveDelayMs <= 0) {
      done();
      return;
    }
    setSaving(true);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      done();
    }, saveDelayMs);
  };

  // Fragment: skillelinjen og knapperaden blir egne elementer i skjemaets
  // flex-kolonne, så de får samme 32px-gap som feltene.
  return (
    <>
      <Hr space={0} />
      <Flex.Horizontal align="center">
        {/* Samme oppsett som «Godkjenn» i TransactionRow: deaktivert mens
            SubmitIndicator går, så den ikke kan trykkes to ganger. */}
        <Button variant="primary" disabled={busy} onClick={save}>
          Lagre
          <SubmitIndicator state={saving ? "pending" : "complete"} />
        </Button>
        {/* Spinner like lenge som «Response delay», som på Lagre. Teksten står
            som barn (ikke `text`) så SubmitIndicator havner etter den. */}
        {!hideStop && (
        <Button
          variant="tertiary"
          icon={stopped ? refresh : stop}
          iconPosition="left"
          disabled={locked || busy}
          // Bare på Stopp — Gjenopprett har ikke fått noen tekst ennå. Ingen
          // tooltip på deaktivert knapp, den kan ikke få hover eller fokus.
          tooltip={stopped || locked || busy ? undefined : "Stopper betalingen til du gjenopptar"}
          onClick={toggleStop}
          // marginLeft: auto skyver Stopp og Slett sammen helt til høyre.
          style={{ marginLeft: "auto" }}
        >
          {stopped ? "Gjenopprett" : "Stopp"}
          <SubmitIndicator state={toggling ? "pending" : "complete"} />
        </Button>
        )}
        {/* status="error" er Eufemias destruktive variant av tertiærknappen. */}
        <Button
          variant="tertiary"
          status="error"
          text="Slett"
          icon={trash}
          iconPosition="left"
          disabled={locked || busy}
          tooltip={locked || busy ? undefined : "Sletter betalingen permanent"}
          onClick={onClose}
          style={hideStop ? { marginLeft: "auto" } : undefined}
        />
      </Flex.Horizontal>
    </>
  );
}

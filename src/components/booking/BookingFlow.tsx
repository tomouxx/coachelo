"use client";

import { useEffect, useRef, useState } from "react";
import type { BookingInput, BookingResponse } from "@/lib/booking/schema";
import type { FamilyView, PricingContext } from "@/lib/catalog/types";
import type { Day } from "@/lib/time/zurich";
import type { CalendarBounds } from "./calendar";
import { Confirmation } from "./Confirmation";
import { fetchSlots, findChoice, postBooking, type ApiFailure, type Slot } from "./requests";
import { StepDay } from "./StepDay";
import { DETAILS_FORM_ID, EMPTY_PERSON, StepDetails, type Person } from "./StepDetails";
import { StepFormula } from "./StepFormula";
import { StepSlot } from "./StepSlot";
import { isSummaryComplete, Summary } from "./Summary";
import { Steps, type Step } from "./Steps";

// Parcours de réservation (specs/04 §5). Les créneaux se chargent depuis les
// gestionnaires d'événement, jamais depuis un effet.

export interface BookingTexts {
  slotNote: string; // booking.slotNote
  requestNote: string; // booking.requestNote
  successTitle: string; // booking.successTitle
  successText: string; // booking.successText
}

export interface BookingFlowProps {
  families: FamilyView[]; // vue publique, formules NONE retirées
  preselectedFormulaId: string | null; // paramètre ?formule=
  calendar: CalendarBounds;
  pricing: PricingContext;
  contactEmail: string; // réglage contact.email
  texts: BookingTexts;
}

const MSG = {
  formulaGone: "Cette formule n'est plus disponible. Choisis-en une autre.",
  noSlot: "Aucun créneau ce jour-là. Choisis une autre date.",
  slotTaken: "Ce créneau vient d'être pris. Choisis-en un autre.",
  slotGone: "Ce créneau n'est plus proposé. Choisis-en un autre.",
  rateLimited: "Trop de demandes depuis cette connexion. Réessaie dans une heure.",
  consent: "Coche cette case pour envoyer ta demande.",
};

function slotCount(n: number): string {
  if (n === 0) return MSG.noSlot;
  return n === 1 ? "1 créneau disponible ce jour-là." : `${n} créneaux disponibles ce jour-là.`;
}

export function BookingFlow(props: BookingFlowProps) {
  const { families, preselectedFormulaId, calendar, pricing, contactEmail, texts } = props;
  const preselected = findChoice(families, preselectedFormulaId);

  const [formulaId, setFormulaId] = useState<string | null>(preselected?.formula.id ?? null);
  const [step, setStep] = useState<Step>(preselected ? (preselected.formula.bookingMode === "SLOT" ? "day" : "details") : "formula");
  const [notice, setNotice] = useState<string | null>(preselectedFormulaId && !preselected ? MSG.formulaGone : null);
  const [day, setDay] = useState<Day | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [startMin, setStartMin] = useState<number | null>(null);
  const [person, setPerson] = useState<Person>(EMPTY_PERSON);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [booking, setBooking] = useState<BookingResponse | null>(null);

  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const slotRequest = useRef(0);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus();
  }, [step]);

  const choice = findChoice(families, formulaId);
  const mode = choice?.formula.bookingMode ?? null;
  const steps: Step[] = mode === "REQUEST" ? ["formula", "details"] : ["formula", "day", "slot", "details"];
  const complete = isSummaryComplete(choice, day, startMin);
  const networkMessage = contactEmail
    ? `L'envoi n'a pas abouti. Réessaie, ou écris à ${contactEmail}.`
    : "L'envoi n'a pas abouti. Réessaie.";

  function goTo(next: Step) {
    moved.current = true;
    setStep(next);
  }

  function resetSchedule() {
    slotRequest.current += 1;
    setDay(null);
    setSlots(null);
    setStartMin(null);
    setAnnouncement("");
    setLoadingSlots(false);
  }

  function formulaGone() {
    setFormulaId(null);
    resetSchedule();
    setNotice(MSG.formulaGone);
    goTo("formula");
  }

  function selectFormula(id: string) {
    if (id === formulaId) return;
    setFormulaId(id);
    setNotice(null);
    setAlert(null);
    resetSchedule();
  }

  async function loadSlots(target: Day, id: string, onLoaded?: (count: number) => void) {
    const request = ++slotRequest.current;
    setLoadingSlots(true);
    const result = await fetchSlots(target, id);
    if (request !== slotRequest.current) return;
    setLoadingSlots(false);
    if (result.ok) {
      setSlots(result.data);
      setAnnouncement(slotCount(result.data.length));
      onLoaded?.(result.data.length);
    } else if (result.error.code === "FormulaNotFound") {
      formulaGone();
    } else {
      setSlots(null);
      setAnnouncement(networkMessage);
    }
  }

  function selectDay(target: Day) {
    if (!formulaId) return;
    setDay(target);
    setStartMin(null);
    setSlots(null);
    setAnnouncement("");
    setAlert(null);
    void loadSlots(target, formulaId);
  }

  function onFailure(error: ApiFailure) {
    if (error.code === "SlotTaken" || error.code === "SlotUnavailable") {
      setAlert(error.code === "SlotTaken" ? MSG.slotTaken : MSG.slotGone);
      setStartMin(null);
      goTo("slot");
      if (day && formulaId) void loadSlots(day, formulaId);
    } else if (error.code === "FormulaNotFound") {
      formulaGone();
    } else if (error.status === 429) {
      setAlert(MSG.rateLimited);
    } else if (error.status === 400 && error.fields && Object.keys(error.fields).length > 0) {
      setErrors(error.fields);
    } else if (error.status >= 400 && error.status < 500 && error.message) {
      setAlert(error.message);
    } else {
      setAlert(networkMessage);
    }
  }

  async function submit() {
    if (!choice || !complete || sending) return;
    if (!person.consent) {
      setErrors({ consent: MSG.consent });
      return;
    }
    const fields = {
      firstName: person.firstName,
      lastName: person.lastName,
      email: person.email,
      phone: person.phone,
      goal: person.goal || undefined,
      message: person.message || undefined,
      consent: true as const,
      website: person.website || undefined,
    };
    const input: BookingInput =
      choice.formula.bookingMode === "SLOT" && day !== null && startMin !== null
        ? { kind: "SLOT", formulaId: choice.formula.id, day, startMin, ...fields }
        : { kind: "REQUEST", formulaId: choice.formula.id, ...fields };

    setSending(true);
    setAlert(null);
    setErrors({});
    const result = await postBooking(input);
    setSending(false);
    if (result.ok) setBooking(result.data);
    else onFailure(result.error);
  }

  function next() {
    setAlert(null);
    const index = steps.indexOf(step);
    if (index >= 0 && index < steps.length - 1) goTo(steps[index + 1]);
  }

  function back() {
    setAlert(null);
    const index = steps.indexOf(step);
    if (index > 0) goTo(steps[index - 1]);
  }

  if (booking) {
    return <Confirmation booking={booking} title={texts.successTitle} text={texts.successText} />;
  }

  const canContinue =
    (step === "formula" && choice !== null) ||
    (step === "day" && !loadingSlots && (slots?.length ?? 0) > 0) ||
    (step === "slot" && startMin !== null);
  const index = steps.indexOf(step);
  const titles: Record<Step, string> = { formula: "Formule", day: "Date", slot: "Créneau", details: "Coordonnées" };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="rounded-card bg-ivory p-6 shadow-card sm:p-8">
        <Steps steps={steps} current={step} labels={titles} />

        <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
          <h2 ref={heading} tabIndex={-1} className="type-h3 text-ink focus:outline-none">
            {index + 1}. {titles[step]}
          </h2>
          {index > 0 && (
            <button type="button" onClick={back} className="type-small text-terracotta-deep underline">
              Étape précédente
            </button>
          )}
        </div>

        {step !== "formula" && choice && (
          <p className="type-small mt-3 text-ink">
            {choice.formula.label}, {choice.offer.name}.{" "}
            <button type="button" onClick={() => goTo("formula")} className="text-terracotta-deep underline">
              Modifier
            </button>
          </p>
        )}

        <div className="mt-6">
          {step === "formula" && (
            <>
              {notice && (
                <p role="alert" className="type-small mb-6 rounded-field bg-nude p-4 text-ink">
                  {notice}
                </p>
              )}
              <StepFormula families={families} pricing={pricing} selectedId={formulaId} onSelect={selectFormula} />
            </>
          )}
          {step === "day" && (
            <StepDay
              bounds={calendar}
              selectedDay={day}
              announcement={announcement}
              loading={loadingSlots}
              onSelect={selectDay}
            />
          )}
          {step === "slot" && day && (
            <StepSlot day={day} slots={slots ?? []} selected={startMin} onSelect={setStartMin} />
          )}
          {step === "details" && (
            <StepDetails
              person={person}
              errors={errors}
              onChange={(patch) => setPerson((p) => ({ ...p, ...patch }))}
              onSubmit={submit}
            />
          )}
        </div>
      </div>

      <div className="lg:sticky lg:top-24">
        <Summary
          choice={choice}
          day={day}
          startMin={startMin}
          pricing={pricing}
          note={mode === "SLOT" ? texts.slotNote : mode === "REQUEST" ? texts.requestNote : ""}
        >
          {alert && (
            <p role="alert" className="type-small mb-4 rounded-field bg-ivory p-3 text-ink">
              {alert}
            </p>
          )}
          {step === "details" ? (
            <button type="submit" form={DETAILS_FORM_ID} disabled={!complete || sending} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? "Envoi en cours…" : "Envoyer ma demande"}
            </button>
          ) : (
            <button type="button" onClick={next} disabled={!canContinue} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50">
              Continuer
            </button>
          )}
        </Summary>
      </div>
    </div>
  );
}

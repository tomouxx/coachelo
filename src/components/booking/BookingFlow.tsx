"use client";

import { useEffect, useRef, useState } from "react";
import { trackGoal } from "@/lib/audience/client";
import type { BookingInput, BookingResponse } from "@/lib/booking/schema";
import type { FamilyView, PricingContext } from "@/lib/catalog/types";
import type { Day } from "@/lib/time/zurich";
import type { CalendarBounds } from "./calendar";
import { SENDING_LABEL } from "@/components/site/form-parts";
import { Confirmation } from "./Confirmation";
import { bookingSteps, failureEffect, initialStep, MSG, networkMessage, slotCount } from "./messages";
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

export function BookingFlow(props: BookingFlowProps) {
  const { families, preselectedFormulaId, calendar, pricing, contactEmail, texts } = props;
  const preselected = findChoice(families, preselectedFormulaId);

  const [formulaId, setFormulaId] = useState<string | null>(preselected?.formula.id ?? null);
  const [step, setStep] = useState<Step>(initialStep(preselected));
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
  const card = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const slotRequest = useRef(0);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    // Sur téléphone, le bouton qui change d'étape est loin sous le titre : on
    // ramène le haut du bloc à l'écran, puis on pose le focus sans redéfiler.
    card.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const choice = findChoice(families, formulaId);
  const mode = choice?.formula.bookingMode ?? null;
  const steps = bookingSteps(mode);
  const complete = isSummaryComplete(choice, day, startMin);
  const network = networkMessage(contactEmail);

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
      setAnnouncement(network);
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
    const effect = failureEffect(error, network);
    switch (effect.kind) {
      case "slot":
        setAlert(effect.alert);
        setStartMin(null);
        goTo("slot");
        if (day && formulaId) void loadSlots(day, formulaId);
        break;
      case "formulaGone":
        formulaGone();
        break;
      case "fields":
        setErrors(effect.fields);
        setAlert(effect.alert);
        break;
      case "alert":
        setAlert(effect.alert);
        break;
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
    if (result.ok) {
      trackGoal("booking");
      setBooking(result.data);
    }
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
  const progress = `Étape ${index + 1} sur ${steps.length} · ${titles[step]}`;

  /** Bouton principal de l'étape, le même dans le récapitulatif et dans la barre des petits écrans. */
  const action = (className: string) =>
    step === "details" ? (
      <button
        type="submit"
        form={DETAILS_FORM_ID}
        disabled={!complete || sending}
        className={`btn-primary disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      >
        {sending ? SENDING_LABEL : "Envoyer ma demande"}
      </button>
    ) : (
      <button
        type="button"
        onClick={next}
        disabled={!canContinue}
        className={`btn-primary disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      >
        Continuer
      </button>
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div ref={card} className="scroll-mt-24 rounded-card bg-ivory p-6 shadow-card sm:p-8">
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
          {/* À partir de 1024 px le récapitulatif reste à l'écran avec son bouton.
              En dessous, la barre d'action ci-dessous le remplace. */}
          <div className="hidden lg:block">{action("w-full")}</div>
        </Summary>
      </div>

      {/* Barre d'action des petits écrans : elle reste en bas de l'écran tant que
          le parcours est visible, pour que « Continuer » ne soit jamais à des
          écrans de la formule choisie. Elle s'arrête avec le parcours. */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-line bg-ivory px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:-mx-8 sm:px-8 lg:hidden">
        <div className="flex items-center gap-4">
          <p className="type-small min-w-0 flex-1 text-ink">
            {choice ? (
              <>
                <span className="block truncate font-medium">{choice.formula.label}</span>
                <span className="block truncate text-ink/80">{progress}</span>
              </>
            ) : (
              "Choisis une formule pour continuer."
            )}
          </p>
          {action("shrink-0")}
        </div>
      </div>
    </div>
  );
}

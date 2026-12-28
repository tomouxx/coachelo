import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  bookingConfirmed,
  bookingNotifyAdmin,
  bookingReceived,
  contactNotifyAdmin,
  subjectLine,
  type BookingMail,
  type ContactMail,
  type MailBrand,
  type MailContent,
} from "@/lib/mail/templates";

const brand: MailBrand = {
  name: "Élodie Duhayon",
  title: "Coach sportive & Nutrition",
  address: "Cugy, Suisse",
  siteUrl: "http://localhost:3000",
};

function booking(over: Partial<BookingMail> = {}): BookingMail {
  return {
    kind: "SLOT",
    offerName: "Bilan complet",
    formulaLabel: "Séance 75 min",
    day: "2027-01-12",
    startMin: 480,
    durationMin: 75,
    priceCents: 12000,
    firstName: "Léa",
    lastName: "Martin",
    email: "lea@exemple.ch",
    phone: "+41 79 000 00 00",
    goal: "Reprendre le sport",
    message: "Ligne 1\nLigne 2",
    ...over,
  };
}

function contact(over: Partial<ContactMail> = {}): ContactMail {
  return {
    firstName: "Léa",
    lastName: "Martin",
    email: "lea@exemple.ch",
    phone: "",
    topic: "Question",
    message: "Bonjour,\nune question.",
    ...over,
  };
}

const builders: [string, (name: string) => MailContent][] = [
  ["bookingReceived SLOT", (n) => bookingReceived(booking({ firstName: n }), brand)],
  ["bookingReceived REQUEST", (n) => bookingReceived(booking({ kind: "REQUEST", firstName: n }), brand)],
  ["bookingNotifyAdmin", (n) => bookingNotifyAdmin(booking({ firstName: n }), brand)],
  ["bookingConfirmed", (n) => bookingConfirmed(booking({ firstName: n }), brand)],
  ["contactNotifyAdmin", (n) => contactNotifyAdmin(contact({ firstName: n }), brand)],
];

describe("modèles d'e-mails", () => {
  for (const [name, build] of builders) {
    describe(name, () => {
      it("échappe un prénom <b>x</b> dans html et le garde tel quel dans text", () => {
        const mail = build("<b>x</b>");
        assert.ok(mail.html.includes("&lt;b&gt;x&lt;/b&gt;"));
        assert.ok(!mail.html.includes("<b>x</b>"));
        assert.ok(mail.text.includes("<b>x</b>"));
      });

      it("échappe un prénom <script>alert(1)</script>", () => {
        const mail = build("<script>alert(1)</script>");
        assert.ok(mail.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
        assert.ok(!mail.html.includes("<script>"));
        assert.ok(mail.text.includes("<script>alert(1)</script>"));
      });

      it("affiche la marque sans intitulé écrit en dur", () => {
        const mail = build("Léa");
        assert.ok(mail.html.includes("Coach sportive &amp; Nutrition"));
        assert.ok(mail.html.includes("Élodie Duhayon"));
        assert.ok(mail.text.includes("Coach sportive & Nutrition"));
        assert.ok(!mail.html.includes("Personal Trainer"));
        assert.ok(!mail.text.includes("Personal Trainer"));
      });

      it("text ne contient aucun chevron de balise", () => {
        assert.doesNotMatch(build("Léa").text, /[<>]/);
      });

      it("objet sur une seule ligne, sans emoji", () => {
        const mail = build("Léa\nMarie");
        assert.doesNotMatch(mail.subject, /[\r\n]/);
        assert.ok(mail.subject.length <= 150);
        assert.doesNotMatch(mail.subject, /\p{Extended_Pictographic}/u);
      });
    });
  }

  it("objets attendus", () => {
    assert.equal(bookingReceived(booking(), brand).subject, "Ta demande de rendez-vous est bien reçue");
    assert.equal(bookingReceived(booking({ kind: "REQUEST" }), brand).subject, "Ta demande est bien reçue");
    assert.equal(bookingNotifyAdmin(booking(), brand).subject, "Nouvelle demande : Léa Martin");
    assert.equal(bookingConfirmed(booking(), brand).subject, "Ton rendez-vous est confirmé");
    assert.equal(bookingConfirmed(booking({ kind: "REQUEST" }), brand).subject, "Ta demande est confirmée");
    assert.equal(contactNotifyAdmin(contact(), brand).subject, "Nouveau message : Léa");
  });

  it("subjectLine remplace les retours à la ligne et coupe à 150 caractères", () => {
    assert.equal(subjectLine("a\nb\r\nc"), "a b c");
    assert.equal(subjectLine("x".repeat(200)).length, 150);
  });

  it("échappe les libellés du catalogue et convertit les sauts de ligne après échappement", () => {
    const mail = bookingNotifyAdmin(
      booking({ offerName: "Bilan <complet>", formulaLabel: 'Séance "75 min"', message: "<i>a</i>\nb" }),
      brand,
    );
    assert.ok(mail.html.includes("Bilan &lt;complet&gt;"));
    assert.ok(mail.html.includes("Séance &quot;75 min&quot;"));
    assert.ok(mail.html.includes("&lt;i&gt;a&lt;/i&gt;<br>b"));
  });

  it("créneau : date longue et heure à Zurich, durée et prix", () => {
    const mail = bookingReceived(booking(), brand);
    assert.ok(mail.text.includes("mardi"));
    assert.ok(mail.text.includes("12 janvier 2027"));
    assert.ok(mail.text.includes("Heure : 08:00"));
    assert.ok(mail.text.includes("Durée : 75 min"));
    assert.ok(mail.text.includes("Prix : 120 CHF"));
  });

  it("demande : ni date ni heure, texte de prix quand priceCents est nul", () => {
    const mail = bookingReceived(
      booking({ kind: "REQUEST", day: null, startMin: null, durationMin: null, priceCents: null, priceText: "Offerte" }),
      brand,
    );
    assert.ok(!mail.text.includes("Heure :"));
    assert.ok(mail.text.includes("Prix : Offerte"));
  });

  it("le message aux administratrices porte le lien vers les réservations", () => {
    const mail = bookingNotifyAdmin(booking(), brand);
    assert.ok(mail.text.includes("http://localhost:3000/admin/reservations"));
    assert.ok(mail.html.includes("http://localhost:3000/admin/reservations"));
  });

  for (const [name, render] of [
    ["bookingReceived", bookingReceived],
    ["bookingNotifyAdmin", bookingNotifyAdmin],
    ["bookingConfirmed", bookingConfirmed],
  ] as const) {
    it(`${name} porte les coordonnées, l'objectif et le message (specs/04 §6)`, () => {
      const mail = render(booking(), brand);
      for (const part of [mail.html, mail.text]) {
        assert.ok(part.includes("+41 79 000 00 00"));
        assert.ok(part.includes("lea@exemple.ch"));
        assert.ok(part.includes("Reprendre le sport"));
        assert.ok(part.includes("Ligne 2"));
      }
    });
  }
});

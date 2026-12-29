import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  activeIndex,
  clamp01,
  easeOut,
  effectiveSpeed,
  enterProgress,
  heroScale,
  parallaxOffset,
  revealedCount,
  round2,
  round4,
  smoothToward,
} from "@/components/motion/math";

// Cas chiffrés de specs/06 §4.6, écart toléré 1e-9.

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} au lieu de ${expected}`);

describe("motion-math", () => {
  it("parallaxOffset", () => {
    close(parallaxOffset(400, 200, 800, 0.15), 15);
    close(parallaxOffset(500, 200, 800, -0.12), -24);
  });

  it("enterProgress", () => {
    close(enterProgress(720, 800), 0);
    close(enterProgress(320, 800), 1);
  });

  it("enterProgress suit une scène d'ouverture qui quitte l'écran", () => {
    // De 0 (haut de la scène en haut de l'écran) à -0,75 hauteur de fenêtre.
    close(enterProgress(0, 800, 0, -0.75), 0);
    close(enterProgress(-300, 800, 0, -0.75), 0.5);
    close(enterProgress(-900, 800, 0, -0.75), 1);
    close(enterProgress(200, 800, 0, -0.75), 0);
  });

  it("easeOut part vite et se pose doucement, plus ou moins selon la puissance", () => {
    close(easeOut(0), 0);
    close(easeOut(0.5), 0.875);
    close(easeOut(1), 1);
    close(easeOut(2), 1);
    close(easeOut(0.5, 1), 0.5);
    close(easeOut(0.5, 2), 0.75);
  });

  it("heroScale", () => {
    close(heroScale(0, 800), 1.15);
    close(heroScale(320, 800), 1.075);
    close(heroScale(2000, 800), 1);
  });

  it("round4 garde un zoom fin", () => {
    close(round4(1.123456), 1.1235);
    close(round4(1), 1);
    // Entre deux valeurs écrites, le bord d'une photo de 1440 px bouge de moins d'un dixième de pixel.
    assert.ok((0.0001 * 1440) / 2 < 0.1);
  });

  it("smoothToward", () => {
    close(smoothToward(0, 100, 0, 110), 0);
    close(smoothToward(0, 100, 110, 110), 100 * (1 - Math.exp(-1)));
    close(smoothToward(100, 0, 110, 110), 100 * Math.exp(-1));
    close(smoothToward(40, 40, 16, 110), 40);
    close(smoothToward(0, 100, 16, 0), 100);
    // Deux images de 8 ms valent une image de 16 ms.
    close(smoothToward(smoothToward(0, 100, 8, 110), 100, 8, 110), smoothToward(0, 100, 16, 110));
  });

  it("activeIndex", () => {
    assert.equal(activeIndex(0.999, 3), 2);
    assert.equal(activeIndex(1, 3), 2);
    assert.equal(activeIndex(0.34, 3), 1);
  });

  it("revealedCount", () => {
    assert.equal(revealedCount(0.5, 18), 9);
  });

  it("effectiveSpeed", () => {
    close(effectiveSpeed(0.12, 390), 0.06);
    close(effectiveSpeed(0.12, 1024), 0.12);
  });

  it("clamp01 et round2", () => {
    assert.equal(clamp01(-1), 0);
    assert.equal(clamp01(2), 1);
    assert.equal(clamp01(0.3), 0.3);
    assert.equal(round2(1.23456), 1.23);
    assert.equal(round2(-24.005), -24);
  });
});

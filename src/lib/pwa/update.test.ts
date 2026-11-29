import { describe, expect, it } from "vitest";
import { canAutoUpdate } from "./update";

describe("aggiornamento automatico PWA", () => {
  it("applica l'aggiornamento quando l'app è a riposo", () => {
    expect(canAutoUpdate({ isTyping: false, hasModal: false })).toBe(true);
  });

  it("non interrompe un campo in compilazione", () => {
    expect(canAutoUpdate({ isTyping: true, hasModal: false })).toBe(false);
  });

  it("non interrompe un dialogo aperto", () => {
    expect(canAutoUpdate({ isTyping: false, hasModal: true })).toBe(false);
  });
});

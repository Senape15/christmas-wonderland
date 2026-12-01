import { describe, expect, it } from "vitest";
import { STORY_MISSIONS, getStoryMission, getStoryMissionChoice } from "./missions";

describe("catalogo missioni narrative", () => {
  it("contiene esattamente una missione per ciascuno dei 24 giorni", () => {
    expect(STORY_MISSIONS).toHaveLength(24);
    expect(STORY_MISSIONS.map((mission) => mission.dayNumber)).toEqual(
      Array.from({ length: 24 }, (_, index) => index + 1)
    );
    for (const mission of STORY_MISSIONS) {
      expect(mission.title.trim()).not.toBe("");
      expect(mission.dialogue.trim()).not.toBe("");
      expect(mission.problem.trim()).not.toBe("");
      expect(mission.choices).toHaveLength(2);
      expect(mission.choices[0].id).not.toBe(mission.choices[1].id);
      expect(mission.choices.every((choice) => choice.label && choice.response)).toBe(true);
    }
  });

  it("riserva la rivelazione del Grinch esclusivamente al giorno 24", () => {
    const earlierDays = STORY_MISSIONS.filter((mission) => mission.dayNumber < 24);
    const earlierText = earlierDays
      .map((mission) => [
        mission.title,
        mission.citizen,
        mission.dialogue,
        mission.problem,
        ...mission.choices.flatMap((choice) => [choice.label, choice.response]),
      ].join(" "))
      .join(" ");
    expect(earlierText.toLocaleLowerCase("it")).not.toContain("grinch");

    const finalMission = getStoryMission(24);
    expect(finalMission).not.toBeNull();
    expect(
      [
        finalMission!.title,
        finalMission!.dialogue,
        finalMission!.problem,
        ...finalMission!.choices.flatMap((choice) => [choice.label, choice.response]),
      ].join(" ").toLocaleLowerCase("it")
    ).toContain("grinch");
  });

  it("non restituisce missioni o scelte inesistenti", () => {
    expect(getStoryMission(0)).toBeNull();
    expect(getStoryMission(25)).toBeNull();
    expect(getStoryMissionChoice(1, "not-a-choice")).toBeNull();
  });
});

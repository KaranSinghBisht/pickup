import { describe, expect, it } from "vitest";
import { otherTime } from "../src/policy/plan.ts";

describe("the owner's time, however it's worded", () => {
  it.each([
    ["Thursday at 4:30 PM", "half past four"],
    ["Thursday at 4:30 PM", "It's four thirty on Thursday"],
    ["Thursday at 4:45 PM", "At a quarter to five"],
    ["Thursday at 12:00 PM", "Thursday at noon"],
    ["Saturday, January 2 at 4:00 PM", "The 2nd of January, at 4"],
    ["jueves a las 4:30 p.m.", "A las cuatro y media"],
    ["jueves a las 4:45 p.m.", "A las cinco menos cuarto"],
    ["jueves a las 4:00 p.m.", "Son las 16:00 del jueves"],
    ["गुरुवार शाम 4:30 बजे", "शाम साढ़े चार बजे"],
    ["गुरुवार शाम 4:45 बजे", "पौने पाँच बजे"],
    ["Thursday at 4:00 PM", "There are two taps and one sink"],
    ["Thursday at 4:00 PM", "The visit is $89 and takes 2 people"],
    ["jueves a las 4:00 p.m.", "Las dos cosas están anotadas"],
  ])("%s allows: %s", (planned, sentence) => expect(otherTime(sentence, planned)).toBeNull());

  it.each([
    ["Thursday at 4:30 PM", "At four"],
    ["Thursday at 4:30 PM", "At 4:00 PM"],
    ["Thursday at 4:00 PM", "At 4 in the morning"],
    ["Thursday at 4:00 PM", "At half past four"],
    ["Thursday at 4:00 PM", "At noon"],
    ["Thursday at 4:00 PM", "Tomorrow at 4"],
    ["Saturday, January 2 at 4:00 PM", "January 4 at 4 PM"],
    ["Saturday, January 2 at 4:00 PM", "On the 5th"],
    ["Saturday, January 2 at 4:00 PM", "Saturday, January 2 at 4:00 PM or 2 PM"],
    ["sábado, 2 de enero a las 4:00 p.m.", "El 4 de enero"],
    ["jueves a las 4:00 p.m.", "A las cuatro y media"],
    ["jueves a las 4:00 p.m.", "A las 4 de la mañana"],
    ["शनिवार, 2 जनवरी शाम 4 बजे", "4 जनवरी को"],
    ["गुरुवार शाम 4 बजे", "साढ़े चार बजे"],
    ["गुरुवार शाम 4 बजे", "सुबह 4 बजे"],
  ])("%s stops: %s", (planned, sentence) => expect(otherTime(sentence, planned)).not.toBeNull());
});

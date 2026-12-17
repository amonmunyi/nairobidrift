import { describe, expect, it } from "vitest";
import { eloChange, resultFor, average, type Match } from "../src/domain";
const match=(homeScore:number,awayScore:number,userSide:"home"|"away"="home")=>({homeScore,awayScore,userSide}) as Match;
describe("match calculations",()=>{
 it("calculates result from the player's selected side",()=>{expect(resultFor(match(2,1))).toBe("W");expect(resultFor(match(0,2,"away"))).toBe("W");expect(resultFor(match(1,1))).toBe("D");expect(resultFor(match(0,1))).toBe("L");});
 it("starts evenly matched players with a 16 point win change",()=>{expect(eloChange(1000,1000,1)).toBe(16);expect(eloChange(1000,1000,0)).toBe(-16);expect(eloChange(1000,1000,.5)).toBe(0);});
 it("rewards an underdog more for beating a stronger opponent",()=>{expect(eloChange(1000,1400,1)).toBeGreaterThan(16);});
 it("averages only supplied values",()=>{expect(average([60,80])).toBe(70);expect(average([])).toBe(0);});
});

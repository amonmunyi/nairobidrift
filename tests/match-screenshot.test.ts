import { describe, expect, it } from "vitest";
import { parseScreenshotWords } from "../src/matchScreenshot";

const word=(text:string,x:number,y:number,confidence=95)=>({text,confidence,bbox:{x0:x-12,y0:y-6,x1:x+12,y1:y+6}});
describe("EA FC screenshot statistics extraction",()=>{
  it("assigns central table values to left and right teams independently",()=>{
    const words=[
      word("Possession",500,100),word("41",350,100),word("59",700,100),
      word("Shots",500,130),word("8",350,130),word("14",700,130),
      word("Expected",475,160),word("Goals",525,160),word("2.93",350,160),word("5.35",700,160),
      word("Passes",500,190),word("118",350,190),word("147",700,190),
    ];
    const result=parseScreenshotWords(words,1000,500);
    expect(result.homeStats.possession).toBe(41);
    expect(result.awayStats.possession).toBe(59);
    expect(result.homeStats.shots).toBe(8);
    expect(result.awayStats.shots).toBe(14);
    expect(result.homeStats.xg).toBe(2.93);
    expect(result.awayStats.xg).toBe(5.35);
    expect(result.homeStats.passes).toBe(118);
    expect(result.awayStats.passes).toBe(147);
  });
  it("reads percentage indicators independently for both teams",()=>{
    const words=[
      word("91%",220,220),word("DRIBBLE",220,250),word("SUCCESS",260,250),word("RATE",300,250),
      word("85%",780,220),word("DRIBBLE",700,250),word("SUCCESS",740,250),word("RATE",780,250)
    ];
    const result=parseScreenshotWords(words,1000,500);
    expect(result.homeStats.dribbleSuccess).toBe(91);
    expect(result.awayStats.dribbleSuccess).toBe(85);
  });
  it("does not invent a missing team value",()=>{
    const result=parseScreenshotWords([word("Shots",500,100),word("8",350,100)],1000,500);
    expect(result.homeStats.shots).toBeUndefined();
    expect(result.awayStats.shots).toBeUndefined();
    expect(result.uncertain).toContain("shots");
  });
});

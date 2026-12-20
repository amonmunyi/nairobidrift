import { describe, expect, it } from "vitest";
import { parseScreenshotWords } from "../src/matchScreenshot";
const word=(text:string,x:number,y:number,confidence=95)=>({text,confidence,bbox:{x0:x-12,y0:y-6,x1:x+12,y1:y+6}});
describe("EA FC screenshot extraction",()=>{
 it("pairs central statistics for home and away",()=>{
  const words=[word("Possession",500,100),word("41%",350,100),word("59%",700,100),word("Shots",500,130),word("8",350,130),word("14",700,130),word("Expected",475,160),word("Goals",525,160),word("2.93",350,160),word("5.35",700,160),word("Passes",500,190),word("118",350,190),word("147",700,190)];
  const r=parseScreenshotWords(words,1000,500);
  expect(r.homeStats.possession).toBe(41);expect(r.awayStats.possession).toBe(59);
  expect(r.homeStats.shots).toBe(8);expect(r.awayStats.shots).toBe(14);
  expect(r.homeStats.xg).toBe(2.93);expect(r.awayStats.xg).toBe(5.35);
  expect(r.homeStats.passes).toBe(118);expect(r.awayStats.passes).toBe(147);
 });
 it("does not let values from adjacent rows shift a label onto the wrong stat",()=>{
  const words=[
   word("Possession",500,100),word("41%",350,100),word("59%",700,100),
   word("Shots",500,130),word("8",350,130),word("14",700,130),
   word("Passes",500,160),word("118",350,160),word("147",700,160)
  ];
  const r=parseScreenshotWords(words,1000,500);
  expect(r.homeStats.possession).toBe(41);expect(r.awayStats.possession).toBe(59);
  expect(r.homeStats.shots).toBe(8);expect(r.awayStats.shots).toBe(14);
  expect(r.homeStats.passes).toBe(118);expect(r.awayStats.passes).toBe(147);
 });
 it("recognises percentage indicators with labels split across words",()=>{
  const words=[word("91%",220,220),word("DRIBBLE",220,250),word("SUCCESS",260,250),word("RATE",300,250),word("85%",780,220),word("DRIBBLE",700,250),word("SUCCESS",740,250),word("RATE",780,250)];
  const r=parseScreenshotWords(words,1000,500);expect(r.homeStats.dribbleSuccess).toBe(91);expect(r.awayStats.dribbleSuccess).toBe(85);
 });
 it("keeps incomplete pairs unset",()=>{
  const r=parseScreenshotWords([word("Shots",500,100),word("8",350,100)],1000,500);
  expect(r.homeStats.shots).toBeUndefined();expect(r.awayStats.shots).toBeUndefined();expect(r.uncertain).toContain("shots");
 });
 it("ignores low-confidence text",()=>{
  const r=parseScreenshotWords([word("Shots",500,100,10),word("8",350,100),word("14",700,100)],1000,500);
  expect(r.homeStats.shots).toBeUndefined();expect(r.recognized).toBe(0);
 });
});

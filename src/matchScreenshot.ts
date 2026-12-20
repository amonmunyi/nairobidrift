import type { Stats } from "./domain";

type OCRWord={text:string;confidence:number;bbox:{x0:number;y0:number;x1:number;y1:number}};
type OCRData={words?:OCRWord[];text?:string};
export type ScreenshotReadResult={homeStats:Stats;awayStats:Stats;recognized:number;uncertain:string[]};

const labels:{key:keyof Stats;names:string[];decimal?:boolean}[]=[
 {key:"possession",names:["possession"]},{key:"ballRecoveryTime",names:["ball recovery time"]},
 {key:"shots",names:["shots"]},{key:"xg",names:["expected goals","expected goal"],decimal:true},
 {key:"passes",names:["passes"]},{key:"tackles",names:["tackles"]},{key:"tacklesWon",names:["tackles won"]},
 {key:"interceptions",names:["interceptions"]},{key:"saves",names:["saves"]},
 {key:"fouls",names:["fouls committed","fouls"]},{key:"offsides",names:["offsides"]},
 {key:"corners",names:["corners"]},{key:"freeKicks",names:["free kicks"]},
 {key:"penaltyKicks",names:["penalty kicks"]},{key:"yellowCards",names:["yellow cards"]}
];
const sideLabels:{key:keyof Stats;names:string[]}[]=[
 {key:"dribbleSuccess",names:["dribble success rate","dribble success"]},
 {key:"shotAccuracy",names:["shot accuracy"]},{key:"passAccuracy",names:["pass accuracy"]}
];
const center=(w:OCRWord)=>({x:(w.bbox.x0+w.bbox.x1)/2,y:(w.bbox.y0+w.bbox.y1)/2});
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9.%]/g,"");
function numberOf(w:OCRWord,decimal=false):number|undefined{
 const m=w.text.replace(/,/g,"").match(/\d+(?:\.\d+)?/);if(!m)return;
 const n=Number(m[0]);return Number.isFinite(n)&&n>=0&&n<10000&&(!decimal||m[0].includes("."))?n:undefined;
}
function clusterRows(words:OCRWord[],height:number):OCRWord[][]{
 const rows:OCRWord[][]=[];
 for(const w of [...words].sort((a,b)=>center(a).y-center(b).y)){
  const y=center(w).y,last=rows[rows.length-1];
  const lastY=last?last.reduce((sum,item)=>sum+center(item).y,0)/last.length:0;
  if(last&&Math.abs(lastY-y)<Math.max(10,height*.018))last.push(w);else rows.push([w]);
 }
 return rows;
}
function findLabel(rows:OCRWord[][],names:string[]){
 // Numeric stat values must never participate in label matching. Previously, flattening
 // three adjacent rows let values such as 41 and 8 shift the label's Y coordinate,
 // causing the possession value to be reused for the shots row.
 for(let i=0;i<rows.length;i++)for(let span=1;span<=3&&i+span<=rows.length;span++){
  const group=rows.slice(i,i+span).flat()
   .filter(w=>!/^\\s*\\d+(?:[.,]\\d+)?%?\\s*$/.test(w.text))
   .sort((a,b)=>center(a).x-center(b).x);
  const text=group.map(w=>normalize(w.text)).join("");
  if(names.some(n=>text.includes(normalize(n)))){
   const matched=group.filter(w=>names.some(n=>normalize(n).includes(normalize(w.text))||normalize(w.text).includes(normalize(n))));
   const labelWords=matched.length?matched:group;
   return {words:labelWords,y:labelWords.reduce((s,w)=>s+center(w).y,0)/labelWords.length};
  }
 }
}
export function parseScreenshotWords(input:OCRWord[],width:number,height:number):ScreenshotReadResult{
 const words=input.filter(w=>w.confidence>=18&&w.text.trim()),rows=clusterRows(words,height);
 const homeStats:Stats={},awayStats:Stats={},uncertain:string[]=[];let recognized=0;
 for(const item of labels){
  const label=findLabel(rows,item.names);if(!label)continue;
  const candidates=words.map(w=>({point:center(w),value:numberOf(w,item.decimal),word:w})).filter(x=>x.value!==undefined&&Math.abs(x.point.y-label.y)<height*.055);
  const left=candidates.filter(x=>x.point.x<width*.48).sort((a,b)=>Math.abs(a.point.y-label.y)-Math.abs(b.point.y-label.y)||b.point.x-a.point.x)[0];
  const right=candidates.filter(x=>x.point.x>width*.52).sort((a,b)=>Math.abs(a.point.y-label.y)-Math.abs(b.point.y-label.y)||a.point.x-b.point.x)[0];
  if(left?.value!==undefined&&right?.value!==undefined){homeStats[item.key]=left.value;awayStats[item.key]=right.value;recognized++;}
  else uncertain.push(item.key);
 }
 for(const item of sideLabels){
  const label=findLabel(rows,item.names);if(!label)continue;
  const candidates=words.map(w=>({point:center(w),value:numberOf(w),word:w})).filter(x=>x.value!==undefined&&Math.abs(x.point.y-label.y)<height*.18);
  const left=candidates.filter(x=>x.point.x<width*.48).sort((a,b)=>Math.abs(a.point.y-label.y)-Math.abs(b.point.y-label.y))[0];
  const right=candidates.filter(x=>x.point.x>width*.52).sort((a,b)=>Math.abs(a.point.y-label.y)-Math.abs(b.point.y-label.y))[0];
  if(left?.value!==undefined&&right?.value!==undefined){homeStats[item.key]=left.value;awayStats[item.key]=right.value;recognized++;}
  else uncertain.push(item.key);
 }
 return {homeStats,awayStats,recognized,uncertain:[...new Set(uncertain)]};
}
function canvasFor(file:File,mode:"contrast"|"threshold"):Promise<HTMLCanvasElement>{
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{URL.revokeObjectURL(url);const scale=Math.min(3.5,Math.max(1.5,2200/Math.max(img.naturalWidth,img.naturalHeight)));const canvas=document.createElement("canvas");canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);const ctx=canvas.getContext("2d");if(!ctx){reject(new Error("Image processing is unavailable."));return;}
   ctx.drawImage(img,0,0,canvas.width,canvas.height);const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
   for(let i=0;i<frame.data.length;i+=4){const gray=.299*frame.data[i]+.587*frame.data[i+1]+.114*frame.data[i+2];const value=mode==="threshold"?(gray>155?255:0):Math.max(0,Math.min(255,(gray-112)*1.65+128));frame.data[i]=frame.data[i+1]=frame.data[i+2]=value;}
   ctx.putImageData(frame,0,0);resolve(canvas);
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not load this image."));};img.src=url;
 });
}
async function createLocalOcrWorker(){
 const {createWorker}=await import("tesseract.js");
 return createWorker("eng",1,{workerPath:"/ocr/worker.min.js",langPath:"/ocr/lang",corePath:"/ocr/core",cacheMethod:"write"});
}
export async function prepareMatchScreenshotOcr():Promise<void>{
 const worker=await createLocalOcrWorker();
 await worker.terminate();
}
export async function readMatchScreenshot(file:File):Promise<ScreenshotReadResult>{
 const worker=await createLocalOcrWorker();
 try{
  let best:ScreenshotReadResult={homeStats:{},awayStats:{},recognized:0,uncertain:[]};
  for(const mode of ["contrast","threshold"] as const){
   const canvas=await canvasFor(file,mode),{data}=await worker.recognize(canvas) as {data:OCRData};
   const result=parseScreenshotWords(data.words??[],canvas.width,canvas.height);
   if(result.recognized>best.recognized)best=result;
   if(best.recognized===labels.length+sideLabels.length)break;
  }
  return best;
 }finally{await worker.terminate();}
}

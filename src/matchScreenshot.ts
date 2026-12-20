import type { Stats } from "./domain";

type OCRWord = { text: string; confidence: number; bbox: { x0:number; y0:number; x1:number; y1:number } };
type OCRResult = { words?: OCRWord[]; text?: string };
export type ScreenshotReadResult = { homeStats: Stats; awayStats: Stats; recognized: number; uncertain: string[] };

const centralLabels: { key:keyof Stats; aliases:string[]; decimal?:boolean }[] = [
  {key:"possession",aliases:["possession"]},
  {key:"ballRecoveryTime",aliases:["ball recovery time"]},
  {key:"shots",aliases:["shots"]},
  {key:"xg",aliases:["expected goals"],decimal:true},
  {key:"passes",aliases:["passes"]},
  {key:"tackles",aliases:["tackles"]},
  {key:"tacklesWon",aliases:["tackles won"]},
  {key:"interceptions",aliases:["interceptions"]},
  {key:"saves",aliases:["saves"]},
  {key:"fouls",aliases:["fouls committed","fouls"]},
  {key:"offsides",aliases:["offsides"]},
  {key:"corners",aliases:["corners"]},
  {key:"freeKicks",aliases:["free kicks"]},
  {key:"penaltyKicks",aliases:["penalty kicks"]},
  {key:"yellowCards",aliases:["yellow cards"]},
];
const sideLabels: {key:keyof Stats; aliases:string[]}[] = [
  {key:"dribbleSuccess",aliases:["dribble success rate"]},
  {key:"shotAccuracy",aliases:["shot accuracy"]},
  {key:"passAccuracy",aliases:["pass accuracy"]},
];
const center=(w:OCRWord)=>({x:(w.bbox.x0+w.bbox.x1)/2,y:(w.bbox.y0+w.bbox.y1)/2});
const clean=(s:string)=>s.toLowerCase().replace(/[^a-z0-9.% ]/g," ").replace(/\s+/g," ").trim();
function numeric(w:OCRWord, decimal=false):number|undefined{
  const raw=w.text.replace(/,/g,"").match(/\d+(?:\.\d+)?/);
  if(!raw)return undefined;
  const n=Number(raw[0]);
  return Number.isFinite(n)&&n>=0&&n<10000&&(!decimal||raw[0].includes("."))?n:undefined;
}
function clusterRows(words:OCRWord[],height:number):OCRWord[][]{
  const rows:OCRWord[][]=[];
  for(const word of [...words].sort((a,b)=>center(a).y-center(b).y)){
    const y=center(word).y, last=rows[rows.length-1];
    if(last&&Math.abs(center(last[0]).y-y)<=Math.max(9,height*.018))last.push(word);
    else rows.push([word]);
  }
  return rows;
}
function setPair(home:Stats,away:Stats,key:keyof Stats,left:number|undefined,right:number|undefined){
  if(left!==undefined)home[key]=left;
  if(right!==undefined)away[key]=right;
}
export function parseScreenshotWords(words:OCRWord[],width:number,height:number):ScreenshotReadResult{
  const homeStats:Stats={},awayStats:Stats={},uncertain:string[]=[];
  const rows=clusterRows(words.filter(w=>w.confidence>=28&&w.text.trim()),height);
  let recognized=0;
  for(const row of rows){
    const line=clean(row.map(w=>w.text).join(" "));
    const label=centralLabels.find(item=>item.aliases.some(alias=>line.includes(alias)));
    if(!label)continue;
    const labelWords=row.filter(w=>label.aliases.some(alias=>clean(w.text).includes(alias)));
    const labelX=labelWords.length?labelWords.reduce((n,w)=>n+center(w).x,0)/labelWords.length:width/2;
    const values=row.map(w=>({word:w,x:center(w).x,value:numeric(w,label.decimal)})).filter(v=>v.value!==undefined);
    const left=values.filter(v=>v.x<labelX).sort((a,b)=>b.x-a.x)[0]?.value;
    const right=values.filter(v=>v.x>labelX).sort((a,b)=>a.x-b.x)[0]?.value;
    if(left===undefined||right===undefined){uncertain.push(label.key);continue;}
    setPair(homeStats,awayStats,label.key,left,right);recognized++;
  }
  for(const metric of sideLabels){
    for(const side of ["home","away"] as const){
      const labelRow=rows.find(row=>metric.aliases.some(alias=>clean(row.map(w=>w.text).join(" ")).includes(alias))&&row.reduce((n,w)=>n+center(w).x,0)/row.length<(side==="home"?width*.5:width)&&row.reduce((n,w)=>n+center(w).x,0)/row.length>=(side==="home"?0:width*.5));
      if(!labelRow)continue;
      const p={x:labelRow.reduce((n,w)=>n+center(w).x,0)/labelRow.length,y:labelRow.reduce((n,w)=>n+center(w).y,0)/labelRow.length};
      const candidates=words.map(w=>({w,p:center(w),v:numeric(w)})).filter(v=>v.v!==undefined&&v.w.text.includes("%")&&(side==="home"?v.p.x<width*.5:v.p.x>=width*.5)&&Math.abs(v.p.y-p.y)<height*.2);
      const nearest=candidates.sort((a,b)=>Math.hypot(a.p.x-p.x,a.p.y-p.y)-Math.hypot(b.p.x-p.x,b.p.y-p.y))[0];
      if(nearest&&nearest.v!==undefined){(side==="home"?homeStats:awayStats)[metric.key]=nearest.v;recognized++;}
    }
  }
  return {homeStats,awayStats,recognized,uncertain:[...new Set(uncertain)]};
}
function prepareImage(file:File):Promise<HTMLCanvasElement>{
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);const scale=Math.min(3,Math.max(1.5,1800/Math.max(img.naturalWidth,img.naturalHeight)));const canvas=document.createElement("canvas");canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);const ctx=canvas.getContext("2d");if(!ctx){reject(new Error("Image processing is unavailable."));return;}ctx.drawImage(img,0,0,canvas.width,canvas.height);const frame=ctx.getImageData(0,0,canvas.width,canvas.height);for(let i=0;i<frame.data.length;i+=4){const gray=.299*frame.data[i]+.587*frame.data[i+1]+.114*frame.data[i+2];const contrast=Math.max(0,Math.min(255,(gray-118)*1.45+128));frame.data[i]=frame.data[i+1]=frame.data[i+2]=contrast;}ctx.putImageData(frame,0,0);resolve(canvas);};
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not load this image."));};img.src=url;
  });
}
export async function readMatchScreenshot(file:File):Promise<ScreenshotReadResult>{
  const canvas=await prepareImage(file);
  const {createWorker}=await import("tesseract.js");
  const worker=await createWorker("eng");
  try{const {data}=await worker.recognize(canvas) as {data:OCRResult};return parseScreenshotWords(data.words??[],canvas.width,canvas.height);}
  finally{await worker.terminate();}
}

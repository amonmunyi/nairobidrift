import type { Stats } from "./domain";

type OCRWord={text:string;confidence:number;bbox:{x0:number;y0:number;x1:number;y1:number}};
type OCRResult={words?:OCRWord[];text?:string};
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
const pos=(w:OCRWord)=>({x:(w.bbox.x0+w.bbox.x1)/2,y:(w.bbox.y0+w.bbox.y1)/2});
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9.%]/g,"");
function value(w:OCRWord,decimal=false):number|undefined{
 const m=w.text.replace(/,/g,"").match(/\d+(?:\.\d+)?/);if(!m)return;
 const n=Number(m[0]);return n>=0&&n<10000&&(!decimal||m[0].includes("."))?n:undefined;
}
function rowsOf(words:OCRWord[],height:number):OCRWord[][]{
 const rows:OCRWord[][]=[];
 for(const w of [...words].sort((a,b)=>pos(a).y-pos(b).y)){
  const last=rows[rows.length-1];
  if(last&&Math.abs(pos(last[0]).y-pos(w).y)<Math.max(12,height*.032))last.push(w);else rows.push([w]);
 }
 return rows;
}
function setPair(h:Stats,a:Stats,k:keyof Stats,l:number,r:number){h[k]=l;a[k]=r;}
export function parseScreenshotWords(input:OCRWord[],width:number,height:number):ScreenshotReadResult{
 const words=input.filter(w=>w.confidence>=18&&w.text.trim()),rows=rowsOf(words,height);
 const homeStats:Stats={},awayStats:Stats={},uncertain:string[]=[];let recognized=0;
 const findLabel=(names:string[])=>{
  for(let i=0;i<rows.length;i++){
   for(let span=1;span<=3&&i+span<=rows.length;span++){
    const group=rows.slice(i,i+span).flat().sort((a,b)=>pos(a).x-pos(b).x);
    const text=group.map(w=>norm(w.text)).join("");
    if(names.some(n=>text.includes(norm(n))))return {group,y:group.reduce((s,w)=>s+pos(w).y,0)/group.length};
   }
  }
 };
 for(const item of labels){
  const found=findLabel(item.names);if(!found)continue;
  const nearby=words.map(w=>({w,p:pos(w),n:value(w,item.decimal)})).filter(x=>x.n!==undefined&&Math.abs(x.p.y-found.y)<height*.065);
  const left=nearby.filter(x=>x.p.x<width*.48).sort((a,b)=>Math.abs(a.p.y-found.y)-Math.abs(b.p.y-found.y)||b.p.x-a.p.x)[0];
  const right=nearby.filter(x=>x.p.x>=width*.52).sort((a,b)=>Math.abs(a.p.y-found.y)-Math.abs(b.p.y-found.y)||a.p.x-b.p.x)[0];
  if(left?.n!==undefined&&right?.n!==undefined){setPair(homeStats,awayStats,item.key,left.n,right.n);recognized++;}
  else uncertain.push(item.key);
 }
 for(const item of sideLabels){
  const found=findLabel(item.names);if(!found)continue;
  const nearby=words.map(w=>({p:pos(w),n:value(w)})).filter(x=>x.n!==undefined&&Math.abs(x.p.y-found.y)<height*.16);
  const left=nearby.filter(x=>x.p.x<width*.48).sort((a,b)=>Math.abs(a.p.y-found.y)-Math.abs(b.p.y-found.y))[0];
  const right=nearby.filter(x=>x.p.x>=width*.52).sort((a,b)=>Math.abs(a.p.y-found.y)-Math.abs(b.p.y-found.y))[0];
  if(left?.n!==undefined&&right?.n!==undefined){homeStats[item.key]=left.n;awayStats[item.key]=right.n;recognized++;}
  else uncertain.push(item.key);
 }
 return {homeStats,awayStats,recognized,uncertain:[...new Set(uncertain)]};
}
function prepareImage(file:File):Promise<HTMLCanvasElement>{
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{URL.revokeObjectURL(url);const scale=Math.min(4,Math.max(2,2200/Math.max(img.naturalWidth,img.naturalHeight)));const canvas=document.createElement("canvas");canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);const ctx=canvas.getContext("2d");if(!ctx){reject(new Error("Image processing is unavailable."));return;}
   ctx.drawImage(img,0,0,canvas.width,canvas.height);const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
   for(let i=0;i<frame.data.length;i+=4){const g=.299*frame.data[i]+.587*frame.data[i+1]+.114*frame.data[i+2];const v=Math.max(0,Math.min(255,(g-112)*1.65+128));frame.data[i]=frame.data[i+1]=frame.data[i+2]=v;}
   ctx.putImageData(frame,0,0);resolve(canvas);
  };img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not load this image."));};img.src=url;
 });
}
export async function readMatchScreenshot(file:File):Promise<ScreenshotReadResult>{
 const canvas=await prepareImage(file);const {createWorker}=await import("tesseract.js");const worker=await createWorker("eng");
 try{const {data}=await worker.recognize(canvas) as {data:OCRResult};return parseScreenshotWords(data.words??[],canvas.width,canvas.height);}
 finally{await worker.terminate();}
}

import { cp, mkdir, access, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root=process.cwd();
const publicOcr=resolve(root,"public/ocr");
const workerSource=resolve(root,"node_modules/tesseract.js/dist/worker.min.js");
const coreSource=resolve(root,"node_modules/tesseract.js-core");
const coreTarget=resolve(publicOcr,"core");
const languageTarget=resolve(publicOcr,"lang/eng.traineddata.gz");

await mkdir(publicOcr,{recursive:true});
await mkdir(resolve(publicOcr,"lang"),{recursive:true});
await access(workerSource,constants.R_OK);
await access(coreSource,constants.R_OK);
await cp(workerSource,resolve(publicOcr,"worker.min.js"));
await cp(coreSource,coreTarget,{recursive:true,force:true});

if(!(await import("node:fs/promises")).stat(languageTarget).then(()=>true).catch(()=>false)){
  const response=await fetch("https://tessdata.projectnaptha.com/4.0.0/eng.traineddata.gz");
  if(!response.ok) throw new Error(`Could not download English OCR data: HTTP ${response.status}`);
  await writeFile(languageTarget,Buffer.from(await response.arrayBuffer()));
}
console.log("Prepared local Tesseract worker, WASM core and English language data.");

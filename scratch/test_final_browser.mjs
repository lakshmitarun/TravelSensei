import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const { build } = await import(process.env.ESBUILD_MODULE || "esbuild");
const artifactDir = "scratch/audit-results";
await mkdir(artifactDir, { recursive: true });
const fixtureEntry = `
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import WeatherCard from './components/weather/WeatherCard';
import ItineraryDay from './components/trips/ItineraryDay';
function Fixture(){
 const [activities,setActivities]=useState([
  {time:'09:00',activity:'Heritage museum visit',description:'A walking tour with time for breaks.',completed:false},
  {time:'14:00',activity:'Peaceful garden walk',description:'An afternoon in the city gardens.',completed:false}
 ]);
 return <main className="max-w-[960px] mx-auto p-4 flex flex-col gap-4">
 <WeatherCard latitude={19.076} longitude={72.8777} locationName="Mumbai" startDate="2026-12-24" endDate="2026-12-28"/>
 <ItineraryDay destinationName="Mumbai" itinerary={{id:'fixture',trip_id:'fixture',day_number:1,schedule_data:{title:'Explore Mumbai',activities}}}
 onToggleActivity={index=>setActivities(old=>old.map((a,i)=>i===index?{...a,completed:!a.completed}:a))}
 onToggleDay={()=>setActivities(old=>old.map(a=>({...a,completed:!old.every(v=>v.completed)})))}/>
 </main>
}
createRoot(document.getElementById('root')).render(<Fixture/>);`;
const bundle = await build({ stdin: { contents: fixtureEntry, resolveDir: process.cwd(), loader: "jsx" }, bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' } });
const css = (await Promise.all((await readdir(".next/static/css")).filter(f=>f.endsWith('.css')).map(f=>readFile(`.next/static/css/${f}`,"utf8")))).join("\n");
const daily = Array.from({length:16},(_,i)=>({date:new Date(Date.UTC(2026,11,23+i)).toISOString().slice(0,10),temperatureMax:28,temperatureMin:18,weatherCode:[0,66,95,3,80,45,51][i%7],precipitationProbability:30}));
const weather = {success:true,data:{location:{latitude:19.076,longitude:72.8777},timezone:'Asia/Kolkata',current:{temperature:24,apparentTemperature:25,weatherCode:0,windSpeed:10,precipitation:0},daily,units:{temperature:'°C',windSpeed:'km/h',precipitation:'mm'}}};
const server = createServer((request,response)=>{
 if(request.url==='/bundle.js'){response.setHeader('Content-Type','text/javascript');response.end(bundle.outputFiles[0].text);}
 else if(request.url==='/styles.css'){response.setHeader('Content-Type','text/css');response.end(css);}
 else if(request.url.startsWith('/api/weather')){response.setHeader('Content-Type','application/json');response.end(JSON.stringify(weather));}
 else if(request.url.startsWith('/api/photos')){response.setHeader('Content-Type','application/json');response.end(JSON.stringify({success:true,data:{photos:[],page:1,perPage:1,totalResults:0}}));}
 else {response.setHeader('Content-Type','text/html');response.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined"></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>');}
});
await new Promise(resolve=>server.listen(3100,'127.0.0.1',resolve));
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
const records=[];
try {
 for(const width of (process.env.AUDIT_SKIP_COMPONENTS ? [] : [320,360,390,768,1440])){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:3100');
  await page.locator('#current-weather-condition').waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Fixture overflow at ${width}px`);
  const forecast=page.locator('#weather-forecast-container');
  if(width<768){
   const track=forecast.getByLabel('Paginated mobile weather forecast');
   for(let index=0;index<4;index++){
    await forecast.getByRole('button',{name:`Forecast page ${index+1} of 4`,exact:true}).click();
    await page.waitForFunction(({index})=>{const t=document.querySelector('#weather-forecast-container [aria-label="Paginated mobile weather forecast"]');return Math.abs(t.scrollLeft-index*t.clientWidth)<2;},{index});
    const visible=await track.evaluate(t=>{const r=t.getBoundingClientRect();return [...t.children].flatMap(p=>[...p.children]).filter(c=>{const a=c.getBoundingClientRect();return a.right>r.left+1&&a.left<r.right-1;}).map(c=>{const a=c.getBoundingClientRect();return a.left>=r.left-1&&a.right<=r.right+1;});});
    assert.equal(visible.length,index===3?1:2);assert.ok(visible.every(Boolean),'No partial weather card at page edges');
   }
  } else assert.equal(await forecast.locator('[id^="forecast-day-"]:visible').count(),7);
  await page.getByRole('button',{name:'Hide Forecast',exact:true}).click();
  assert.equal(await forecast.count(),0);
  await page.getByRole('button',{name:'Expand Forecast',exact:true}).click();
  await page.getByRole('button',{name:'Mark Complete',exact:true}).first().click();
  await page.getByText('1 of 2 Completed',{exact:true}).waitFor();
  await page.getByTitle('Mark entire day complete',{exact:true}).click();
  await page.getByText('2 of 2 Completed',{exact:true}).waitFor();
  await page.getByTitle('Mark day as incomplete',{exact:true}).click();
  await page.getByText('0 of 2 Completed',{exact:true}).waitFor();
  await page.screenshot({path:`${artifactDir}/weather-itinerary-${width}.png`,fullPage:true});
  assert.deepEqual(errors,[]);
  records.push({fixture:'weather + itinerary',width,status:'PASS'});
  console.log(`PASS ${width}px: weather pagination, full cards, toggle, activity/day completion and fallback layout (mock data)`);
  await page.close();
 }
 const base=process.env.BASE_URL||'http://localhost:3000';
 for(const width of [360,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['/','/login','/signup','/forgot-password','/reset-password','/services']){
   const response=await page.goto(base+path,{waitUntil:'domcontentloaded'});
   assert.equal(response.status(),200,`${path}: HTTP status`);
   await page.locator('body').waitFor();
   const overflow=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,elements:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>innerWidth||r.right>innerWidth+1;}).slice(0,12).map(e=>({tag:e.tagName,class:e.className,text:e.textContent?.slice(0,55)}))}));
   if(overflow.overflow){await page.screenshot({path:`${artifactDir}/overflow-${width}.png`,fullPage:true});console.log(JSON.stringify(overflow));}
   assert.equal(overflow.overflow,false,`${path} overflow at ${width}px`);
   records.push({path,width,status:'PASS'});
  }
  for(const path of ['/planning','/my-trips','/my-trips/00000000-0000-0000-0000-000000000001']){
   await page.goto(base+path,{waitUntil:'domcontentloaded'});
   assert.equal(new URL(page.url()).pathname,'/login');
   assert.equal(new URL(page.url()).searchParams.get('redirect'),path);
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px: all public pages and protected redirects; no uncaught exceptions`);
  await page.close();
 }
} finally {
 await writeFile(`${artifactDir}/browser.json`,JSON.stringify(records,null,2));
 await browser.close();await new Promise(resolve=>server.close(resolve));
}

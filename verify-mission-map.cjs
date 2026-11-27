const fs=require('fs'),vm=require('vm'),assert=require('assert');
vm.runInThisContext(fs.readFileSync('dist/mission-map.js','utf8'));
for(const ll of [{lat:25.069,lon:121.55},{lat:23.56,lon:119.62},{lat:35.77,lon:140.39},{lat:1.35,lon:103.99}]){
 for(const z of [3,8,13]){const p=MissionRouteMap.world(ll,z),back=MissionRouteMap.inverse(p,z);assert(Math.abs(back.lat-ll.lat)<1e-8);assert(Math.abs(back.lon-ll.lon)<1e-8);}
}
const points=[{lat:25.069,lon:121.55},{lat:25.08,lon:121.6},{lat:25.11,lon:121.63}];
for(const w of [280,480,820]){const f=MissionRouteMap.fit(points,w,220);for(const ll of points){const p=MissionRouteMap.world(ll,f.z);assert(p.x-f.left>=45&&p.x-f.left<=w-45);assert(p.y-f.top>=35&&p.y-f.top<=185);}const a=MissionRouteMap.world(points[0],f.z),b=MissionRouteMap.world(points[2],f.z);assert(b.x>a.x&&b.y<a.y);}
// Panning and fitting remain continuous when the hardware wraps the tile address.
for(const route of [
 [{lat:51,lon:176},{lat:52,lon:-177}],
 [{lat:52,lon:-177},{lat:51,lon:176}],
]){
 const fit=MissionRouteMap.fit(route,480,220);
 assert(fit.z>=5,'Date Line route must use its short seven-degree span');
 for(const p of route){
  const lon=p.lon-360*Math.round((p.lon-fit.referenceLon)/360);
  const q=MissionRouteMap.world({lat:p.lat,lon},fit.z);
  assert(q.x-fit.left>=45&&q.x-fit.left<=435);
 }
}
const requested=[],images=[];
const atlasSandbox={
 module:{exports:{}},console,
 Image:class{set src(url){requested.push(url);this.onload?.();}}
};
vm.createContext(atlasSandbox);
vm.runInContext(fs.readFileSync('dist/world-atlas.js','utf8'),atlasSandbox);
const ctx=new Proxy({
 createLinearGradient:()=>({addColorStop(){}}),
 drawImage:(img,x,y,w,h)=>images.push({x,y,w,h})
},{get:(obj,key)=>obj[key]||(()=>{})});
for(const center of [180,-180,540]){
 images.length=0;
 const bounds={minLon:center-5,maxLon:center+5,minLat:48,maxLat:52};
 atlasSandbox.WorldAtlas.drawVectorWorld(ctx,(lon,lat)=>[(lon-bounds.minLon)*40,(52-lat)*90],400,360,
  {boundsLonLat:bounds,tileZoom:4,showLabels:false});
 assert(images.some(box=>box.x<200&&box.x+box.w>=200));
 assert(images.some(box=>box.x>=200&&box.x<400&&box.x+box.w>=400));
}
for(const column of [15,0]){
 assert(requested.some(url=>url.includes('&x='+column+'&')&&url.endsWith('&z=4')));
}
for(const n of ['index.html','iphone.html']){const s=fs.readFileSync('dist/'+n,'utf8');assert(s.indexOf('mission-map.js')<s.indexOf('campaign-story.js'));assert(s.includes('aircraft-v077-180.png'));}
console.log('PASS real-map projection, WGS84 round trips, north/east orientation, phone/desktop route fit and script ordering.');

require('./verify-asia-map.cjs');

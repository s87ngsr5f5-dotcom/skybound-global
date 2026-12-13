'use strict';
// Lightweight spatial-hash building collision registry (v0.63).
// City modules register building footprints (AABB + roof height); the flight loop queries it
// so that flying into a house, tower or landmark triggers a crash explosion.
(function(globalScope){
  const CELL=64;
  const cells=new Map();
  const groups=new Map();
  let total=0;
  const cellKey=(ix,iz)=>ix*131071+iz;
  function add(groupKey,minX,minZ,maxX,maxZ,top,base,outline){
    if(!(maxX>minX)||!(maxZ>minZ)||!Number.isFinite(top))return;
    const entry=[minX,minZ,maxX,maxZ,top,Number.isFinite(base)?base:-1e9,outline];
    let list=groups.get(groupKey);
    if(!list){list=[];groups.set(groupKey,list);}
    const x0=Math.floor(minX/CELL),x1=Math.floor(maxX/CELL),z0=Math.floor(minZ/CELL),z1=Math.floor(maxZ/CELL);
    for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){
      const k=cellKey(ix,iz);
      let cell=cells.get(k);
      if(!cell){cell=[];cells.set(k,cell);}
      cell.push(entry);
      list.push(k,entry);
    }
    total++;
  }
  function addCircle(groupKey,x,z,radius,top,base){add(groupKey,x-radius,z-radius,x+radius,z+radius,top,base);}
  function addPolygon(groupKey,outline,top,base,holes=[]){
    if(outline.length<3)return;
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(const [x,z] of outline){
      minX=Math.min(minX,x);minZ=Math.min(minZ,z);
      maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z);
    }
    add(groupKey,minX,minZ,maxX,maxZ,top,base,{outline,holes});
  }
  function polygonLocation(outline,x,z,r){
    let inside=false;
    for(let i=0,j=outline.length-1;i<outline.length;j=i++){
      const [ax,az]=outline[j], [bx,bz]=outline[i];
      const dx=bx-ax,dz=bz-az,len=dx*dx+dz*dz;
      if(len){
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/len));
        if((x-ax-dx*t)**2+(z-az-dz*t)**2<=r*r)return 2;
      }
      if((az>z)!==(bz>z)&&x<ax+(z-az)*dx/dz)inside=!inside;
    }
    return inside?1:0;
  }
  function clearGroup(groupKey){
    const list=groups.get(groupKey);
    if(!list)return;
    const seen=new Set();
    for(let i=0;i<list.length;i+=2){
      const cell=cells.get(list[i]);
      seen.add(list[i+1]);
      if(!cell)continue;
      const idx=cell.indexOf(list[i+1]);
      if(idx>=0){cell[idx]=cell[cell.length-1];cell.pop();}
      if(!cell.length)cells.delete(list[i]);
    }
    total-=seen.size;
    groups.delete(groupKey);
  }
  // Returns the building hit by a sphere (x,y,z,radius) or null.
  function test(x,y,z,radius=0){
    const r=Math.max(0,radius);
    const x0=Math.floor((x-r)/CELL),x1=Math.floor((x+r)/CELL),z0=Math.floor((z-r)/CELL),z1=Math.floor((z+r)/CELL);
    for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){
      const cell=cells.get(cellKey(ix,iz));
      if(!cell)continue;
      for(let i=0;i<cell.length;i++){
        const e=cell[i];
        if(x+r<e[0]||x-r>e[2]||z+r<e[1]||z-r>e[3])continue;
        if(y-r>e[4]||y+r<e[5])continue;
        const shape=e[6];
        if(shape&&(!polygonLocation(shape.outline,x,z,r)||
          shape.holes.some(hole=>polygonLocation(hole,x,z,r)===1)))continue;
        return {minX:e[0],minZ:e[1],maxX:e[2],maxZ:e[3],top:e[4],base:e[5]};
      }
    }
    return null;
  }
  function sweep(x,y,z,dx,dy,dz,radius){
    const distance=Math.hypot(dx,dy,dz);
    if(!Number.isFinite(distance)||!(radius>0))return null;
    const steps=Math.min(2048,Math.max(1,Math.ceil(distance/radius)));
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const hit=test(x+dx*t,y+dy*t,z+dz*t,radius);
      if(hit)return {...hit,t};
    }
    return null;
  }
  function aircraftHit(f,dt,r){
    if(!f)return null;
    const dx=(f.vx||0)*dt,dy=(f.vy||0)*dt,dz=(f.vz||0)*dt;
    const geometry=f.aircraft?.geometry;
    const length=geometry?.[0]||r,span=f.aircraft?.helicopter?0:geometry?.[2]||0;
    const bound=Math.max(length,span)+r+Math.hypot(dx,dy,dz);
    if(!test(f.x,f.y,f.z,bound))return null;
    const center=sweep(f.x,f.y,f.z,dx,dy,dz,r);
    if(center)return center;
    const sin=Math.sin(f.heading||0),cos=Math.cos(f.heading||0);
    const pitch=f.pitch||0,bank=f.bank||0;
    for(const side of [-1,1]){
      const nose=side*Math.max(0,length-r);
      const count=Math.ceil(Math.abs(nose)/(1.5*r));
      for(let i=1;i<=count;i++){
        const d=nose*i/count,flat=d*Math.cos(pitch);
        const hit=sweep(f.x+flat*sin,f.y+d*Math.sin(pitch),f.z-flat*cos,dx,dy,dz,r);
        if(hit)return hit;
      }
      const wingR=Math.min(r,1.2);
      const samples=Math.ceil(Math.max(0,span-wingR)/(1.5*wingR));
      for(let i=1;i<=samples;i++){
        const d=side*(span-wingR)*i/samples,flat=d*Math.cos(bank);
        const hit=sweep(f.x+flat*cos,f.y-d*Math.sin(bank),f.z+flat*sin,dx,dy,dz,wingR);
        if(hit)return hit;
      }
    }
    return null;
  }
  function reset(){cells.clear();groups.clear();total=0;}
  globalScope.BuildingCollision={add,addBox:add,addCircle,addPolygon,clearGroup,test,sweep,aircraftHit,reset,get count(){return total;},get groups(){return groups.size;}};
})(typeof window!=='undefined'?window:globalThis);

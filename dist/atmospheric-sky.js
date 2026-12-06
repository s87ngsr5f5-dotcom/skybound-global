'use strict';
function createAtmosphericSky(scene){
  const cloudBase=1250, cloudTop=2800;
  const size=128, pixels=new Uint8Array(size*size*4);
  let seed=6194;
  for(let i=0;i<pixels.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    pixels[i]=seed>>>24;
    pixels[i+3]=255;
  }
  const noise=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.minFilter=noise.magFilter=THREE.LinearFilter;
  noise.needsUpdate=true;
  const uniforms={
    noiseMap:{value:noise},eye:{value:new THREE.Vector3()},sun:{value:new THREE.Vector3(0,1,0)},moon:{value:new THREE.Vector3()},
    daylight:{value:1},twilight:{value:0},coverage:{value:.55},mist:{value:0},
    seconds:{value:0},steps:{value:8},raytrace:{value:1},
    horizonFog:{value:scene.fog?.color??new THREE.Color(0x91a9be)}
  };
  const sampleNoise=`
    float noise3(vec3 p){
      vec3 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 cell=i.xy+vec2(17.,47.)*i.z+f.xy+.5;
      return mix(texture2D(noiseMap,cell/128.).r,
        texture2D(noiseMap,(cell+vec2(17.,47.))/128.).r,f.z);
    }
  `;
  const cloudDensity=`
    float cloud(vec3 world){
      float h=(world.y-${cloudBase}.)/${cloudTop-cloudBase}.;
      if(h<=0.||h>=1.) return 0.;
      vec2 drift=seconds*vec2(11.,4.);
      vec3 p=vec3((world.xz-drift)/1750.,world.y/1200.);
      float broad=noise3(vec3((world.xz-drift)/4200.,1.7));
      float top=mix(.38,1.0,smoothstep(.32,.71,broad));
      if(h>=top) return 0.;
      float edges=smoothstep(0.,.16,h)*(1.-smoothstep(top-.21,top,h));
      float lobes=noise3(p)*.55+noise3(p*2.05+4.3)*.31+noise3(p*4.6)*.14;
      return smoothstep(coverage-.028,coverage+.225,mix(lobes,broad,.25))*edges;
    }
  `;
  const oceanCloudReflection=`
    uniform sampler2D skyCloudMap;
    uniform float skyCloudCoverage,skyCloudTime;
    float cloudReflection(vec3 point,vec3 ray){
      float distance=clamp((2050.-point.y)/max(.025,ray.y),0.,38000.);
      vec2 p=(point.xz+ray.xz*distance-skyCloudTime*vec2(11.,4.));
      float broad=texture2D(skyCloudMap,(p/4200.+vec2(29.9,80.9))/128.).r;
      float lobes=texture2D(skyCloudMap,(p/1750.+vec2(43.,116.))/128.).r;
      return smoothstep(skyCloudCoverage-.04,skyCloudCoverage+.24,mix(lobes,broad,.32));
    }
  `;
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }
    `,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D noiseMap;
      uniform vec3 eye,sun,moon;
      uniform vec3 horizonFog;
      uniform float daylight,twilight,coverage,mist,seconds,raytrace;
      uniform int steps;

      ${sampleNoise}
      ${cloudDensity}
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 d=normalize(ray);
        float up=max(0.,d.y);
        float aboveHor=smoothstep(-0.025,0.02,d.y);
        float belowHor=1.-smoothstep(-.14,0.,d.y);
        float glare=max(0.,dot(sun,d));
        float antiGlare=max(0.,dot(-sun,d));
        float mie=pow(glare,4.2)*.18+pow(glare,18.)*.38+pow(glare,96.)*1.32;
        vec3 horizon=mix(vec3(.024,.042,.086),vec3(.48,.78,.98),daylight);
        vec3 midSky=mix(vec3(.012,.028,.066),vec3(.08,.172,.35),daylight);
        vec3 zenith=mix(vec3(.005,.014,.042),vec3(.045,.29,.80),daylight);
        vec3 sky=mix(horizon,midSky,smoothstep(0.,.21,up));
        sky=mix(sky,zenith,smoothstep(.28,.96,up));
        // Rayleigh horizon scatter & Belt of Venus anti-solar twilight band (attenuated below horizon)
        sky+=vec3(.08,.22,.38)*daylight*exp(-up*3.8)*.38*aboveHor;
        sky+=vec3(1.02,.40,.10)*twilight*pow(glare,3.2)*exp(-up*2.4)*1.15*aboveHor;
        sky+=vec3(.62,.22,.38)*twilight*exp(-up*4.5)*(0.75+0.45*antiGlare)*aboveHor;
        sky+=(vec3(1.,.92,.70)*daylight*(pow(glare,12.)*.28+smoothstep(.99980,.99997,glare)*9.2)+vec3(.58,.79,1.)*mie*daylight*.82)*aboveHor;
        // High-altitude Cirrus / Ice-Crystal Wisps at ~7,800m
        if(d.y>.035){
          vec2 cirUV=(eye.xz+d.xz*((7800.-eye.y)/max(.04,d.y))-seconds*vec2(18.,6.))/9200.;
          float c1=noise3(vec3(cirUV*vec2(2.6,1.1),1.4));
          float c2=noise3(vec3(cirUV*vec2(6.2,2.4)+vec2(c1*1.3,0.),3.1));
          float cirrus=smoothstep(.54,.84,c1*.62+c2*.38)*smoothstep(.04,.24,d.y)*(1.-mist*.7);
          vec3 cirCol=mix(vec3(.12,.16,.24),vec3(.92,.96,1.),daylight)+vec3(.95,.48,.22)*twilight*(.45+.55*glare);
          sky=mix(sky,cirCol,cirrus*.38);
        }
        float night=(1.-smoothstep(.02,.40,daylight))*(1.-mist*.9);
        if(night>.01&&d.y>0.){
          // Warm metropolitan light-pollution horizon skyglow over night cities
          sky+=vec3(.32,.17,.07)*exp(-up*7.2)*night*(1.-mist*.65);
          // Subtle Milky Way galactic band
          float mwBand=exp(-pow((d.x*.65+d.z*.45-d.y*.25)*3.4,2.))*smoothstep(.08,.45,up);
          float mwDust=noise3(d*8.5+2.1)*.65+noise3(d*19.+5.4)*.35;
          sky+=vec3(.07,.11,.20)*mwBand*mwDust*night*.55;
          vec2 grid=vec2(atan(d.x,-d.z)*108.,asin(d.y)*142.);
          vec2 cell=floor(grid);
          float random=hash(cell);
          vec2 offset=vec2(hash(cell+1.),hash(cell+19.))*.64+.18;
          float twinkle=.78+.22*sin(seconds*(1.8+random*3.5)+random*18.);
          float star=(1.-smoothstep(.024,.115,length(fract(grid)-offset)))*smoothstep(.69,.99,random)*twinkle;
          vec3 starTint=mix(vec3(.74,.85,1.),vec3(1.,.91,.78),fract(random*7.3));
          sky+=starTint*star*night*smoothstep(.015,.20,up)*(1.35+random*1.25);
          float moonFacing=max(0.,dot(moon,d));
          float disc=smoothstep(.99991,.99995,moonFacing);
          float detail=noise3((d-moon)*340.+3.6);
          sky+=vec3(.94,.97,1.)*night*(disc*(1.3+.85*detail)+pow(moonFacing,480.)*.16+pow(moonFacing,48.)*.035);
        }
        float dy=abs(d.y)<.001?(d.y<0.?-.001:.001):d.y;
        float a=(${cloudBase}.-eye.y)/dy,b=(${cloudTop}.-eye.y)/dy;
        float start=max(0.,min(a,b)),end=min(48000.,max(a,b));
        float distanceFade=exp(-start/44500.)*smoothstep(.035,.18,abs(d.y));
        if(end>start&&distanceFade>.012&&!(eye.y>${cloudTop}.&&d.y<0.)){
          float stride=(end-start)/float(steps);
          float jitter=.5+.36*sin(dot(d.xz,vec2(14.,-9.)));
          float light=0.,opacity=0.;
          for(int i=0;i<18;i++){
            if(i>=steps||opacity>.98) break;
            vec3 p=eye+d*(start+(float(i)+jitter)*stride);
            float density=cloud(p);
            if(density>.012){
              float lit=1.-smoothstep(.03,.73,cloud(p+sun*470.));
              float weight=(1.-opacity)*(1.-exp(-density*min(1200.,stride)*.0026));
              light+=weight*lit;
              opacity+=weight;
            }
          }
          vec3 cloudColor=mix(vec3(.045,.060,.091),vec3(.20,.27,.39),daylight)*opacity;
          cloudColor+=vec3(.76,.75,.72)*light*daylight;
          cloudColor+=vec3(.86,.34,.12)*light*twilight;
          float silver=pow(glare,4.6)*light*(1.-opacity*.42);
          cloudColor+=vec3(1.26,1.14,.94)*silver*(daylight+twilight*.6)*(.58+.42*raytrace);
          sky=mix(sky,cloudColor+sky*(1.-opacity),distanceFade);
        }
        if(raytrace>.01&&glare>.18&&(daylight+twilight)>.04&&d.y>-.06){
          float shaftMask=pow(glare,3.0)*(.42+.58*smoothstep(-.06,.45,d.y))*aboveHor;
          vec3 sunAxis=normalize(mix(d,sun,.32));
          float denom=abs(sunAxis.y)<.09?(sunAxis.y>=0.?.09:-.09):sunAxis.y;
          float baseDist=clamp(abs((1950.-eye.y)/denom),1800.,14000.);
          float shadowSum=0.;
          for(int r=0;r<5;r++){
            float frac=(float(r)+.5)/5.;
            vec3 sp=eye+sunAxis*mix(900.,baseDist,frac);
            sp.y=mix(1550.,2420.,frac);
            shadowSum+=cloud(sp);
          }
          float gap=clamp(1.-shadowSum*.32,0.,1.);
          vec3 tang=normalize(d-sun*dot(d,sun)+vec3(.0001,.0002,.0001));
          float streak=.55+.45*noise3(vec3(tang.x*4.4,tang.z*4.4,tang.y*2.4+seconds*.04));
          float godRays=shaftMask*gap*(.55+.45*pow(glare,8.))*streak*raytrace;
          sky+=vec3(1.15,.88,.48)*godRays*(daylight*.62+twilight*.78);
        }
        vec3 haze=mix(vec3(.08,.10,.14),vec3(.78,.86,.93),daylight);
        sky=mix(sky,haze,mist*exp(-up*2.8));
        // Seamless below-horizon Earth/Ocean nadir blend (eliminates white/pale void below horizon)
        vec3 earthDeep=mix(vec3(.015,.028,.055),vec3(.14,.32,.48),daylight);
        earthDeep=mix(earthDeep,earthDeep*.68+vec3(.09,.05,.04),twilight*.45);
        earthDeep=mix(earthDeep,haze*.48,mist*.62);
        sky=mix(sky,earthDeep,belowHor);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float horizonBlend=1.-smoothstep(.0025,.065,abs(d.y));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(horizonFog,1.)).rgb,horizonBlend);
      }
    `
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(90000,32,20),material);
  // Render after opaque terrain so hidden sky pixels fail the depth test.
  dome.renderOrder=1000;
  dome.frustumCulled=false;
  scene.add(dome);
  // A separate layer can appear in front of the landscape when viewed from above.
  const cloudDeck=new THREE.Mesh(new THREE.PlaneGeometry(144000,144000),new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec3 world;
      uniform sampler2D noiseMap;
      uniform vec3 eye,sun;
      uniform float daylight,twilight,coverage,seconds;
      uniform int steps;
      ${sampleNoise}
      ${cloudDensity}
      void main(){
        float distanceFade=1.-smoothstep(27500.,61000.,length(world.xz-eye.xz));
        if(distanceFade<.012) discard;
        vec3 ray=normalize(world-eye);
        float distantBlend=1.-smoothstep(.08,.24,-ray.y);
        float samples=float(steps);
        float stride=min(1250.,${cloudTop-cloudBase}./max(.05,-ray.y)/samples);
        float jitter=.5+.36*sin(dot(world.xz,vec2(.00072,-.00048)));
        float light=0.,opacity=0.;
        for(int i=0;i<18;i++){
          if(distantBlend>=1.||float(i)>=samples||opacity>.98) break;
          vec3 p=world+ray*(float(i)+jitter)*stride;
          float density=cloud(p);
          if(density>.012){
            float weight=(1.-opacity)*(1.-exp(-density*stride*.0032));
            light+=weight*(1.-smoothstep(.025,.67,cloud(p+sun*510.)));
            opacity+=weight;
          }
        }
        if(distantBlend>.01){
          vec3 p=world+ray*(650./max(.04,-ray.y));
          float softOpacity=smoothstep(.04,.50,cloud(p));
          float softLight=softOpacity*(1.-smoothstep(.03,.67,cloud(p+sun*510.)));
          opacity=mix(opacity,softOpacity,distantBlend);
          light=mix(light,softLight,distantBlend);
        }
        float alpha=opacity*distanceFade;
        if(alpha<.012) discard;
        float shading=light/max(opacity,.001);
        vec3 color=mix(vec3(.034,.054,.09),mix(vec3(.13,.19,.28),vec3(1.07,1.02,.93),shading),daylight);
        color+=vec3(.82,.30,.12)*twilight*shading*.60;
        gl_FragColor=vec4(color,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  cloudDeck.rotation.x=-Math.PI/2;
  cloudDeck.visible=false;
  cloudDeck.renderOrder=1001;
  scene.add(cloudDeck);
  let lastEnvKey='';
  function updateEnvironment(canvas,texture,direction,day,twilight,weather,raytrace=true){
    if(!canvas||!texture) return false;
    const w=canvas.width||512, h=canvas.height||256;
    const ink=canvas.getContext?.('2d');
    if(!ink) return false;
    const dir=direction?direction.clone().normalize():{x:0,y:1,z:0};
    const key=[
      Math.round(dir.x*25),Math.round(dir.y*25),Math.round(dir.z*25),
      Math.round((day||0)*20),Math.round((twilight||0)*20),weather||'',raytrace?1:0
    ].join('|');
    if(key===lastEnvKey) return false;
    lastEnvKey=key;
    const d=Math.max(0,Math.min(1,day??1));
    const tw=Math.max(0,Math.min(1,twilight??0));
    const storm=weather==='storm', fog=weather==='fog', nMix=Math.max(0,1-d*4);
    const skyFade=ink.createLinearGradient(0,0,0,h);
    const topR=Math.round((storm?12:fog?70:6)+d*(storm?52:fog?98:94));
    const topG=Math.round((storm?18:fog?84:12)+d*(storm?78:fog?118:180));
    const topB=Math.round((storm?28:fog?98:26)+d*(storm?112:fog?134:218));
    const horR=Math.round((storm?22:28)+d*(storm?86:fog?172:202)+tw*42+nMix*34);
    const horG=Math.round((storm?26:32)+d*(storm?100:fog?184:206)+tw*18+nMix*16);
    const horB=Math.round((storm?36:40)+d*(storm?122:fog?188:212)-tw*12);
    const seaR=Math.round(14+d*(storm?30:fog?84:48));
    const seaG=Math.round(28+d*(storm?46:fog?98:106));
    const seaB=Math.round(42+d*(storm?66:fog?108:136));
    skyFade.addColorStop(0,`rgb(${topR},${topG},${topB})`);
    skyFade.addColorStop(.43,`rgb(${Math.min(255,horR-12)},${Math.min(255,horG-2)},${Math.min(255,horB)})`);
    skyFade.addColorStop(.50,`rgb(${Math.min(255,horR)},${Math.min(255,horG)},${Math.min(255,horB)})`);
    skyFade.addColorStop(.54,`rgb(${seaR},${seaG},${seaB})`);
    skyFade.addColorStop(1,`rgb(${Math.round(seaR*.68)},${Math.round(seaG*.76)},${Math.round(seaB*.84)})`);
    ink.fillStyle=skyFade;
    ink.fillRect(0,0,w,h);
    // Specular sun reflection lobe & horizon glow for PBR aircraft/canopy ray-traced IBL
    const u=((Math.atan2(dir.z,dir.x)/(Math.PI*2))+1)%1;
    const v=Math.acos(Math.max(-1,Math.min(1,dir.y)))/Math.PI;
    const sunGain=(d*.92+tw*.75)*(storm?.25:fog?.42:1)*(raytrace?1:.45);
    if(sunGain>.03){
      for(const offset of [-w,0,w]){
        const sx=u*w+offset, sy=v*h;
        const glowR=raytrace?h*.42:h*.30;
        const grad=ink.createRadialGradient(sx,sy,1,sx,sy,glowR);
        grad.addColorStop(0,`rgba(255,250,232,${Math.min(1,.96*sunGain)})`);
        grad.addColorStop(.16,`rgba(255,232,188,${Math.min(1,.62*sunGain)})`);
        grad.addColorStop(.55,`rgba(186,226,255,${Math.min(1,.24*sunGain)})`);
        grad.addColorStop(1,'rgba(186,226,255,0)');
        ink.fillStyle=grad;
        ink.fillRect(sx-glowR,sy-glowR,glowR*2,glowR*2);
      }
    }
    texture.needsUpdate=true;
    return true;
  }
  return {
    uniforms,
    oceanCloudReflection,
    oceanCloudUniforms:{skyCloudMap:uniforms.noiseMap,skyCloudCoverage:uniforms.coverage,skyCloudTime:uniforms.seconds},
    setWeather(hours,day,weather,direction,raytrace=true){
      uniforms.sun.value.copy(direction).normalize();
      const moonAngle=(hours+3)*Math.PI/12;
      uniforms.moon.value.set(Math.sin(moonAngle),.41,-Math.cos(moonAngle)).normalize();
      uniforms.daylight.value=day;
      uniforms.twilight.value=Math.max(0,1-Math.min(Math.abs(hours-6),Math.abs(hours-18))/1.45);
      uniforms.coverage.value=weather==='storm'?.78:weather==='wet'?.34:weather==='clouds'?.45:weather==='fog'?.39:.57;
      uniforms.mist.value=weather==='storm'?.65:weather==='fog'?.89:weather==='wet'?.23:0;
      uniforms.raytrace.value=raytrace?1:0;
    },
    update(camera,dt,quality){
      dome.position.copy(camera.position);
      cloudDeck.visible=camera.position.y>cloudTop;
      cloudDeck.position.set(camera.position.x,cloudTop,camera.position.z);
      uniforms.eye.value.copy(camera.position);
      uniforms.seconds.value+=dt;
      uniforms.steps.value=quality==='ultra'?18:quality==='low'?5:quality==='high'?11:8;
    },
    updateEnvironment
  };
}
if(typeof module!=='undefined') module.exports={createAtmosphericSky};

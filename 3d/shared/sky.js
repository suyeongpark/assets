import * as THREE from 'three';
import SKY from './stars.json';
import { eqDir } from './day.js';
import { milkyWay, skyShader, skyMesh } from './shader.js';
// 자연 페이지의 하늘: 새벽빛과 노을, 해, 구름, 은하수, 실제 별. 도시의 간단한 하늘은 shader.js의 skyMaterial을 쓴다.
// 페이지의 head에 airCol(shader.js의 AIR), uLow(해가 낮은 정도), uEq(별이 도는 행렬)가 있어야 한다. 옵션의 숫자는 셰이더에 그대로 들어가므로 문자열이다.

// 새털구름의 짙기
const high = (lo, hi) => `float high(vec2 p){ float a=texture2D(uN,p*vec2(.03,.06)+.5).g,b=texture2D(uN,vec2(p.x*.10+p.y*.05,p.y*.5)).r,c=texture2D(uN,vec2(p.x*.3+p.y*.2,p.y*1.3)).b; return smoothstep(${lo},${hi},a*.5+b*.32+c*.18); }`;
// 하늘빛 c. 해가 낮을 때 해 쪽 지평선에 주황 띠, 반대쪽에 분홍 띠가 진다. zen: 위로 갈수록 짙어지는 정도, halo: 해무리의 세기
const base = (zen, halo) => `float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec2 sh=normalize(uSun.xz+1e-5), dh=normalize(d.xz+1e-5); float az=dot(dh,sh), az1=max(az,0.);
    vec3 c=mix(uHor,uZen,pow(y,${zen}));
    c=mix(c,uGlow,uLow*(exp(-y*7.5)*(.10+.62*pow(az1,3.))+exp(-y*20.)*.20*pow(az1,24.)));
    c+=vec3(.20,.075,.12)*uLow*smoothstep(.02,.13,y)*smoothstep(.42,.14,y)*max(-az,0.)*.55;
    c=mix(c,uGlow,(pow(s,6.)*(.32-.16*uLow)+pow(s,48.)*(.42-.12*uLow))*(.3+.7*exp(-5.*y))*${halo}); c+=uGlow*pow(s,420.)*.55*step(0.,uSun.y+.03);`;
const highC = 'vec3 highC=mix(mix(uZen,uHor,.7),mix(vec3(.74,.30,.26),uGlow*1.15,clamp(near+.35*az1,0.,1.)),(.30+.62*az1)*mix(1.,.30,smoothstep(.10,.50,y)));';
// 해. edge: 지평선에 잠기는 높이, dim: 구름에 가려지는 정도
const disc = (edge, dim) => `if(uEnv<.5) c+=(uGlow*1.4+vec3(.35))*(11.-6.5*uLow)*smoothstep(.999985,.999991,s)*smoothstep(${edge},d.y)*${dim};`;
const grain = 'c+=(h21(gl_FragCoord.xy)-.5)*.0022*(1.-uEnv); gl_FragColor=vec4(max(c,0.),1.);';
// 하늘 재질과, 간접광을 구울 때 쓰는 해와 은하수를 뺀 재질
const both = (uniforms, code, order, opt) => { const skyMat = Object.assign(skyShader({ ...uniforms, uEnv: { value: 0 } }, 'uniform float uEnv;\n' + code), opt), envMat = skyMat.clone(); envMat.uniforms = { ...skyMat.uniforms, uEnv: { value: 1 } }; return { skyMat, envMat, sky: skyMesh(skyMat, order, 64, 40) }; };

// 바닷가의 하늘: 뭉게구름과 새털구름 두 겹
//   clouds: 뭉게구름의 문턱   thin: 새털구름의 세기   first: 맨 먼저 할 일   day: 낮 구름의 빛깔 dayC를 고치는 코드   burn: 노을에 타는 정도   air: 구름 위에 덧씌우는 빛   sun: 해가 구름에 가려지는 정도   ground: 지평선 아래를 덮는 정도
export const seaSky = (uniforms, head, { clouds = ['.50', '.80'], zen = '.46', halo = '(1.-.35*uLow)', thin = '.62', first = '', day = '', burn = 'uLow', air = '', sun = '(1.-a*.9)', ground = 'c=mix(c,airCol(d)*(1.-.12*uNight),smoothstep(.004,-.004,d.y));' } = {}) => both(uniforms, `${head}
  float den(vec2 p){ float a=texture2D(uN,p*.045).r,b=texture2D(uN,p*vec2(.12,.20)+.3).g,c=texture2D(uN,p*vec2(.42,.75)+.7).b,d=texture2D(uN,p*vec2(1.3,2.2)).r; return smoothstep(${clouds},a*.50+b*.27+c*.15+d*.08); }
  ${high('.48', '.86')}
  void main(){ vec3 d=normalize(vD); ${first} ${base(zen, halo)}
    if(uNight>.001&&d.y>0.&&uEnv<.5){ ${milkyWay('.24')} }
    float a=0.; if(d.y>0.){ float cl=1.-uNight*.86; vec2 st=normalize(uSun.xz+1e-4); float near=pow(s,3.);
      vec2 p=d.xz/(y+.16)+vec2(uT*.005,uT*.002); float k=den(p), lit=clamp(k-den(p+st*.12)*.72,0.,1.); a=k*smoothstep(0.,.16,d.y)*.86*cl;
      vec2 q=d.xz/(y+.075)*.8+vec2(uT*.003,-uT*.001)+7.; float k2=high(q), a2=k2*smoothstep(.0,.10,d.y)*${thin}*cl;
      vec3 dayC=mix(mix(uZen,uHor,.60),uCloudCol,clamp(lit*1.5+.14,0.,1.));
      // 해돋이의 구름: 밑면은 자줏빛 그늘, 해를 받는 가장자리는 주황에서 금빛으로 탄다
      vec3 under=mix(uZen*.9+vec3(.035,.018,.035)*uLow,uHor*.72,.45), fire=mix(vec3(.62,.20,.17),uGlow*1.05,clamp(near*1.1+.25*az1,0.,1.)); vec3 lowC=mix(under,fire,clamp(lit*1.25+.18*near+.10,0.,1.)*(.35+.65*az1)*mix(1.,.45,smoothstep(.12,.55,y)));
      ${highC}
      c=mix(c,mix(mix(uHor,uCloudCol,.45),highC,uLow),a2); ${day} c=mix(c,mix(dayC,lowC,${burn}),a); }
    ${air} ${disc('-.0016,.0004', sun)}
    ${ground} if(uEnv>.5&&d.y<0.) c*=.55; ${grain} }`, 4);
// 높은 산의 하늘: 새털구름만 떠 있고 잔별까지 보인다. 산 아래가 내려다보이므로 해가 수평선보다 조금 아래까지 보인다. 맨 먼저 그린다
export const mountainSky = (uniforms, head) => both(uniforms, `${head}
  ${high('.50', '.90')}
  void main(){ vec3 d=normalize(vD); if(d.y<-.06&&uEnv<.5){ gl_FragColor=vec4(airCol(d),1.); return; }
    ${base('.40', '(1.-.35*uLow)')}
    // 눈에 겨우 보이는 잔별은 지어낸 것
    if(uNight>.001&&d.y>0.&&uEnv<.5){ ${milkyWay('.17')} vec3 dq=d*uEq*430., dg=floor(dq); float dr=h21(dg.xy+dg.z*17.3); c+=vec3(.75,.82,1.)*step(.9965,dr)*smoothstep(.42,.05,length(dq-dg-.5))*pow(h21(dg.yz+dg.x*3.1),2.)*.55*uNight*smoothstep(.03,.30,y); }
    float a2=0.; if(d.y>0.){ float cl=1.-uNight*.92; float near=pow(s,3.); vec2 q=d.xz/(y+.09)*.8+vec2(uT*.003,-uT*.001)+7.; a2=high(q)*smoothstep(.0,.12,d.y)*.55*cl;
      ${highC} c=mix(c,mix(mix(uHor,uCloudCol,.55),highC,uLow),a2); }
    ${disc('-.029,-.025', '(1.-a2*.7)')}
    c=mix(c,airCol(d)*(1.-.12*uNight),smoothstep(.012,-.020,d.y)); if(uEnv>.5&&d.y<0.) c=mix(c*.5,vec3(.55,.60,.68)*(uHor*.6+uSunC*.12),uSnow*.7); ${grain} }`, -5, { depthTest: false });

// 별: 예일 밝은 별 목록의 실제 위치, 밝기, 색을 점으로 그린다. turn(보이는지)을 부르면 항성시(S.eq)에 맞춰 돈다. px: 화면의 화소 비율
//   ext: 지평선에서 흐려지는 높이   bright: 밝기와 가장 어두운 별의 밝기   far: 별까지의 거리(별자리 선처럼 함께 도는 물체와 맞출 때)   back: 다른 것보다 먼저 그릴 때의 순서
export const STARS = SKY;
export const starAt = i => eqDir(SKY.stars[i * 4] / 100, SKY.stars[i * 4 + 1] / 100);
export function starDome(uniforms, S, { ext = ['-.01', '.22'], bright = ['3.0', '.24'], far = 1, back } = {}) {
  const dome = new THREE.Group(), px = { value: 1 }, p = [], a = [], n = SKY.stars.length / 4, G = v => v.toExponential(6); dome.matrixAutoUpdate = false; for (let i = 0; i < n; i++) { p.push(...starAt(i).multiplyScalar(far)); a.push(SKY.stars[i * 4 + 2] / 100, SKY.stars[i * 4 + 3] / 100); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(a, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: back === undefined, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, uS: px }, vertexShader: `attribute vec2 aM; uniform float uS,uNight,uT; varying vec3 vC; varying float vA;
    void main(){ vec3 w=normalize(mat3(modelMatrix)*position), u=position*${G(1 / far)}; vec4 c=projectionMatrix*mat4(mat3(viewMatrix))*vec4(w,1.); gl_Position=c.xyww; float m=aM.x, b=clamp(aM.y,-.3,1.8);
      float ext=smoothstep(${ext},w.y); float tw=1.+(.30*(1.-ext)+.07)*sin(uT*(5.+fract(u.x*37.)*5.)+u.y*40.); float L=pow(10.,-.4*(m-1.6))*tw*(.25+.75*ext);
      gl_PointSize=uS*clamp(2.2+2.3*pow(L,.40),2.4,10.); vA=clamp(${bright[0]}*pow(L,.58),${bright[1]},9.)*uNight*ext;
      vC=mix(vec3(.62,.75,1.),vec3(1.,.97,.92),smoothstep(-.3,.45,b)); vC=mix(vC,vec3(1.,.62,.34),smoothstep(.5,1.8,b)); }`,
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.15,r); gl_FragColor=vec4(vC*vA*k*k,1.); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; dome.add(pts); if (back !== undefined) pts.renderOrder = dome.renderOrder = back;
  return { dome, starPx: px, turn: (show = true) => { dome.matrix.setFromMatrix3(S.eq); dome.matrixWorldNeedsUpdate = true; dome.visible = S.night > .001 && show; } };
}

import * as THREE from 'three';
import { Bag } from './box.js';
import { najeon, PARS, U, STAMEN } from './inlay.js';
import { hook } from '../../../../shared/mold.js';
// 단면: 벽의 한 토막을 5배로 키우고, 얇은 층은 두께만 8배 더 키웠다. 왼쪽에서 오른쪽으로 한 단계씩 층이 더 올라간다
export const MAG = 5, THIN = 8, LAYERS = { 나무: 8.4, 삼베: .5, 골회: .6, 자개: .3, 칠: .08 };
const Y = [0, 8.4, 8.4 + .5 * THIN, 8.4 + 1.1 * THIN, 8.4 + 1.4 * THIN, 8.4 + 1.48 * THIN];
export const ZONES = [['나무', 7, 1], ['삼베', 7, 2], ['골회', 7, 3], ['자개와 금속 선', 11, 3], ['덮은 칠', 7, 5], ['갈아 낸 뒤', 13, 4]], DEPTH = 26;
export function makeCut(K, own) {
  // 갈아 낸 자리의 한가운데에 국화 한 송이가 오고, 자른 면이 그 꽃의 가운데를 지나게 한다
  const f = K.faces[5], tot = ZONES.reduce((s, z) => s + z[1], 0); let best = null; for (let i = f.from; i < f.to; i++) if ((K.R[i * 8 + 3] | 0) === STAMEN) { const d = Math.hypot(K.R[i * 8] - 190, K.R[i * 8 + 1] - 60); if (!best || d < best[0]) best = [d, K.R[i * 8], K.R[i * 8 + 1]]; }
  const u0 = best[1] - tot + 6.5, v0 = best[2], g = new THREE.Group(), cutB = new Bag(), px = u => u - u0 - tot / 2, pz = v => DEPTH / 2 - (v - v0); let u = u0;
  const mats = { base: v => ({ uLay: { value: new THREE.Vector4(...v[0]) }, uFin: { value: new THREE.Vector4(...v[1]) }, uOnly: { value: v[2] || 0 } }) }, plane = (a, b, y, m) => { const B = new Bag(); B.flat([px(a), y, pz(v0)], [b - a, 0, 0], [0, 0, -DEPTH], [a, v0], 5, 4); const o = new THREE.Mesh(B.done(), m); o.castShadow = o.receiveShadow = true; g.add(o); };
  const quad = (a, b, y0, y1, side) => { const B = cutB; if (side) { const n = side; B.grid([0, 1], [0, 1], (i, j) => [[px(a), y0 + (y1 - y0) * j, n > 0 ? pz(v0) - DEPTH * i : pz(v0) - DEPTH * (1 - i)], [n, 0, 0], [a, n > 0 ? v0 + DEPTH * i : v0 + DEPTH * (1 - i)]], 12, [0, 0, -n]); } else B.grid([0, 1], [0, 1], (i, j) => [[px(a + (b - a) * i), y0 + (y1 - y0) * j, pz(v0)], [0, 0, 1], [a + (b - a) * i, v0]], 12, [1, 0, 0]); };
  ZONES.forEach(([, w, k], i) => {
    const a = u, b = u + w, top = Y[k]; u = b; const st = [[[0, 0, 0, 0], [0, 0, 0, 0]], [[1, 0, 0, 0], [0, 0, 0, 0]], [[1, 1, 0, 0], [0, 0, 0, 0]], [[1, 1, 0, 0], [0, 0, 0, 0]], [[1, 1, 1, 1], [1, 0, 0, 0]], [[1, 1, 1, 1], [1, 1, 1, 0]]][i];
    plane(a, b, top, najeon(mats.base(st))); if (i === 3) { const m = najeon(mats.base([[1, 1, 1, 1], [0, 0, 0, 0], 1])); for (let n = 1; n <= 36; n++) plane(a, b, Y[3] + (Y[4] - Y[3]) * n / 36, m); quad(a, b, Y[3], Y[4], 0); }
    quad(a, b, 0, top, 0); const prev = i ? Y[ZONES[i - 1][2]] : 0; if (top > prev) quad(a, 0, prev, top, -1); if (i && top < prev) quad(a, 0, top, prev, 1); if (i === ZONES.length - 1) quad(b, 0, 0, top, 1);
  });
  { const B = cutB; B.grid([0, 1], [0, 1], (i, j) => [[px(u0 + tot * (1 - i)), Y[1] * j, pz(v0) - DEPTH], [0, 0, -1], [u0 + tot * (1 - i), v0 + DEPTH]], 12, [-1, 0, 0]); }
  const y3 = i => Y[i].toFixed(2), face = hook(new THREE.MeshPhysicalMaterial({ roughness: .6 }), 'cutface', { ...U, uLay: { value: new THREE.Vector4(1, 1, 1, 1) }, uFin: { value: new THREE.Vector4(1, 1, 1, 0) }, uOnly: { value: 0 }, uZ: { value: new THREE.Vector2(u0 + 21, u0 + 32) } }, [
    [0, 'void main() {', 'attribute vec2 aP; varying vec2 vC; varying float vH,vS;\n', true], [0, '#include <begin_vertex>', 'vC=aP; vH=position.y*1000.; vS=abs(normal.x);'], [1, '#include <lights_physical_pars_fragment>', PARS.replace('flat varying float vF;', 'const float vF=9.;').replace('varying vec2 vP; varying vec3 vTu,vTv;', 'const vec2 vP=vec2(0.);') + 'varying vec2 vC; varying float vH,vS; uniform vec2 uZ;'],
    [1, '#include <map_fragment>', ` float gM=0., gR=.6; { float h=vH, u=vS>.5?vC.y:vC.x, pw=max(fwidth(u),fwidth(h)); vec3 c; vec4 n3=tn(vec2(u,h)*.21), n2=tn(vec2(u,h)*.05);
      if(h<${y3(1)}){ float r; if(vS>.5){ float y=h*1.1+sin(u*.21)*1.6+n2.r*1.2, g=fract(y/2.4); g=smoothstep(0.,.8,g)*(1.-smoothstep(.88,1.,g)); c=mix(vec3(.56,.37,.19),vec3(.33,.18,.075),g*.8)*(.84+.3*n3.r); } else { wood(vec2(u*2.,h*2.2),c,r); c*=1.12; } gR=.78; }
      else if(h<${y3(2)}){ float t=(h-${y3(1)})/${(Y[2] - Y[1]).toFixed(2)}, x=u/1.05, k=floor(x), s=mod(k,2.)*2.-1., w=.5+.26*sin(x*3.14159+1.5708), f=1.-abs(t-w)/.20; vec2 q=vec2((fract(x)-.5)*1.05*${(1 / .42).toFixed(3)},(t-(.5-s*.0)-(s*.0))/.30); float o=1.-length(vec2(q.x,(t-(mod(k,2.)<.5?.26:.74))/.23)); c=vec3(.050,.026,.013); if(o>0.) c=vec3(.50,.39,.24)*(.45+.8*sqrt(o))*(.8+.4*n3.r); if(f>0.) c=vec3(.44,.34,.20)*(.5+.7*sqrt(f))*(.78+.45*tn(vec2(u*.1,t*3.)).g); gR=.85; }
      else if(h<${y3(3)}){ float sp=tn(vec2(u,h*.7)*.55).r, s2=tn(vec2(u,h*.7)*1.3).g; c=vec3(.120,.094,.072)*(.80+.4*n3.g); float s3=tn(vec2(u,h*.7)*2.3+.4).b; c=mix(c,vec3(.30,.26,.21),smoothstep(.68,.76,s2)*.65); c=mix(c,vec3(.24,.20,.16),smoothstep(.70,.80,s3)*.5); c=mix(c,vec3(.055,.040,.030),smoothstep(.72,.80,sp)*.6); float l=fract((h-${y3(3)})/1.6+n2.r*.35); c*=1.-.35*smoothstep(.93,1.,l); gR=.85; }
      else { float t=(h-${y3(3)})/${(Y[4] - Y[3]).toFixed(2)}, e,id; vec2 q; vec4 A,B; float d=t>1.?9.:find(vC,5,1,A,B,e,q,id); bool bare=vC.x>uZ.x&&vC.x<uZ.y; if(bare&&d>0.) discard; float k=floor(A.w);
        c=mix(vec3(.030,.0125,.0065),vec3(.012,.006,.004),t*.7)*(.85+.3*n3.r); float l=abs(fract(t*3.+n2.g*.25)-.5)*2.; c+=vec3(.040,.015,.006)*smoothstep(.93,1.,l); gR=.22;
        if(d<0.&&k<5.5){ float ly=t*9., f=abs(fract(ly)-.5)*2., w=fwidth(ly); c=vec3(.50,.47,.42)*(.55+.75*irid(B.w*(.97+.06*h1(floor(ly))))); c=mix(c,vec3(.20,.11,.055),smoothstep(.80-w,1.,f)*.8); gR=.32; }
        else if(d<0.&&k<6.5){ float r=length(vec2((d+.15)/.15,(t-.5)*2.)); if(r<1.){ c=vec3(.86,.60,.25); gM=1.; gR=.32; } else if(bare) discard; } }
      diffuseColor.rgb=c; }`], [1, '#include <roughnessmap_fragment>', ' roughnessFactor=gR;'], [1, '#include <metalnessmap_fragment>', ' metalnessFactor=gM;']]);
  const o = new THREE.Mesh(cutB.done(), face); o.castShadow = o.receiveShadow = true; g.add(o); g.scale.setScalar(MAG);
  // 이름표가 가리킬 자리
  const at = (uu, y, z = pz(v0)) => new THREE.Vector3(px(uu), y, z).multiplyScalar(.001 * MAG), mid = i => u0 + ZONES.slice(0, i).reduce((s, z) => s + z[1], 0) + ZONES[i][1] / 2;
  g.userData = { layers: [['나무(침엽수) 약 8mm', at(mid(5), Y[1] * .45)], ['삼베 약 0.5mm', at(mid(5) + 2, (Y[1] + Y[2]) / 2)], ['골회 약 0.6mm', at(mid(5) + 3, (Y[2] + Y[3]) / 2)], ['자개 약 0.3mm', at(mid(5) + 3.0, (Y[3] + Y[4]) / 2 + .3)]], zones: ZONES.map((z, i) => [`${i + 1} ${z[0]}`, at(mid(i), Y[z[2]], pz(v0) - DEPTH * .62)]), w: tot * MAG * .001, h: Y[5] * MAG * .001 };
  return g;
}

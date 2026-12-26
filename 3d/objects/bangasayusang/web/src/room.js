import * as THREE from 'three';
import { patch, U } from './look.js';
import { relief } from '../../../../shared/shader.js';
// 어두운 전시실: 받침대와 바닥, 둥글게 두른 벽. 불상의 바닥이 y=0이다
export const FLOOR = -.60, TOP = .36;
export function makeRoom(scene) {
  const g = new THREE.Group(), mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m); return m; };
  // 받침대: 모서리를 둥글린 돌. 불상 둘레는 빛이 덜 닿아 어둡다
  const s = new THREE.Shape(), a = TOP, r = .05; s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.absarc(a - r, -a + r, r, -Math.PI / 2, 0); s.lineTo(a, a - r); s.absarc(a - r, a - r, r, 0, Math.PI / 2); s.lineTo(-a + r, a); s.absarc(-a + r, a - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -a + r); s.absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5);
  const pg = new THREE.ExtrudeGeometry(s, { depth: -FLOOR - .012, bevelThickness: .006, bevelSize: .006, bevelSegments: 4, curveSegments: 10 }); pg.rotateX(Math.PI / 2); pg.translate(0, -.0062, .02);
  const occ = 'float r0=length(vW.xz-vec2(-.005,.015)), oc=vW.y>-.02?1.-.72*exp(-max(r0-.185,0.)/.055)-.25*exp(-max(r0-.2,0.)/.2):.8; reflectedLight.indirectDiffuse*=oc; reflectedLight.indirectSpecular*=oc*oc;';
  mesh(pg, patch(new THREE.MeshStandardMaterial({ roughness: .62 }), { vert: 'vS=vec2(1.);', albedo: 'vec3 P=vW; vec4 n1=tri(P*3.), n3=trr(P*9.), n4=trr(P*31.); vec3 col=mix(vec3(.050,.046,.044),vec3(.085,.078,.072),n1.r*.5+n3.g*.5); col*=.86+.28*n4.r; diffuseColor.rgb=col;', rough: 'roughnessFactor=.50+.22*n3.r;', occ, bump: relief('hg=n4.r*.00016;') })).castShadow = true;
  const fl = mesh(new THREE.CircleGeometry(4.4, 96), patch(new THREE.MeshStandardMaterial({ roughness: .55 }), { vert: 'vS=vec2(1.);', albedo: 'vec3 P=vW; vec4 n1=tri(P*.9), n3=trr(P*2.7); float u=P.x/.14, k=floor(u), e=min(fract(u),1.-fract(u))*.14; float t=texture2D(uN,vec2(k*.37,P.z*.35+k*.21)).r; vec3 col=mix(vec3(.040,.028,.020),vec3(.072,.050,.034),t*.6+texture2D(uN,vec2(P.x*2.3+k*.31,P.z*.23+k*.613)).g*.4); float fw=max(fwidth(u)*.14,.0004); col*=mix(1.,.35+.65*smoothstep(0.,.0016+fw,e),clamp(.0035/fw,0.,1.)); diffuseColor.rgb=col;', rough: 'roughnessFactor=.42+.25*n3.r;', occ: 'float bx=max(abs(vW.x),abs(vW.z-.02))-.36, oc=1.-.75*exp(-max(bx,0.)/.16); reflectedLight.indirectDiffuse*=oc; reflectedLight.indirectSpecular*=oc;' })); fl.rotation.x = -Math.PI / 2; fl.position.y = FLOOR;
  mesh(new THREE.CylinderGeometry(4.3, 4.3, 5, 128, 1, true), patch(new THREE.MeshStandardMaterial({ roughness: .97, side: THREE.BackSide }), { vert: 'vS=vec2(1.);', albedo: 'vec3 P=vW; float an=atan(P.x,-P.z); vec2 q=vec2(an*4.3,P.y); vec4 n1=texture2D(uN,q*.17), n3=texture2D(uN,q*.61+.3); vec3 col=mix(vec3(.050,.056,.068),vec3(.074,.081,.095),n1.r*.6+n3.g*.4); diffuseColor.rgb=col*smoothstep(3.4,-.2,P.y);', bump: '' })).position.y = FLOOR + 2.5;
  scene.add(g); return g;
}
// 촛불과 촛대. 빛의 자리를 따라 움직인다
export function makeCandle(scene) {
  const g = new THREE.Group(), lathe = (p, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(p.map(v => new THREE.Vector2(...v)), 40), m); g.add(o); return o; }, wax = new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: .5, emissive: 0xff8a30, emissiveIntensity: .35 }), brass = new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 1, roughness: .42 });
  lathe([[0, -.012], [.0105, -.012], [.0112, -.10], [.0112, -.150], [0, -.150]].reverse(), wax); lathe([[0, -.150], [.034, -.147], [.040, -.141], [.036, -.146], [.012, -.156], [.007, -.166], [.007, -.196], [.011, -.200], [0, -.205]].reverse(), brass).material.side = THREE.DoubleSide;
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(.0009, .0012, .012, 6), new THREE.MeshBasicMaterial({ color: 0x1a0c06 })); wick.position.y = -.007; g.add(wick);
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(.034, .068), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 c=modelViewMatrix*vec4(0.,.012,0.,1.); c.xy+=position.xy; gl_Position=projectionMatrix*c; }',
    fragmentShader: 'varying vec2 vU; uniform float uT; void main(){ vec2 p=vec2((vU.x-.5)*2.,vU.y*1.35-.16); p.x+=(sin(uT*7.+p.y*5.)*.05+sin(uT*13.1+p.y*9.)*.03)*p.y; float w=.30*sqrt(max(p.y,0.))*pow(max(1.-p.y,0.),.72)*1.55; float a=smoothstep(w,w*.35,abs(p.x))*step(0.,p.y)*step(p.y,1.); vec3 c=mix(vec3(.10,.20,.9)*.6,vec3(4.2,1.9,.45),smoothstep(.02,.22,p.y)); c=mix(c,vec3(5.,3.2,1.2),smoothstep(w*.7,0.,abs(p.x))*smoothstep(.12,.4,p.y)); float h=exp(-dot(vec2(p.x*1.3,p.y-.38),vec2(p.x*1.3,p.y-.38))*9.)*.16; gl_FragColor=vec4(c*a+vec3(1.,.42,.10)*h,1.); }' })); flame.renderOrder = 5; g.add(flame);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 14), brass), foot = lathe([[0, .022], [.007, .020], [.010, .012], [.070, .008], [.078, .002], [.078, 0]].reverse(), brass); g.add(pole); g.place = p => { g.position.copy(p); const h = p.y - .20 - FLOOR; pole.scale.y = h; pole.position.y = -.20 - h / 2; foot.position.y = FLOOR - p.y; };
  g.traverse(o => { o.castShadow = false; o.frustumCulled = false; }); g.visible = false; scene.add(g); return g;
}

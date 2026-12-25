import * as THREE from 'three';
import { U, HEAD } from './look.js';
// 바다: 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽는다. 해의 반짝임은 물결 기울기의 분포로 계산하고, 물가에는 밀려드는 물마루와 거품을 얹는다.
export class Sea {
  constructor(scene, hidden) {
    this.scene = scene; this.hidden = hidden; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4();
    const uniforms = { ...U, uM: { value: this.rt.texture }, uTM: { value: this.mat } };
    const g = new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: 'uniform mat4 uTM; varying vec4 vS; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=uTM*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM;\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0047+vec2(uT*.0018,uT*.0011)).xy-.5, b=texture2D(uWN,p.yx*.0173+vec2(-uT*.0046,uT*.0033)).yx-.5, c=texture2D(uWN,p*.071+vec2(uT*.013,-uT*.010)).xy-.5, e=texture2D(uWN,p.yx*.29+vec2(uT*.031,uT*.027)).yx-.5, f=texture2D(uWN,p*1.07+vec2(-uT*.06,uT*.05)).xy-.5;
        return a*.55+b*.80+c*.62*exp(-d*.0011)+e*.42*exp(-d*.008)+f*.24*exp(-d*.04); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; float sd=shoreD(vW.xz)-uTide*9.; vec2 s=slope(vW.xz,d);
        float shal=smoothstep(90.,0.,sd);
        // 밀려드는 물마루: 물가와 나란한 줄이 20m 간격으로 다가와 부서진다
        float wn=texture2D(uN,vW.xz*.0043).r, wm=texture2D(uN,vW.xz*.021+uT*.004).g, wf=texture2D(uN,vW.xz*.11+vec2(uT*.012,-uT*.009)).b, wx=texture2D(uN,vW.xz*.47-uT*.011).r; float ph=sd/21.+uT*.135+wn*3.2, cr=fract(ph), id=floor(ph); float sandy=max(max(smoothstep(-640.,-760.,vW.x)*smoothstep(-330.,-220.,vW.z)*smoothstep(-2300.,-2000.,vW.x),smoothstep(260.,120.,distance(vW.xz,vec2(-1700.,2560.)))),smoothstep(110.,50.,distance(vW.xz,vec2(-230.,-390.)))); float amp=mix(.10,1.,sandy)*smoothstep(.42,.66,texture2D(uN,vW.xz*.0061+id*.37).g*.6+wm*.4+.14*shal);
        float crest=smoothstep(.0,.05,cr)*smoothstep(.34,.05,cr)*amp*smoothstep(78.,38.,sd)*smoothstep(-6.,3.,sd); s*=1.+1.1*crest;
        float calm=.27; vec3 n=normalize(vec3(s.x*calm,1.,s.y*calm)); float c=max(dot(n,V),0.), F=.02+.88*pow(1.-c,4.6); F*=mix(.72,.94,max(uNight,uLow))*mix(1.,.88,smoothstep(100.,1800.,d));
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<7;i++){ float k=(float(i)-3.+jit*.9)/3.; vec2 o=vec2(side*.030*(1.-.6*far), along*.18*(1.-.55*far)+k*(.012+.045*far)); float g=exp(-k*k*1.6); vec2 q=uv+o; q=clamp(q,.002,.998); R+=min(textureLod(uM,q,.6+far*1.0).rgb,vec3(1.6))*g; w+=g; } R/=w;
        float dl=max(uSun.y,0.); vec3 deep=vec3(.006,.050,.088)*(uZen*1.6+uHor*.5+uSunC*.13*dl)+vec3(.0010,.0020,.0036);
        vec3 shalC=vec3(.030,.135,.120)*(uZen*1.1+uHor*.6+uSunC*.22*dl), bed=vec3(.055,.045,.030)*(uHor*.7+uZen+uSunC*.25*dl); vec3 body=mix(deep,shalC,smoothstep(75.,14.,sd)*.80); body=mix(body,bed,smoothstep(16.,0.,sd)*.62); body+=shalC*crest*.9;
        vec3 col=mix(body,R,F);
        // 해의 반짝임: 거울처럼 비추는 데 필요한 기울기가 물결에 얼마나 흔한가
        if(uSun.y>-.02&&uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 need=-H.xz/max(H.y,.02); float sg=.0042+.0030*smoothstep(.02,.5,dl); vec2 e=need+s*(.30*(1.-.5*far)); float p=exp(-dot(e,e)/(2.*sg))/(6.283*sg); float sp=.35+1.9*pow(texture2D(uN,vW.xz*vec2(.31,.31)+uT*.05).r,3.)*exp(-d*.004)+1.6*pow(h21(floor(vW.xz*.6)+floor(uT*7.)),14.)*exp(-d*.0012)+.45*far; float Fh=.02+.98*pow(1.-max(dot(H,V),0.),5.); col+=min(uSunC*p*Fh*sp/(4.*max(V.y,.035)*1.6),mix(vec3(5.,4.6,4.),vec3(2.9,1.5,.62),uLow)); }
        // 거품: 바위 밑의 흰 물, 부서지는 물마루, 물러가며 남는 그물 무늬
        float lace=smoothstep(.50,.80,wf*.55+wx*.45+.05); float ew=mix(6.+20.*smoothstep(.35,.75,wm),9.,sandy); float edge=smoothstep(ew,.5,sd+3.*sin(uT*.55+wn*22.)+4.*(wm-.5))*(.40+.60*lace); float wash=smoothstep(46.,8.,sd)*smoothstep(.62,.05,cr)*amp*lace*.55; float brk=crest*smoothstep(.36,.60,wf*.6+wx*.5)*1.15; float far2=smoothstep(3200.,1200.,d); float cap=smoothstep(.79,.86,texture2D(uN,vW.xz*.013+uT*.0045).r*.55+wf*.45)*exp(-d*.0009)*.42*smoothstep(80.,200.,sd);
        float foam=clamp(max(edge,brk+wash)*mix(.55,1.,far2)+cap,0.,1.)*step(-14.,sd); vec3 fc=vec3(.80,.86,.88)*(uHor*.55+uZen*.75+uSunC*(.20*dl+.045)+vec3(.010,.014,.024)*uNight*2.); col=mix(col,fc,foam*.88);
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.scale.setScalar(68000); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  render(renderer, cam) {
    const y0 = U.uTide.value; this.mesh.position.set(cam.position.x, y0, cam.position.z); this.mesh.updateMatrixWorld();
    const v = this.cam, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot), py = 2 * y0 - p.y;
    v.position.set(p.x, py, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(p.x + look.x, py - look.y, p.z + look.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y0 - .05).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, Q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(Q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const vis = this.hidden.map(o => o.visible); this.hidden.forEach(o => o.visible = false); this.mesh.visible = false; const old = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); renderer.shadowMap.needsUpdate = false;
    this.hidden.forEach((o, i) => o.visible = vis[i]); this.mesh.visible = true;
  }
}

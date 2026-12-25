import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { YW } from './geo.js';
// 석촌호수와 한강: 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽는다 (광안대교 페이지의 바다를 잔잔한 물로 고침)
export class Lake {
  constructor(scene, hidden) {
    this.scene = scene; this.hidden = hidden; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4();
    const uniforms = { ...U, uM: { value: this.rt.texture }, uTM: { value: this.mat }, uSunC: { value: new THREE.Vector3() } }; this.u = uniforms;
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: 'uniform mat4 uTM; varying vec4 vS; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=uTM*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM; uniform vec3 uSunC;\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0061+vec2(uT*.0014,uT*.0009)).xy-.5, b=texture2D(uWN,p.yx*.0213+vec2(-uT*.0036,uT*.0026)).yx-.5, c=texture2D(uWN,p*.083+vec2(uT*.010,-uT*.008)).xy-.5, e=texture2D(uWN,p.yx*.31+vec2(uT*.022,uT*.019)).yx-.5;
        return (a*.35+b*.5+c*.55*exp(-d*.0016)+e*.45*exp(-d*.010))*(.55+.9*texture2D(uN,p*.0035+uT*.0004).r); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d); vec3 n=normalize(vec3(s.x*.22,1.,s.y*.22));
        float c=max(dot(n,V),0.), F=.025+.86*pow(1.-c,4.2);
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<7;i++){ float k=(float(i)-3.+jit*.9)/3.; vec2 o=vec2(side*.022*(1.-.6*far), along*.13*(1.-.55*far)+k*(.006+.034*far)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.4+far*.9).rgb,vec3(5.))*g; w+=g; } R/=w;
        vec3 deep=vec3(.010,.052,.046)*(uZen*1.5+uHor*.5+uSunC*.13*max(uSun.y,0.))+vec3(.0010,.0016,.0018); deep*=.8+.5*texture2D(uN,vW.xz*.004).g;
        vec3 col=mix(deep,R,F); vec3 H=normalize(V+uSun); float nh=max(dot(normalize(vec3(s.x*.34,1.,s.y*.34)),H),0.); col+=uSunC*(pow(nh,700.)*1.8+pow(nh,90.)*.04)*smoothstep(-.01,.05,uSun.y);
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.scale.setScalar(16000); this.mesh.position.y = YW; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  render(renderer, cam) {
    const v = this.cam, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot), y = 2 * YW - p.y;
    v.position.set(p.x, y, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(p.x + look.x, y - look.y, p.z + look.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // 수면 아래를 잘라내는 비스듬한 가까운 면
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YW - .05).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, Q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(Q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const vis = this.hidden.map(o => o.visible); this.hidden.forEach(o => o.visible = false); this.mesh.visible = false; const old = renderer.getRenderTarget(), px = U.uPx.value, sh = renderer.shadowMap.needsUpdate; U.uPx.value = px * 1.6; renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); U.uPx.value = px; renderer.shadowMap.needsUpdate = sh;
    this.hidden.forEach((o, i) => o.visible = vis[i]); this.mesh.visible = true;
  }
}

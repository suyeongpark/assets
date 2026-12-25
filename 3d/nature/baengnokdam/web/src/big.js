import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
// 넓은 땅의 무늬. 512칸짜리 공용 노이즈를 멀리까지 깔면 격자처럼 되풀이되어 보이므로, 2048칸에 굵기가 다른 네 무늬를 겹쳐 한 번 구워 둔다.
// 한 장을 5.4km에 펴면 빨강, 초록, 파랑, 투명 자리의 얼룩 크기는 540m, 146m, 41m, 12m쯤이다
export function bigNoise(renderer) {
  const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: `precision highp int; varying vec2 vU;
    vec2 gr(ivec2 c, int p, uint k){ c=ivec2((c.x%p+p)%p,(c.y%p+p)%p); uint h=uint(c.x)*374761393u+uint(c.y)*668265263u+k*2246822519u; h=(h^(h>>13u))*1274126177u; h^=h>>16u; h*=2654435761u; float a=float(h>>8u)*(6.2831853/16777216.); return vec2(cos(a),sin(a)); }
    float gn(vec2 x, int p, uint k){ vec2 i=floor(x), f=x-i, u=f*f*f*(f*(f*6.-15.)+10.); ivec2 c=ivec2(i); return mix(mix(dot(gr(c,p,k),f),dot(gr(c+ivec2(1,0),p,k),f-vec2(1,0)),u.x),mix(dot(gr(c+ivec2(0,1),p,k),f-vec2(0,1)),dot(gr(c+ivec2(1,1),p,k),f-vec2(1,1)),u.x),u.y); }
    float fb(int p, int n, uint k){ float s=0., a=1.; for(int i=0;i<n;i++){ s+=a*gn(vU*float(p),p,k+uint(i)*7u); a*=.56; p*=2; } return clamp(.5+s*.52,0.,1.); }
    void main(){ gl_FragColor=vec4(fb(10,7,11u),fb(37,5,101u),fb(130,3,211u),fb(430,2,307u)); }` }));
  renderer.setRenderTarget(rt); q.render(renderer); renderer.setRenderTarget(null); q.material.dispose(); q.dispose(); return rt.texture;
}

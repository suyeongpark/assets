// 셰이더가 함께 쓰는 조각. 공 위의 점 p는 천체에 붙은 좌표(x 본초 자오선, y 동경 90도, z 북극)의 단위 벡터다
export const NOISE = `
#define PI 3.14159265
vec3 h33(ivec3 q, int s){ uvec3 v=uvec3(q+ivec3(s*17,s*59,s*83)+4096); v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v)*(1./4294967295.); }
// 기울기 노이즈: x 값, yzw 기울기
vec4 noised(vec3 x){ ivec3 i=ivec3(floor(x)); vec3 w=x-floor(x), u=w*w*w*(w*(w*6.-15.)+10.), du=30.*w*w*(w*(w-2.)+1.);
  #define G(a,b,c) (h33(i+ivec3(a,b,c),0)*2.-1.)
  vec3 ga=G(0,0,0), gb=G(1,0,0), gc=G(0,1,0), gd=G(1,1,0), ge=G(0,0,1), gf=G(1,0,1), gg=G(0,1,1), gh=G(1,1,1);
  float va=dot(ga,w), vb=dot(gb,w-vec3(1,0,0)), vc=dot(gc,w-vec3(0,1,0)), vd=dot(gd,w-vec3(1,1,0)), ve=dot(ge,w-vec3(0,0,1)), vf=dot(gf,w-vec3(1,0,1)), vg=dot(gg,w-vec3(0,1,1)), vh=dot(gh,w-vec3(1));
  float v=va+u.x*(vb-va)+u.y*(vc-va)+u.z*(ve-va)+u.x*u.y*(va-vb-vc+vd)+u.y*u.z*(va-vc-ve+vg)+u.z*u.x*(va-vb-ve+vf)+(-va+vb+vc-vd+ve-vf-vg+vh)*u.x*u.y*u.z;
  vec3 d=ga+u.x*(gb-ga)+u.y*(gc-ga)+u.z*(ge-ga)+u.x*u.y*(ga-gb-gc+gd)+u.y*u.z*(ga-gc-ge+gg)+u.z*u.x*(ga-gb-ge+gf)+(-ga+gb+gc-gd+ge-gf-gg+gh)*u.x*u.y*u.z+du*(vec3(vb,vc,ve)-va+u.yzx*vec3(va-vb-vc+vd,va-vc-ve+vg,va-vb-ve+vf)+u.zxy*vec3(va-vb-ve+vf,va-vb-vc+vd,va-vc-ve+vg)+u.yzx*u.zxy*(-va+vb+vc-vd+ve-vf-vg+vh));
  return vec4(v,d); }
float noise(vec3 x){ return noised(x).x; }
// 겹친 노이즈. 값은 대략 -1..1
vec4 fbm(vec3 p, int n){ vec4 s=vec4(0.); float a=.9, f=1.; for(int i=0;i<n;i++){ vec4 v=noised(p*f+float(i)*7.13); s+=a*vec4(v.x,v.yzw*f); a*=.5; f*=2.03; } return s; }
vec3 at(float lon, float lat){ lon*=PI/180.; lat*=PI/180.; return vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat)); }
float arc(vec3 a, vec3 b){ return 2.*asin(min(1.,.5*distance(a,b)))*180./PI; }   // 두 점의 각거리[도]
`;
// 안쪽에서 본 등장방형 그림의 자리. 경도 -180도에서 끊긴 곳에 줄이 생기지 않게 변화량을 따로 구한다
export const EQUI = `
vec4 equi(sampler2D t, vec3 p, float row, float rows){ vec2 u=vec2(atan(p.y,p.x)/(2.*PI)+.5,acos(clamp(p.z,-1.,1.))/PI); vec2 a=dFdx(u), b=dFdy(u); a.x=fract(a.x+.5)-.5; b.x=fract(b.x+.5)-.5; float v=clamp(u.y,.0005,.9995); vec2 k=vec2(1.,1./rows); return textureGrad(t,vec2(u.x,1.-(row+v)/rows),a*k,b*k*vec2(1.,-1.)); }
float slope(float x){ x=(x*255.-128.)/127.; return x*abs(x); }
`;

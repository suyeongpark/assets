// 옛 사진: 1900년대 초의 유리 건판 사진. 파랑에 민감해 하늘이 희고, 입자와 긁힘이 있다
const PHOTO = `const vec3 OR=vec3(.17,.35,.48); float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float soft(float l){ vec2 o=uR*exp2(l); return dot(textureLod(tHalf,vU+o*vec2(.5,1.),l).rgb+textureLod(tHalf,vU+o*vec2(-1.,.5),l).rgb+textureLod(tHalf,vU+o*vec2(-.5,-1.),l).rgb+textureLod(tHalf,vU+o*vec2(1.,-.5),l).rgb,OR)*.25; }
void main(){ vec2 c=gl_FragCoord.xy/uS, z=(vU-.5)*vec2(1.,.92)*2., S=1./(uR); float r=length(z), rad=.8+4.2*pow(r*.72,4.), L=0.; for(int i=0;i<14;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/14.)*rad; L+=dot(texture2D(tSrc,vU+vec2(cos(a),sin(a))*q*uR).rgb,OR); } L/=14.;
  // 밝은 곳이 번지고, 어두운 장면은 오래 연 셔터처럼 밝힌다. 당시 건판은 파랑에 민감해 하늘이 희게 날아간다
  float g=dot(textureLod(tHalf,vec2(.5),20.).rgb,OR), s3=soft(2.5), s5=soft(4.5); L=mix(L,s3,.22)+max(s5-.38,0.)*.25; if(inv(vU)<=0.) L=mix(L,1.,smoothstep(.12,.5,s3)*.30); L=pow(clamp(L*1.06,1e-4,1.2),clamp(mix(1.,log(.50)/log(clamp(g,.02,.9)),.85),.33,1.3));
  float n1=texture2D(uN,vU*vec2(1.3,.9)+.2).r, n2=texture2D(uN,vU*vec2(5.,3.6)+.6).g; L*=1.-.60*smoothstep(.62,1.5,r+(n1-.5)*.35); L=mix(L,L*L*(3.-2.*L),.9)*.96+.03;
  float t=floor(uT*12.), gr=h(c*.8+t*17.)+h(floor(c/1.7)+t*31.)-1.; L+=gr*.080*(.35+L*(1.-L)*2.6);
  L+=smoothstep(.60,.80,n1*.6+n2*.4)*.05-smoothstep(.58,.78,texture2D(uN,vU*.8+.55).b)*.07;
  // 유리판의 흠: 휘어진 긁힘 몇 줄, 먼지, 가장자리의 들뜬 유제
  for(int i=0;i<4;i++){ float k=float(i)+2., a=h(vec2(k,3.))*3.14, y=dot(c-S*vec2(h(vec2(k,7.)),h(vec2(k,11.))),vec2(cos(a),sin(a))), x=dot(c-S*vec2(h(vec2(k,7.)),h(vec2(k,11.))),vec2(-sin(a),cos(a))); y+=x*x*.0002*(h(vec2(k,5.))-.5)*9.; float l=60.+240.*h(vec2(k,13.)); L+=(1.-smoothstep(.3,1.1,abs(y)))*smoothstep(l,l*.6,abs(x))*smoothstep(.40,.62,texture2D(uN,vec2(x*.013,k*.37)).r)*.13; }
  vec2 b=floor(c/90.), q=(b+.15+.7*vec2(h(b),h(b+9.)))*90.; float w=h(b+4.); L+=(w>.80?1.:0.)*(1.-smoothstep(.5,1.+2.2*h(b+2.),length((c-q)*vec2(1.,.6+w))))*(h(b+6.)>.35?.35:-.3);
  float e=min(min(vU.x,1.-vU.x)*S.x,min(vU.y,1.-vU.y)*S.y)+(n2-.5)*26.+(texture2D(uN,c*.009).r-.5)*10.; float pe=smoothstep(.42,.62,texture2D(uN,vU*vec2(2.1,1.7)+.13).g); L=mix(L,.34+.2*n1,(1.-smoothstep(0.,7.,e))*.45*pe); L-=(1.-smoothstep(6.,44.,e))*.05;
  L=clamp(L,0.,1.); vec3 o=L<.5?mix(vec3(.072,.059,.055),vec3(.468,.420,.382),L*2.):mix(vec3(.468,.420,.382),vec3(.945,.912,.862),L*2.-1.); gl_FragColor=vec4(o,1.); }`;

export default { name: '옛 사진', plan: ['half', 'photo'], steps: { photo: [PHOTO] } };

// 유리 너머의 방. 유리 면에서 눈길을 안으로 이어 벽, 바닥, 천장, 진열대, 마네킹에 닿는 자리를 셈한다(실제 부재는 없다)
export const SHOP = { pars: `
// a: 유리 위의 자리(가로, 바닥에서의 높이) [m], d: 눈길(가로, 위, 안쪽), box: 방의 폭과 높이와 깊이
vec3 inside(vec2 a, vec3 d, vec3 box, float lobby){
  float id=floor(a.x/box.x), s=h21(vec2(id,3.7)), s2=h21(vec2(id,9.1)); vec3 p=vec3(a.x-id*box.x,a.y,0.), wall=mix(mix(vec3(.62,.54,.42),vec3(.30,.36,.38),step(.45,s)),vec3(.60,.28,.20),step(.82,s)); wall=mix(wall,vec3(.50,.47,.42),lobby);
  float tx=(d.x>0.?box.x-p.x:-p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty=(d.y>0.?box.y-p.y:-p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz=box.z/max(d.z,1e-3), t=min(tx,min(ty,tz)); vec3 h=p+d*t, c; float dp=exp(-h.z*.10);
  if(t==ty){ if(d.y>0.){ vec2 g=abs(fract(h.xz/vec2(1.5,1.4))-.5); c=vec3(.50,.48,.45)+vec3(1.,.88,.68)*3.*smoothstep(.13,.05,length(g)); } else { float pl=mix(1.,.82+.3*h21(floor(h.xz/vec2(.2,1.6))),step(s2,.6)); c=mix(vec3(.34,.24,.15),vec3(.45,.44,.42),step(.6,s2))*pl; c+=vec3(1.,.9,.72)*.16*smoothstep(.5,.1,length(fract(h.xz/vec2(1.5,1.4))-.5)); } }
  else { vec2 w=t==tz?h.xy:vec2(h.z,h.y); c=wall*(.75+.35*smoothstep(0.,box.y,w.y)); vec2 g=w/vec2(.24,.46), f=fract(g); float r=h21(floor(g)+id*7.), on=step(.35,w.y)*step(w.y,2.6)*(1.-lobby)*step(.25,s2); float it=step(.12,f.x)*step(f.x,.86)*step(f.y,.35+.5*r)*step(.12,r); vec3 pc=mix(vec3(r,fract(r*7.3),fract(r*3.1))*.75+.12,vec3(.75,.70,.62),.35); c=mix(c,mix(mix(c*.55,vec3(.36,.24,.14),step(.90,f.y)),pc,it),on);
    float sg=smoothstep(.5,.46,abs(w.y-3.25))*step(abs(fract(w.x/3.)-.5),.36)*(1.-lobby); c=mix(c,vec3(1.,.90,.70)*1.5,sg*.55); if(lobby>.5) c*=.82+.25*h21(floor(w/vec2(1.2,.8)))+.5*smoothstep(.08,.0,abs(fract(w.x/4.8)-.5)*4.8-.06); }
  // 진열창 바로 안: 단 위의 마네킹과 물건, 그 안쪽의 사람
  for(int i=0;i<2;i++){ float z=i==0?3.1:.75; if(lobby>.5&&i==1) continue; float tt=z/max(d.z,1e-3); if(tt>t) continue; vec3 q=p+d*tt; float sp=i==0?2.3:1.35, k=floor(q.x/sp), r=h21(vec2(k+id*31.,float(i)*5.+2.)); if(r<(i==0?.45:.30)) continue; float bx=q.x-(k+.5+(r-.65)*.4)*sp-(i==0?.35*sin(uT*.25+r*30.):0.), y0=i==0?0.:.42, y=q.y-y0, m;
    if(i==1&&r>.78){ float hh=.35+.7*fract(r*13.); m=step(abs(bx),.24)*step(q.y,y0+hh); if(m>0.) c=mix(vec3(.70,.62,.50),vec3(fract(r*31.),fract(r*17.),fract(r*23.))*.6+.1,step(.55*hh,y)); continue; }
    float wd=y<.82?.115+.03*step(.0,y):y<1.42?.17+.05*smoothstep(.95,1.35,y):y<1.50?.05:.10*sqrt(max(0.,1.-pow((y-1.62)/.13,2.))); if(y<.82) wd*=step(.012,abs(bx)); m=step(abs(bx),wd)*step(0.,y); if(i==1) m=max(m,step(q.y,y0)*step(abs(bx),.42)); if(m>0.){ vec3 cl=vec3(fract(r*31.),fract(r*17.),fract(r*23.)); c=y<0.?vec3(.55,.52,.47):y>1.45?(i==0?mix(vec3(.55,.38,.28),vec3(.05,.04,.03),step(1.65,y)):vec3(.72,.70,.66)):y<.82?cl.zxy*.25+.03:cl*.55+.06; c*=.8+.35*smoothstep(wd,0.,abs(bx)); } }
  return c*(.55+.45*dp); }
`,
  // h0: 바닥에서 잰 높이, box: 방, lob: 로비인지, day: 낮의 밝기
  of: (h0, box, lob, day = '.30', night = '.95') => ({ pars: SHOP.pars, albedo: `vec3 sv=normalize(cameraPosition-vW), sn=normalize(vec3(vN0.x,0.,vN0.z)+1e-5); sn*=dot(sn,sv)<0.?-1.:1.; vec3 st=vec3(-sn.z,0.,sn.x); vec3 inn=inside(vec2(dot(vW,st),${h0}),vec3(-dot(sv,st),-sv.y,max(dot(sv,sn),.02)),${box},${lob}); float fr=1.-pow(1.-max(dot(sv,sn),0.),4.); diffuseColor.rgb=vec3(.012);`,
    rough: 'roughnessFactor=.06;', emit: `totalEmissiveRadiance+=inn*fr*(${day}*(uHor.g*1.5+.12)+${night}*uLamp);` }) };

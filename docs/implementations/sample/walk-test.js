// 고양이를 1분 동안 아무렇게나 걷게 해 벽을 뚫거나 끼는 곳을 찾는다. 그리지 않고 셈만 하므로 금방 끝난다
// hero를 window.__scene에 넣고 시험용으로 빌드해(VITE_TEST=1 npx vite build --outDir /tmp/sample-test) 연 뒤, 보고 싶은 자리에서 콘솔에 붙여 넣는다
// 뚫림은 0이어야 한다. 되돌아간 수는 끼이거나 떨어져 안전한 자리로 옮긴 수이고, 까닭은 hero.why에 남는다
const h = __scene.hero; await h.start(); const P = h.pos, a = P.clone(), b = P.clone(), d = P.clone(), draw = h.update; h.update = () => {};
let through = 0, climbs = 0, was = false; const lost = h.lost ?? 0;
for (let i = 0; i < 3600; i++) {
  if (i % 60 === 0) h.cam.yaw = Math.random() * 6.28;
  h.step(1 / 60, { x: 0, y: 1, run: i % 600 > 400, tap: i % 200 === 0 }); const on = !!h.S.climb; if (on && !was) climbs++;
  b.copy(P); b.y += .24; const l = d.subVectors(b, a).length(); if (i && !on && !was && l > 1e-4 && l < .5 && h.solid.ray(a, d.multiplyScalar(1 / l), l, false)) through++;      // 앞 자리와 지금 자리 사이에 벽이 있으면 뚫린 것이다
  a.copy(b); was = on;
}
h.update = draw; console.log({ 뚫림: through, 벽을_탄_수: climbs, 지붕에_오른_수: h.topped ?? 0, 되돌아간_수: (h.lost ?? 0) - lost });

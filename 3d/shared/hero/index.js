// 주인공 동물의 모양과 몸짓. 가까이서 보므로 배경용인 animals.js보다 자세하다. ../character/가 만들고 움직인다. 1 단위 = 1m, 앞은 +x
//   const body = new Kestrel(std, { emit });  for (const _ of body.build()) …;  scene.add(body.root)
//             build()는 조금씩 만드는 생성기다. 다 돌려야 쓸 수 있다
//   화면마다  body.pose(dt, 상태)      상태는 ../character/move/가 만든다
//   std       페이지의 재질 함수 (옵션, patch 옵션) => 재질
//   emit      밤에도 어렴풋이 보이게 더할 빛의 코드(페이지의 것)
// 새 동물은 { build, root, pose, eye(위치), KIND(움직임과 크기) }를 갖추면 된다. 새는 Bird에 FORM을, 고양이는 Cat에 COAT를 적는다
export { Kestrel } from './kestrel.js';
export { Gull } from './gull.js';
export { Crane } from './crane.js';
export { Cat, Mackerel, Calico } from './cat.js';

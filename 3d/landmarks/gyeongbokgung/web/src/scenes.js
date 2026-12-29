// 명장면의 값. 자리와 크기는 세계 좌표(x 동쪽, y 위, -z 북쪽, 미터), sun과 frame은 화면의 자리(왼쪽 아래가 0, 0). 값마다의 뜻은 3d/shared/style/scene.js의 맨 위 주석
export const SCENES = {
  // 해 질 무렵의 쪽빛 하늘과 못 사이에 볕을 받은 돌기둥이 살구빛으로 선 경회루
  명장면: {
    cam: [-128, 2.6, -363], to: [-108, 7.6, -416], fov: 47, hour: 17.5, near: [40, 130],
    at: [-98, 7, -416], atR: [30, 14, 28], man: [0, -99, 0], manR: [1, 1, 1],
    sun: [-.05, .42], sky: [0xf3d7b0, 0x6f9ed0, 0x1f3f8c], cloud: [0xe9d4cf, 0x4668ac], air: [0xe8ccb4, 0x6d88bc], lit: [1.28, 1.06, .84], shade: [.60, .74, 1.18], deep: 0x0a1230,
    tune: [.54, .28, .08, 260], leaf: [0, 0, 0, 0], frame: [.58, .50, .40, .90], leafTone: [.60, 1.0, .80, .5], hue: [0, 0, .3], streak: [.7, 1.7],
    sea: [-1.33, .12, .20, .36], seaLit: 0x9db8e6, seaDeep: 0x14306e, stone: 1, roof: [0x34447e, .85],
    tall: { cam: [-160, 3, -363], to: [-99.5, 7, -414], fov: 73, ratio: .46, free: .25 },
  },
};

// 명장면의 값. 자리와 크기는 세계 좌표(x 동쪽, y 위, -z 북쪽, 미터), sun과 frame은 화면의 자리(왼쪽 아래가 0, 0). 값마다의 뜻은 3d/shared/style/scene.js의 맨 위 주석
export const SCENES = {
  // 다홍빛 하늘 아래 막 떠오른 해가 푸른 바다에 금빛 길을 놓는 새벽
  명장면: {
    cam: [-1330, 5, 1010], to: [-60, 118, 200], fov: 36, hour: 6.3, near: [700, 2600],
    at: [250, 60, 60], atR: [330, 200, 400], man: [0, -9999, 0], manR: [1, 1, 1],
    sun: [.905, .456], sky: [0xff8a5c, 0xc85a86, 0x3a3f8a], cloud: [0xff9f7c, 0x6a4a94], air: [0xff9870, 0x7a68a8], lit: [1.05, 1.02, .92], shade: [.80, .98, 1.10], deep: 0x15143a,
    tune: [.50, .20, .10, 14000], leaf: [0, 0, 0, 0], frame: [.58, .46, .46, 1.0], leafTone: [.55, 1.25, .62, .8], hue: [0, 0, .4], streak: [.6, 1.6], turn: .5,
    sea: [-.75, 1.4, .17, .33], seaLit: 0x5fc4c8, seaDeep: 0x23357e, sunC: 0xffd070, disc: [.026, 1, .7], grass: [0x4f9a6c, .85], cliff: [0xb0707c, .85], rim: [0xff9a5c, .55],
    tall: { cam: [-1400, 3.6, 700], to: [60, 118, 320], fov: 56, ratio: .46, free: .25, sun: [.76, .547] },
  },
};

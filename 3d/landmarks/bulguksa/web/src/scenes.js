// 명장면의 값. 자리와 크기는 모델 좌표(x 동쪽, y 북쪽, z 위, 미터), sun, leaf, frame은 화면의 자리(왼쪽 아래가 0, 0). 값마다의 뜻은 3d/shared/style/scene.js의 맨 위 주석
export const SCENES = {
  // 왼쪽에서 든 저녁 볕이 그늘진 석축을 지나 계단과 한복 입은 두 사람으로 이어진다
  명장면: {
    cam: [-18, -30, 1.7], to: [3, -7, 7.3], fov: 39, hour: 16.7, near: [30, 52],
    at: [-2, -14, 7], atR: [15, 14, 11], man: [-1, -24, 1], manR: [7, 5, 2.4],
    sun: [-.02, .70], sky: [0xffcf7c, 0xf0b98c, 0x7f9cc4], cloud: [0xffe0a4, 0x938fb2], air: [0xffcf86, 0x93a0bd], lit: [1.18, 1.03, .75], shade: [.70, .74, 1.06], deep: 0x120d18,
    tune: [.50, .34, .55, 90], leaf: [.8, .33, .285, 9.5], frame: [.47, .55, .34, .80],
    tall: { cam: [-19, -34, 1.8], to: [-.5, -9, 9], fov: 62, ratio: .46, free: .23 },
  },
};

import * as THREE from 'three';
// 물에 비친 모습: 장면을 수면에 뒤집어 작은 그림(rt)에 그린다. 물의 재질은 페이지마다 만들고, uM(그림)과 uTM(읽을 자리)을 받아 물결만큼 번지게 읽는다.
export const SURFACE = 'uniform mat4 uTM; varying vec4 vS; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=uTM*w; gl_Position=projectionMatrix*viewMatrix*w; }';
const p = new THREE.Vector3(), rot = new THREE.Matrix4(), look = new THREE.Vector3(), up = new THREE.Vector3(), plane = new THREE.Plane(), c = new THREE.Vector4(), Q = new THREE.Vector4();
export class Mirror {
  // hidden: 비친 모습에서 뺄 물체. this.mesh(수면)는 늘 뺀다
  constructor(scene, hidden) {
    this.scene = scene; this.hidden = hidden; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4();
    this.uniforms = { uM: { value: this.rt.texture }, uTM: { value: this.mat } };
  }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  // 카메라를 높이 y의 수면에 뒤집는다. cut: 수면에서 이만큼 아래까지는 그린다(물가에 틈이 보이지 않게)
  aim(cam, y = 0, cut = .05) {
    const v = this.cam, e = v.projectionMatrix.elements; p.setFromMatrixPosition(cam.matrixWorld); rot.extractRotation(cam.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot); up.set(0, 1, 0).applyMatrix4(rot); const py = 2 * y - p.y;
    v.position.set(p.x, py, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(p.x + look.x, py - look.y, p.z + look.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // 수면 아래를 잘라내는 비스듬한 가까운 면
    plane.normal.set(0, 1, 0); plane.constant = -y - cut; plane.applyMatrix4(v.matrixWorldInverse); c.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); Q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(Q));
    e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
  }
  // shadow: 그림자 지도를 'keep' 장면을 그릴 때 굽는다, 'here' 비친 모습을 그릴 때 굽는다(그때 숨긴 물체는 그림자가 없다)
  draw(renderer, { hide = this.mesh ? [...this.hidden, this.mesh] : this.hidden, shadow = 'here' } = {}) {
    const vis = hide.map(o => o.visible), old = renderer.getRenderTarget(), sm = renderer.shadowMap, need = sm.needsUpdate; hide.forEach(o => o.visible = false); if (shadow === 'keep') sm.needsUpdate = false;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.cam); renderer.setRenderTarget(old);
    sm.needsUpdate = shadow === 'keep' && need; hide.forEach((o, i) => o.visible = vis[i]);
  }
}

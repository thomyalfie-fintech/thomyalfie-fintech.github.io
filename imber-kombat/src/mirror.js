import * as THREE from 'three';
// Planar reflection of the wet floor: the scene is drawn once more from under the floor, small, and the floor shader shows it
// where the stone is wet. It is the first thing to go when a phone cannot keep up.
export function buildMirror(floor, hide) {
  const rt = new THREE.WebGLRenderTarget(64, 32, { type: THREE.HalfFloatType, samples: 0 }), cam = new THREE.PerspectiveCamera(), rot = new THREE.Matrix4(), dir = new THREE.Vector3(), mat = new THREE.Matrix4(), on = { value: 0 }, strength = { value: 1 }; rt.texture.generateMipmaps = false;
  floor.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tMirror: { value: rt.texture }, mMirror: { value: mat }, kMirror: on, wMirror: strength });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mMirror; varying vec4 vMirror;').replace('#include <project_vertex>', '#include <project_vertex>\nvMirror = mMirror * modelMatrix * vec4( transformed, 1. );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMirror; uniform float kMirror, wMirror; varying vec4 vMirror;').replace('#include <opaque_fragment>', `if ( kMirror > 0. ) {
      vec2 q = vMirror.xy / vMirror.w; float wet = 1. - smoothstep( .3, .85, roughnessFactor ), up = clamp( dot( normal, normalize( vViewPosition ) ), 0., 1. );
      q += vec2( roughnessFactor - .5, diffuseColor.g - .2 ) * .018; float b = .004 + .02 * ( 1. - wet );
      vec3 r = texture2D( tMirror, q ).rgb * .34 + ( texture2D( tMirror, q + vec2( 0., b ) ).rgb + texture2D( tMirror, q - vec2( 0., b ) ).rgb ) * .2 + ( texture2D( tMirror, q + vec2( b * .6, b * 2. ) ).rgb + texture2D( tMirror, q - vec2( b * .6, b * 2. ) ).rgb ) * .13;
      outgoingLight = mix( outgoingLight, min( r, vec3( 2.5 ) ), kMirror * wMirror * ( .3 + .5 * wet ) * ( .4 + .6 * pow( 1. - up, 2. ) ) );
    }\n#include <opaque_fragment>`);
  };
  return {
    rt, get on() { return on.value > 0; }, set on(v) { on.value = v ? 1 : 0; }, strength,
    size(w, h) { rt.setSize(Math.max(64, Math.round(w)), Math.max(32, Math.round(h))); },
    draw(renderer, scene, camera) {
      if (!on.value) return; camera.updateMatrixWorld(); rot.extractRotation(camera.matrixWorld); cam.position.copy(camera.position); cam.position.y *= -1;
      dir.set(0, 0, -1).applyMatrix4(rot).add(camera.position); dir.y *= -1; cam.up.set(0, 1, 0).applyMatrix4(rot); cam.up.y *= -1; cam.up.negate().negate(); cam.lookAt(dir); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const was = hide.map(o => o.visible), sh = renderer.shadowMap.autoUpdate; hide.forEach(o => { o.visible = false; }); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = sh; hide.forEach((o, i) => { o.visible = was[i]; });
    },
  };
}

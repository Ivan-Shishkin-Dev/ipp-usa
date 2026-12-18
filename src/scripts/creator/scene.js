// Draws a list of pieces from geometry.js with three.js: soft shadows on a gridded floor,
// a 6 ft person for scale, and the length, depth and height marked beside the model.
// Drag to turn it, scroll or pinch to zoom.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { bounds } from "./geometry.js";

const BACKDROP = "#eef1f5";
const INK = "#0e1424";
const MUTED = "#5b6577";
const FONT = '600 30px "Archivo Variable", Archivo, system-ui, sans-serif';

// Colors follow the photos in IPP's brochures. [color, roughness, metalness]
const LOOK = {
  // Pallet rack: blue upright frames, orange beams, galvanized wire decks.
  column: ["#1b4bbd", 0.5, 0.25], brace: ["#1b4bbd", 0.5, 0.25], foot: ["#173f9f", 0.55, 0.25],
  beam: ["#ee7a1a", 0.5, 0.2], clip: ["#d96a12", 0.5, 0.2],
  wire: ["#c5ccd4", 0.6, 0.3], rod: ["#aab3bd", 0.4, 0.6],
  pallet: ["#b98f5a", 0.9, 0], load: ["#d6c3a1", 0.85, 0],
  // Shelving: gray steel.
  post: ["#76828f", 0.5, 0.3], strap: ["#65717e", 0.5, 0.3], shelf: ["#a9b3bd", 0.5, 0.3], panel: ["#8b96a2", 0.55, 0.25],
  // Mezzanine: light gray structure with safety-yellow rails, deck edge and pallet gate.
  deck: ["#b9bfc6", 0.9, 0], frame: ["#aeb5bd", 0.6, 0.15], joist: ["#9da5ae", 0.6, 0.15],
  leg: ["#aeb5bd", 0.6, 0.15], knee: ["#a3abb4", 0.6, 0.15], plate: ["#8f98a2", 0.6, 0.15],
  rail: ["#f2c100", 0.5, 0.1], gate: ["#f2c100", 0.5, 0.1],
  // Stairs: gray stringers, open treads and landing, with safety-yellow handrails.
  tread: ["#b4bbc2", 0.75, 0.05], landing: ["#b9bfc6", 0.9, 0], stringer: ["#aeb5bd", 0.6, 0.15],
  "stair-rail": ["#f2c100", 0.5, 0.1], kick: ["#f2c100", 0.5, 0.1], "rail-post": ["#aeb5bd", 0.5, 0.25],
};
const SEE_THROUGH = { wire: 0.16 };

const VIEWS = {
  angle: new THREE.Vector3(0.66, 0.42, 1).normalize(),
  front: new THREE.Vector3(0, 0.1, 1).normalize(),
  side: new THREE.Vector3(1, 0.1, 0).normalize(),
  top: new THREE.Vector3(0, 1, 0.002).normalize(),
};
const UP = new THREE.Vector3(0, 1, 0);
const LABEL = 26; // label height on screen, in pixels

function rounded(pen, x, y, width, height, radius) {
  pen.beginPath();
  pen.roundRect(x, y, width, height, radius);
}

// A text label that always faces the viewer and keeps its size on screen.
function label(text, { plain = false } = {}) {
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d");
  pen.font = FONT;
  const width = Math.ceil(pen.measureText(text).width) + 36;
  canvas.width = width;
  canvas.height = 64;
  pen.font = FONT;
  if (!plain) {
    pen.fillStyle = "#ffffff";
    pen.strokeStyle = "rgba(14, 20, 36, 0.22)";
    pen.lineWidth = 2;
    rounded(pen, 1, 1, width - 2, 62, 14);
    pen.fill();
    pen.stroke();
  }
  pen.fillStyle = plain ? MUTED : INK;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(text, width / 2, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, sizeAttenuation: false }));
  sprite.renderOrder = 10;
  sprite.userData.aspect = width / 64;
  return sprite;
}

// A 6 ft person in work clothes and a hard hat. All coordinates are in feet.
function figure() {
  const person = new THREE.Group();
  const cloth = color => new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
  const jacket = cloth("#3f587a");
  const trousers = cloth("#27324a");
  const boots = cloth("#1a2133");
  const skin = cloth("#b9c2cb");
  const helmet = cloth("#f4f5f7");
  const oval = (material, x, y, z, rx, ry, rz) => {
    const part = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), material);
    part.scale.set(rx, ry, rz);
    part.position.set(x, y, z);
    person.add(part);
  };
  const limb = (material, radius, a, b) => {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start);
    const part = new THREE.Mesh(new THREE.CapsuleGeometry(radius, axis.length(), 4, 12), material);
    part.position.lerpVectors(start, end, 0.5);
    part.quaternion.setFromUnitVectors(UP, axis.normalize());
    person.add(part);
  };
  oval(trousers, 0, 3.04, 0, 0.55, 0.39, 0.34);
  oval(jacket, 0, 3.98, 0, 0.65, 1.03, 0.38);
  oval(jacket, 0, 3.42, 0, 0.56, 0.41, 0.35);
  oval(skin, 0, 5.03, 0, 0.19, 0.3, 0.19);
  oval(skin, 0, 5.47, 0.03, 0.31, 0.42, 0.35);
  oval(helmet, 0, 5.69, 0, 0.36, 0.31, 0.4);
  oval(helmet, 0, 5.65, 0.08, 0.4, 0.05, 0.49);
  for (const s of [-1, 1]) {
    const ankle = [s * 0.36, 0.28, s * 0.12];
    const knee = [s * 0.31, 1.6, 0.07 + s * 0.08];
    limb(trousers, 0.22, [s * 0.26, 3.04, 0], knee);
    limb(trousers, 0.18, knee, ankle);
    oval(boots, ankle[0], 0.165, ankle[2] + 0.12, 0.21, 0.165, 0.38);
    const elbow = [s * 0.8, 3.84, -0.07];
    limb(jacket, 0.18, [s * 0.55, 4.62, 0], elbow);
    limb(jacket, 0.145, elbow, [s * 0.79, 3.08, 0.12]);
    oval(skin, s * 0.79, 2.9, 0.14, 0.115, 0.22, 0.14);
  }
  person.traverse(part => { if (part.isMesh) part.castShadow = true; });
  return person;
}

// The floor: one-foot grid lines with a heavier line every five, fading out toward the edge.
function floorMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      radius: { value: 50 },
      origin: { value: new THREE.Vector2() },
      ground: { value: new THREE.Color("#e3e7ec") },
      line: { value: new THREE.Color("#9aa5b3") },
    },
    vertexShader: `
      uniform float radius;
      varying vec2 at;
      void main() {
        // The plane is one unit wide and scaled up, so turn its corners into feet.
        at = position.xy * radius * 2.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float radius;
      uniform vec2 origin;
      uniform vec3 ground;
      uniform vec3 line;
      varying vec2 at;
      float grid(vec2 p) {
        vec2 width = fwidth(p);
        vec2 near = abs(fract(p - 0.5) - 0.5) / width;
        float crowded = smoothstep(0.25, 0.7, max(width.x, width.y));
        return (1.0 - min(min(near.x, near.y), 1.0)) * (1.0 - crowded);
      }
      void main() {
        vec2 p = at - origin;
        float lines = max(grid(p) * 0.4, grid(p / 5.0) * 0.8);
        float fade = 1.0 - smoothstep(0.45, 1.0, length(at) / radius);
        gl_FragColor = vec4(mix(ground, line, lines), fade);
        #include <colorspace_fragment>
      }`,
  });
}

export function createScene(canvas, { reducedMotion = false, onView } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKDROP);
  // A plain lit room for the steel to reflect, so painted and galvanized parts read as metal.
  const rooms = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = rooms.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.4;
  room.dispose();
  rooms.dispose();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8f9aa8", 1.1));
  const sun = new THREE.DirectionalLight("#ffffff", 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const fill = new THREE.DirectionalLight("#dbe8ff", 0.6);
  fill.position.set(8, 5, -7);
  scene.add(sun, sun.target, fill);

  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMaterial());
  grid.rotation.x = -Math.PI / 2;
  grid.renderOrder = -2;
  const shade = new THREE.Mesh(flat, new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }));
  shade.receiveShadow = true;
  shade.renderOrder = -1;
  scene.add(grid, shade);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 4000);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = false;
  controls.zoomSpeed = 0.8;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map();
  const material = part => {
    if (!materials.has(part)) {
      const [color, roughness, metalness] = LOOK[part] ?? ["#8a95a3", 0.6, 0.2];
      const opacity = SEE_THROUGH[part] ?? 1;
      materials.set(part, new THREE.MeshStandardMaterial({ color, roughness, metalness, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }));
    }
    return materials.get(part);
  };

  let model = null;
  let corners = [];
  let labels = [];
  let zoom = 1;
  let queued = 0;
  let moving = 0;
  let placing = false;

  function render() {
    if (queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      renderer.render(scene, camera);
    });
  }

  const facing = () => camera.position.clone().sub(controls.target).normalize();

  // How far back the camera must be, looking along `direction`, for the whole model to fit.
  const right = new THREE.Vector3();
  const above = new THREE.Vector3();
  const offset = new THREE.Vector3();
  function fit(direction) {
    right.crossVectors(UP, direction).normalize();
    above.crossVectors(direction, right);
    const full = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const horizontal = full * camera.aspect;
    // Leave room at the top and bottom for the size and view buttons that sit over the model.
    const vertical = full * Math.max(0.5, 1 - 120 / Math.max(1, canvas.clientHeight));
    let distance = 1;
    for (const corner of corners) {
      offset.copy(corner).sub(controls.target);
      const depth = offset.dot(direction);
      distance = Math.max(distance, depth + Math.abs(offset.dot(right)) / horizontal, depth + Math.abs(offset.dot(above)) / vertical);
    }
    return distance * 1.06;
  }

  function look(direction) {
    const distance = fit(direction) * zoom;
    placing = true;
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    camera.near = distance / 200;
    camera.far = distance * 30;
    camera.updateProjectionMatrix();
    controls.update();
    placing = false;
    render();
  }

  controls.addEventListener("change", () => {
    // Zooming by hand is kept when the model is redrawn.
    if (!placing && model) zoom = camera.position.distanceTo(controls.target) / fit(facing());
    render();
  });
  controls.addEventListener("start", () => {
    cancelAnimationFrame(moving);
    onView?.(null);
  });

  // Turn to a new viewing direction, quickly but visibly.
  function turnTo(direction) {
    cancelAnimationFrame(moving);
    const from = facing();
    const startZoom = zoom;
    if (reducedMotion || from.angleTo(direction) < 0.01) {
      zoom = 1;
      return look(direction);
    }
    const spin = new THREE.Quaternion().setFromUnitVectors(from, direction);
    const still = new THREE.Quaternion();
    const step = new THREE.Quaternion();
    const began = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - began) / 420);
      const eased = 1 - (1 - t) ** 3;
      zoom = startZoom + (1 - startZoom) * eased;
      look(from.clone().applyQuaternion(step.slerpQuaternions(still, spin, eased)).normalize());
      if (t < 1) moving = requestAnimationFrame(tick);
    };
    moving = requestAnimationFrame(tick);
  }

  function clear() {
    if (!model) return;
    model.traverse(part => {
      if (part.isInstancedMesh) part.dispose();
      if (part.isSprite) {
        part.material.map.dispose();
        part.material.dispose();
      }
      if (part.isLineSegments) {
        part.geometry.dispose();
        part.material.dispose();
      }
      if (part.isMesh && !part.isInstancedMesh) part.geometry.dispose();
    });
    scene.remove(model);
    labels = [];
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const along = new THREE.Vector3();

  function place(piece) {
    if (piece.min) {
      position.set((piece.min[0] + piece.max[0]) / 2, (piece.min[1] + piece.max[1]) / 2, (piece.min[2] + piece.max[2]) / 2);
      scale.set(piece.max[0] - piece.min[0], piece.max[1] - piece.min[1], piece.max[2] - piece.min[2]);
      turn.identity();
    } else {
      const [across, deep] = [piece.t].flat();
      along.set(piece.b[0] - piece.a[0], piece.b[1] - piece.a[1], piece.b[2] - piece.a[2]);
      position.set((piece.a[0] + piece.b[0]) / 2, (piece.a[1] + piece.b[1]) / 2, (piece.a[2] + piece.b[2]) / 2);
      scale.set(across, along.length(), deep ?? across);
      turn.setFromUnitVectors(UP, along.normalize());
    }
    return matrix.compose(position, turn, scale);
  }

  function sizeLabels() {
    const unit = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / Math.max(1, canvas.clientHeight);
    for (const sprite of labels) {
      const height = (sprite.userData.small ? LABEL * 0.8 : LABEL) * unit;
      sprite.scale.set(height * sprite.userData.aspect, height, 1);
    }
  }

  /**
   * Draw these pieces with their dimension lines. With `reset`, turn back to the starting angle;
   * otherwise the view stays where the visitor left it.
   */
  function show(pieces, { reset = false, dimensions = [] } = {}) {
    const direction = reset || !model ? VIEWS.angle.clone() : facing();
    if (reset || !model) {
      zoom = 1;
      cancelAnimationFrame(moving);
      onView?.("angle");
    }
    clear();
    model = new THREE.Group();

    const solid = pieces.filter(piece => piece.part !== "person");
    for (const [part, list] of Map.groupBy(solid, piece => piece.part)) {
      const mesh = new THREE.InstancedMesh(cube, material(part), list.length);
      list.forEach((piece, i) => mesh.setMatrixAt(i, place(piece)));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = !(part in SEE_THROUGH);
      mesh.receiveShadow = !(part in SEE_THROUGH);
      model.add(mesh);
    }

    // The person stands where the blocks from geometry.js put them, turned toward the viewer.
    const stand = pieces.filter(piece => piece.part === "person");
    if (stand.length) {
      const spot = bounds(stand);
      const person = figure();
      person.position.set((spot.min[0] + spot.max[0]) / 2, 0, (spot.min[2] + spot.max[2]) / 2);
      person.rotation.y = 0.5;
      const height = label("6 ft", { plain: true });
      height.userData.small = true;
      height.position.set(person.position.x, 6.75, person.position.z);
      labels.push(height);
      model.add(person, height);
    }

    // Dimension lines: a line with a tick at each end and the size in the middle.
    const points = [];
    for (const { from, to, out, text } of dimensions) {
      const a = new THREE.Vector3(...from);
      const b = new THREE.Vector3(...to);
      const tick = new THREE.Vector3(...out).multiplyScalar(Math.max(0.3, a.distanceTo(b) * 0.012 + 0.25));
      points.push(a, b, a.clone().add(tick), a.clone().sub(tick), b.clone().add(tick), b.clone().sub(tick));
      const size = label(text);
      size.position.copy(a).add(b).multiplyScalar(0.5);
      labels.push(size);
      model.add(size);
    }
    if (points.length) {
      const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: "#414b5e" }));
      lines.position.y = 0.03;
      model.add(lines);
    }

    // Center everything on the floor.
    const box = bounds([...pieces, ...dimensions.map(item => ({ min: item.from, max: item.to }))]);
    const { min, max } = box;
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    model.position.set(-(min[0] + max[0]) / 2, 0, -(min[2] + max[2]) / 2);
    scene.add(model);

    const half = [size[0] / 2, size[2] / 2];
    corners = [];
    for (const x of [-half[0], half[0]]) for (const y of [0, size[1] + 0.9]) for (const z of [-half[1], half[1]]) corners.push(new THREE.Vector3(x, y, z));
    controls.target.set(0, size[1] * 0.46, 0);

    const reach = Math.hypot(half[0], half[1]);
    const floor = reach * 2.6 + 30;
    grid.scale.set(floor * 2, floor * 2, 1);
    grid.material.uniforms.radius.value = floor;
    grid.material.uniforms.origin.value.set(model.position.x, -model.position.z);
    shade.scale.set(floor * 2, 1, floor * 2);

    // The shadow covers the whole model, however large.
    const cover = reach + size[1] * 0.7 + 2;
    sun.position.set(-0.5, 1, 0.62).multiplyScalar(cover * 2);
    sun.target.position.set(0, 0, 0);
    Object.assign(sun.shadow.camera, { left: -cover, right: cover, top: cover, bottom: -cover, near: 0.5, far: cover * 5 });
    sun.shadow.camera.updateProjectionMatrix();

    const sphere = Math.hypot(reach, size[1] / 2);
    controls.minDistance = sphere * 0.5;
    controls.maxDistance = sphere * 9;
    sizeLabels();
    look(direction);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    sizeLabels();
    if (model) look(facing());
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  resize();

  return {
    show,
    /** Step closer (below 1) or farther (above 1). */
    zoomBy(factor) {
      cancelAnimationFrame(moving);
      zoom = THREE.MathUtils.clamp(zoom * factor, 0.3, 3);
      look(facing());
    },
    /** Turn to "angle", "front", "side" or "top", and fit the model in view. */
    view(name) {
      if (!model || !VIEWS[name]) return;
      onView?.(name);
      turnTo(VIEWS[name].clone());
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(queued);
      cancelAnimationFrame(moving);
      clear();
      controls.dispose();
      cube.dispose();
      flat.dispose();
      grid.geometry.dispose();
      grid.material.dispose();
      shade.material.dispose();
      scene.environment.dispose();
      materials.forEach(item => item.dispose());
      renderer.dispose();
    },
  };
}

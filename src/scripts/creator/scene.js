// Draws a list of pieces from geometry.js with three.js. Drag to spin the model.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { bounds } from "./geometry.js";

const COLORS = {
  column: "#1c4fc7", brace: "#1c4fc7", beam: "#e9741b", wire: "#9ea9b6",
  post: "#6d7887", strap: "#6d7887", shelf: "#bcc5cf", panel: "#98a3b0",
  deck: "#cdb88f", frame: "#8a95a3", joist: "#9aa5b2", leg: "#8a95a3", rail: "#aeb8c4",
  gate: "#f0be00", "ladder-rail": "#f0be00", rung: "#f0be00", step: "#f0be00",
  person: "#27314a",
};
const VIEW = new THREE.Vector3(0.62, 0.4, 1).normalize();
const UP = new THREE.Vector3(0, 1, 0);

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a96a3", 2.2));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(6, 10, 8);
  const rim = new THREE.DirectionalLight("#d8e9ff", 1.2);
  rim.position.set(-8, 6, -6);
  scene.add(sun, rim);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 4000);
  const controls = new OrbitControls(camera, canvas);
  // The page keeps its scroll: the wheel doesn't zoom, and a vertical swipe on a phone scrolls.
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  canvas.style.touchAction = "pan-y";

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map();
  const material = part => {
    if (!materials.has(part)) {
      materials.set(part, new THREE.MeshStandardMaterial({
        color: COLORS[part] ?? "#8a95a3", roughness: 0.7, metalness: 0.1,
        transparent: part === "wire", opacity: part === "wire" ? 0.55 : 1,
      }));
    }
    return materials.get(part);
  };

  let model = null;
  let grid = null;
  let radius = 10;
  let zoom = 1;
  let queued = 0;

  function render() {
    if (queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      renderer.render(scene, camera);
    });
  }
  controls.addEventListener("change", render);

  // Far enough back that the whole model fits, whichever way the view is narrower.
  function frame(direction) {
    const vertical = THREE.MathUtils.degToRad(camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    const distance = (radius / Math.sin(Math.min(vertical, horizontal))) * 1.02 * zoom;
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    camera.near = distance / 100;
    camera.far = distance * 20;
    camera.updateProjectionMatrix();
    controls.update();
    render();
  }
  const facing = () => camera.position.clone().sub(controls.target).normalize();

  function clear() {
    if (model) {
      for (const mesh of model.children) mesh.dispose();
      scene.remove(model);
    }
    if (grid) {
      grid.geometry.dispose();
      grid.material.dispose();
      scene.remove(grid);
    }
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
      along.set(piece.b[0] - piece.a[0], piece.b[1] - piece.a[1], piece.b[2] - piece.a[2]);
      position.set((piece.a[0] + piece.b[0]) / 2, (piece.a[1] + piece.b[1]) / 2, (piece.a[2] + piece.b[2]) / 2);
      scale.set(piece.t, along.length(), piece.t);
      turn.setFromUnitVectors(UP, along.normalize());
    }
    return matrix.compose(position, turn, scale);
  }

  /** Draw these pieces. With `reset`, turn the view back to the starting angle. */
  function show(pieces, { reset = false } = {}) {
    const direction = reset || !model ? VIEW.clone() : facing();
    if (reset) zoom = 1;
    clear();

    const byPart = Map.groupBy(pieces, piece => piece.part);
    model = new THREE.Group();
    for (const [part, list] of byPart) {
      const mesh = new THREE.InstancedMesh(cube, material(part), list.length);
      list.forEach((piece, i) => mesh.setMatrixAt(i, place(piece)));
      mesh.instanceMatrix.needsUpdate = true;
      model.add(mesh);
    }

    // Center the model, person included, on the floor grid.
    const { min, max } = bounds(pieces);
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    model.position.set(-(min[0] + max[0]) / 2, 0, -(min[2] + max[2]) / 2);
    scene.add(model);

    const cell = Math.max(size[0], size[2]) > 60 ? 5 : 1;
    const span = Math.ceil((Math.max(size[0], size[2]) + 8) / (2 * cell)) * 2 * cell;
    grid = new THREE.GridHelper(span, span / cell, "#aeb9c6", "#d3dae2");
    scene.add(grid);

    radius = Math.hypot(...size) / 2;
    controls.target.set(0, size[1] * 0.45, 0);
    frame(direction);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (model) frame(facing());
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  resize();

  return {
    show,
    /** Step closer (below 1) or farther (above 1). */
    zoomBy(factor) {
      zoom = THREE.MathUtils.clamp(zoom * factor, 0.35, 2.5);
      frame(facing());
    },
    resetView() {
      zoom = 1;
      frame(VIEW.clone());
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(queued);
      clear();
      controls.dispose();
      cube.dispose();
      materials.forEach(item => item.dispose());
      renderer.dispose();
    },
  };
}

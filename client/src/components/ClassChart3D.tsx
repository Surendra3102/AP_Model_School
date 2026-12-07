import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import "./ClassChart3D.css";

type Row = { name: string; total: number };

export default function ClassChart3D({ rows }: { rows: Row[] }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setFailed(true);
      return;
    }

    setFailed(false);
    setSelected(null);
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    element.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#faf7f2");
    const barSpacing = 1.4;
    const barHeight = 5;
    const span = (rows.length - 1) * barSpacing + 1;
    const distance = Math.max(10, span * 2);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, distance * 4);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, barHeight / 2, 0);
    camera.position.copy(controls.target).add(new THREE.Vector3(0.25, 0.5, 1).multiplyScalar(distance));
    controls.enablePan = false;
    controls.minZoom = 0.7;
    controls.maxZoom = 3;
    controls.maxPolarAngle = Math.PI / 2;
    controls.update();

    scene.add(new THREE.HemisphereLight(0xffffff, 0x776655, 2));
    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(5, 10, 7);
    scene.add(light);

    const gridSize = Math.max(span + 2, 5);
    const grid = new THREE.GridHelper(gridSize, Math.ceil(gridSize), 0xc8b9a5, 0xe4dbce);
    grid.scale.z = 4 / gridSize;
    scene.add(grid);

    const maxTotal = Math.max(1, ...rows.map(row => row.total));
    const bars = rows.map((row, index) => {
      const height = Math.max(0.025, row.total / maxTotal * barHeight);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, height, 0.9),
        new THREE.MeshStandardMaterial({ color: index % 2 ? 0xd6a64c : 0x79512e })
      );
      bar.position.set((index - (rows.length - 1) / 2) * barSpacing, height / 2, 0);
      scene.add(bar);
      return bar;
    });

    const render = () => renderer.render(scene, camera);
    const resize = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) return;
      const aspect = width / height;
      // Fit the front-facing view while keeping the user's current zoom.
      const viewHeight = Math.max(barHeight + 2 + span * 0.12, (span + 2) / aspect);
      camera.top = viewHeight / 2;
      camera.bottom = -camera.top;
      camera.right = camera.top * aspect;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    controls.addEventListener("change", render);
    resize();

    const ray = new THREE.Raycaster();
    let press: PointerEvent | undefined;
    let highlighted: (typeof bars)[number] | undefined;
    const startPointer = (event: PointerEvent) => {
      press = event.isPrimary && event.button === 0 ? event : undefined;
    };
    const pick = (event: PointerEvent) => {
      const start = press;
      press = undefined;
      if (!start || start.pointerId !== event.pointerId) return;
      if (Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 5) return;

      const bounds = canvas.getBoundingClientRect();
      const point = new THREE.Vector2(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((event.clientY - bounds.top) / bounds.height) * 2
      );
      ray.setFromCamera(point, camera);
      const hit = ray.intersectObjects(bars)[0];
      highlighted?.material.emissive.setHex(0);
      highlighted = hit?.object as (typeof bars)[number] | undefined;
      highlighted?.material.emissive.setHex(0x583507);
      setSelected(highlighted ? rows[bars.indexOf(highlighted)] : null);
      render();
    };
    const contextLost = () => setFailed(true);
    const contextRestored = () => {
      setFailed(false);
      render();
    };
    canvas.addEventListener("pointerdown", startPointer);
    canvas.addEventListener("pointerup", pick);
    canvas.addEventListener("webglcontextlost", contextLost);
    canvas.addEventListener("webglcontextrestored", contextRestored);

    return () => {
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", startPointer);
      canvas.removeEventListener("pointerup", pick);
      canvas.removeEventListener("webglcontextlost", contextLost);
      canvas.removeEventListener("webglcontextrestored", contextRestored);
      for (const bar of bars) {
        bar.geometry.dispose();
        bar.material.dispose();
      }
      grid.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [rows]);

  return (
    <div>
      <div ref={host} className="class-chart-canvas" role="img" aria-label="3D student totals by class" hidden={failed} />
      {failed ? (
        <p role="alert">3D is unavailable. Select 2D to view the class distribution.</p>
      ) : (
        <p role="status">
          {selected
            ? `${selected.name}: ${selected.total} students`
            : "Drag to rotate, scroll to zoom, or select a column to see its class and student total."}
        </p>
      )}
    </div>
  );
}

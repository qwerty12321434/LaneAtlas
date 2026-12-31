import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Cloud } from "./Preview";
function Orbit() {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.minDistance = 1;
    controls.maxDistance = 120;
    controls.addEventListener("change", () => invalidate());
    controls.update();
    return () => controls.dispose();
  }, [camera, gl, invalidate]);
  return null;
}
export default function Points({ data }: { data: Cloud }) {
  const positions = useMemo(() => data.xyz.subarray(0, data.count * 3), [data]);
  const rgb = useMemo(() => {
    const colors = new Uint8Array(data.count * 3);
    for (let i = 0; i < data.count; i++)
      for (let k = 0; k < 3; k++)
        colors[3 * i + k] = data.colors[i] >>> (8 * k);
    return colors;
  }, [data]);
  return (
    <Canvas
      frameloop="demand"
      dpr={1}
      camera={{
        position: [-6, -19, 16],
        up: [0, 0, 1],
        near: 0.1,
        far: 180,
        fov: 60,
      }}
      gl={{ antialias: false }}
    >
      <Orbit />
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[rgb, 3, true]} />
        </bufferGeometry>
        <pointsMaterial
          size={data.size}
          sizeAttenuation={false}
          vertexColors
          toneMapped={false}
          onBeforeCompile={(shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <colorspace_fragment>",
              "",
            );
          }}
        />
      </points>
    </Canvas>
  );
}

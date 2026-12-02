import * as THREE from 'three';

/**
 * Generates three seamless, zero-facet intertwined circular-weave metallic ribbon bands
 * orbiting a clear hollow center. Stores `aCenter` and `aTangent` attributes so each
 * ribbon can smoothly roll internally around its own curve axis while the knot stays static.
 */
export function createIntertwinedRibbonGeometries(
  tubularSegments = 240,
  radialSegments = 32
): THREE.BufferGeometry[] {
  const bands = [0, 1, 2];
  const width = 0.25;
  const thickness = 0.042;
  const halfW = width / 2;
  const halfT = thickness / 2;

  // Smooth rounded squircle cross-section without sharp faceted corners
  const profile: Array<{ x: number; y: number }> = [];
  for (let j = 0; j < radialSegments; j += 1) {
    const theta = (j / radialSegments) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    profile.push({
      x: Math.sign(c) * Math.pow(Math.abs(c), 0.52) * halfW,
      y: Math.sign(s) * Math.pow(Math.abs(s), 0.78) * halfT,
    });
  }

  return bands.map((bandIndex) => {
    const phaseOffset = (bandIndex * Math.PI * 2) / 3;
    const points: THREE.Vector3[] = [];

    for (let i = 0; i < tubularSegments; i += 1) {
      const t = (i / tubularSegments) * Math.PI * 2;
      const rx = 0.72 + 0.09 * Math.cos(2 * t);
      const ry = 0.62 + 0.08 * Math.cos(2 * t);
      const xLocal = rx * Math.cos(t);
      const yLocal = ry * Math.sin(t);
      const zLocal = 0.15 * Math.sin(2 * t);

      const v = new THREE.Vector3(xLocal, yLocal, zLocal);
      v.applyAxisAngle(new THREE.Vector3(1, 0.24, 0).normalize(), 0.54);
      v.applyAxisAngle(new THREE.Vector3(0, 0, 1), phaseOffset);
      points.push(v);
    }

    const curve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5);

    const positions: number[] = [];
    const centers: number[] = [];
    const tangentsAttr: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i < tubularSegments; i += 1) {
      const u = i / tubularSegments;
      const center = curve.getPointAt(u);
      const T = curve.getTangentAt(u).normalize();

      const radial = center.clone().normalize();
      let N = radial.sub(T.clone().multiplyScalar(radial.dot(T)));
      if (N.lengthSq() < 1e-4) {
        N = new THREE.Vector3(0, 0, 1).cross(T);
      }
      N.normalize();
      const B = new THREE.Vector3().crossVectors(T, N).normalize();

      const bankAngle = 0.42 + 0.24 * Math.sin(u * Math.PI * 2);
      const cosA = Math.cos(bankAngle);
      const sinA = Math.sin(bankAngle);
      const rotN = N.clone().multiplyScalar(cosA).add(B.clone().multiplyScalar(sinA));
      const rotB = B.clone().multiplyScalar(cosA).sub(N.clone().multiplyScalar(sinA));

      for (let j = 0; j < radialSegments; j += 1) {
        const p = profile[j];
        positions.push(
          center.x + rotN.x * p.x + rotB.x * p.y,
          center.y + rotN.y * p.x + rotB.y * p.y,
          center.z + rotN.z * p.x + rotB.z * p.y
        );
        centers.push(center.x, center.y, center.z);
        tangentsAttr.push(T.x, T.y, T.z);
        uvs.push(u, j / radialSegments);
      }
    }

    // Closed-mesh indexing sharing all seam vertices so vertex normals are 100% smooth
    for (let i = 0; i < tubularSegments; i += 1) {
      const iNext = (i + 1) % tubularSegments;
      for (let j = 0; j < radialSegments; j += 1) {
        const jNext = (j + 1) % radialSegments;
        const a = i * radialSegments + j;
        const b = iNext * radialSegments + j;
        const c = iNext * radialSegments + jNext;
        const d = i * radialSegments + jNext;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aCenter', new THREE.Float32BufferAttribute(centers, 3));
    geometry.setAttribute('aTangent', new THREE.Float32BufferAttribute(tangentsAttr, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  });
}

precision highp float;

uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uResolution;
uniform float uScrollProgress;

varying vec2 vUv;

void main() {
  vec2 uv = vUv - 0.5;
  vec2 ptrShift = vec2(uPointer.x * 0.018, uPointer.y * 0.014);
  vec2 p = uv - ptrShift;

  float scrollScale = 1.0 + uScrollProgress * 0.18;
  float halfWidth = 0.535 * scrollScale;
  float halfHeight = 0.445 * scrollScale;

  // Tapered almond / optical lens boundary matching reference silhouette
  float nx = clamp(abs(p.x) / halfWidth, 0.0, 1.0);
  float curveProfile = pow(max(0.0, 1.0 - pow(nx, 1.72)), 0.78);
  float yBound = halfHeight * curveProfile;

  // Smooth signed distance to the curved lens boundary
  float dist = abs(p.y) - yBound;
  float inside = 1.0 - smoothstep(-0.012, 0.014, dist);

  // Thin crisp Fresnel rim along the sweeping glass perimeter
  float rimHighlight = exp(-pow(dist * 62.0, 2.0)) * (1.0 - smoothstep(0.46, 0.55, abs(p.x)));
  float softEdgeSheen = exp(-pow(max(-dist, 0.0) * 8.5, 2.0)) * inside;

  vec3 pureBlack  = vec3(0.012, 0.012, 0.014); // #030303
  vec3 satinDark  = vec3(0.115, 0.122, 0.138); // subtle satin dark graphite glass sheen
  vec3 silverEdge = vec3(0.720, 0.765, 0.840); // restrained silver rim
  vec3 deepBlue   = vec3(0.045, 0.105, 0.295); // #0B1B4B
  vec3 elecBlue   = vec3(0.157, 0.333, 1.000); // #2855FF

  // Dark concave interior (keeps central area deep black for headline contrast)
  float lowerRightBias = smoothstep(-0.15, 0.48, p.x) * smoothstep(0.25, -0.38, p.y);
  float bottomRimSheen = smoothstep(0.05, -0.45, p.y) * softEdgeSheen;
  float timeBreath = 0.9 + 0.1 * sin(uTime * 0.45 + p.x * 2.2);

  vec3 interior = mix(pureBlack, satinDark, (bottomRimSheen * 0.62 + lowerRightBias * 0.48) * timeBreath);

  // Subtle curved lens edge outline
  vec3 color = mix(pureBlack, interior, inside);
  color += silverEdge * rimHighlight * (0.14 + 0.16 * smoothstep(0.2, -0.4, p.y));

  // Soft deep-blue atmospheric illumination beneath the bottom curve
  float lowerBlueGlow = exp(-pow((p.y + yBound + 0.03) * 11.0, 2.0)) * (1.0 - smoothstep(0.0, 0.48, abs(p.x)));
  color += mix(deepBlue, elecBlue, 0.25) * lowerBlueGlow * (0.34 + 0.08 * sin(uTime * 0.5));

  gl_FragColor = vec4(color, 1.0);
}

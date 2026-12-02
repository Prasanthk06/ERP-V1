uniform float uTime;
uniform float uRollSpeed;

attribute vec3 aCenter;
attribute vec3 aTangent;

// Rodrigues rotation around local curve tangent axis (internal ribbon twist without moving knot)
vec3 rotateAroundAxis(vec3 v, vec3 axis, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

vec3 computeInternalRibbonPosition(vec3 pos) {
  vec3 offset = pos - aCenter;
  float angle = uTime * uRollSpeed;
  return aCenter + rotateAroundAxis(offset, normalize(aTangent), angle);
}

vec3 computeInternalRibbonNormal(vec3 norm) {
  float angle = uTime * uRollSpeed;
  return normalize(rotateAroundAxis(norm, normalize(aTangent), angle));
}

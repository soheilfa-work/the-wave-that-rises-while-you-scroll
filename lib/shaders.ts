export const vertexShader = /* glsl */ `
  uniform float uBumpY;
  uniform float uBumpRadius;
  uniform float uBumpHeight;

  varying vec2 vUv;

  void main() {
    vUv = uv;

    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    float dist = abs(worldPosition.y - uBumpY);
    float influence = smoothstep(uBumpRadius, 0.0, dist);
    worldPosition.z += influence * uBumpHeight;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const fragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec2 uCoverScale;
  uniform float uWidthScale;
  uniform float uMaxWidthScale;
  uniform float uSaturation;

  varying vec2 vUv;

  void main() {
    float window = uWidthScale / uMaxWidthScale;
    vec2 uv = vUv;
    uv.x = (uv.x - 0.5) * window + 0.5;
    uv = (uv - 0.5) * uCoverScale + 0.5;

    vec4 color = texture2D(uTexture, uv);
    color = sRGBTransferEOTF(color);

    float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    color.rgb = mix(vec3(luma), color.rgb, clamp(uSaturation, 0.0, 1.0));

    gl_FragColor = color;
    #include <colorspace_fragment>
  }
`;

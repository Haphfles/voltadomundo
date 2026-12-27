// The drawn look: the 3D scene painted like a 2D picture. Each surface gets two or three flat tones with a hard edge; film.js adds the ink lines.
// FLAT.x is the switch (1 = drawn, 0 = 3D). FLAT.y: how fine the picture is (0 to 1). On a small picture the dry brush would look like big dots. It is one shared value for all materials, so changing it is instant.
import * as THREE from 'three';
export const FLAT = new THREE.Vector2(1, 0); FLAT.clone = () => FLAT;
const P = THREE.ShaderLib.physical, C = THREE.ShaderChunk; P.uniforms.uFlat = { value: FLAT }; P.fragmentShader = 'uniform vec2 uFlat;\n' + P.fragmentShader;
// textures: a blurred colour plus one darker tone where the pattern is dark (stones, straw, planks). Skin and cloth keep only their big shapes
C.map_fragment = C.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', `#ifdef STANDARD
  if (uFlat.x > .5) {
  #ifdef EYE
  #elif defined(USE_NORMALMAP)
    sampledDiffuseColor.rgb = texture2D(map, vMapUv, 2.).rgb;
  #else
    vec3 av = texture2D(map, vMapUv, 7.).rgb, me = texture2D(map, vMapUv, .8).rgb; float q = dot(me, vec3(.3, .6, .1)) / (dot(av, vec3(.3, .6, .1)) + .001);
    #ifdef USE_ALPHATEST
      av = mix(me, av, .5); q = 1.;
    #endif
    sampledDiffuseColor.rgb = av * mix(.56, 1.04, smoothstep(.62, .7, q));
  #endif
  }
  #endif
  diffuseColor *= sampledDiffuseColor;`);
C.normal_fragment_maps = '#ifdef STANDARD\nvec3 nPlain = normal;\n#endif\n' + C.normal_fragment_maps + '\n#ifdef STANDARD\nif (uFlat.x > .5) normal = normalize(mix(nPlain, normal, .45));\n#endif\n';
// leaves and grass are marked (alpha 0), so that the ink goes around a whole bush and not around every blade
C.opaque_fragment += '\n#if defined(STANDARD) && defined(USE_ALPHATEST)\nif (uFlat.x > .5) gl_FragColor.a = 0.;\n#endif\n';
// light: the sun and the fires in steps, no shine
C.lights_fragment_end += `
#ifdef STANDARD
if (uFlat.x > .5) { vec3 W = vec3(.3, .6, .1); float dl = dot(material.diffuseColor, W) + .0004, L = dot(reflectedLight.directDiffuse, W) / dl;
  vec2 gp = gl_FragCoord.xy; float dry = (fract(sin(dot(floor(gp * vec2(.35, .8)), vec2(12.9, 78.2))) * 43758.5) - .5) * .5 + (fract(sin(dot(floor(gp * .5), vec2(39.3, 11.1))) * 24634.6) - .5) * .5; L *= 1. + dry * .22 * mix(.3, 1., uFlat.y); // the edge of a tone is dry brush
  float a = max(fwidth(dot(reflectedLight.directDiffuse, W) / dl) * .8, .012), b = smoothstep(.13 - a, .13 + a, L) * .26 + smoothstep(.42 - a, .42 + a, L) * .5 + smoothstep(1.7 - a, 1.7 + a, L) * 1.3;
  reflectedLight.directDiffuse *= min(b / (L + .0004), 12.); reflectedLight.directSpecular *= 0.; reflectedLight.indirectSpecular *= .3; }
#endif
`;

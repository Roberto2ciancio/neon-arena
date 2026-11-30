/**
 * Sporco e usura calcolati sulla posizione nel mondo, quindi mai ripetuti con la trama: macchie
 * larghe, umidità al piede dei muri, intonaco caduto che lascia vedere la pietra. Le chiazze
 * richiedono una sola lettura di texture in più; il resto è aritmetica.
 */
import type * as THREE from 'three'

export interface WeatheringOptions {
  /** Umidità che risale dal piede del muro. */
  damp?: boolean
  /** Pietra sotto l'intonaco caduto. */
  stones?: THREE.Texture
}

const NOISE = `
varying vec3 vWeather;
uniform sampler2D weatherStones;
float weatherHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float weatherNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(weatherHash(i), weatherHash(i + vec3(1, 0, 0)), f.x), mix(weatherHash(i + vec3(0, 1, 0)), weatherHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(weatherHash(i + vec3(0, 0, 1)), weatherHash(i + vec3(1, 0, 1)), f.x), mix(weatherHash(i + vec3(0, 1, 1)), weatherHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`

const MACRO = `
float weatherWide = weatherNoise(vWeather * 0.23) * 0.65 + weatherNoise(vWeather * 0.9) * 0.35;
diffuseColor.rgb *= 0.68 + weatherWide * 0.6;`

const DAMP = `
float weatherFoot = 0.35 + weatherWide * 1.5;
diffuseColor.rgb *= mix(vec3(0.42, 0.44, 0.38), vec3(1.0), smoothstep(weatherFoot - 0.8, weatherFoot + 0.45, vWeather.y));`

// Le cadute si addensano al piede dei muri; il bordo rotto viene dal rumore fine.
const PEEL = `
float weatherPeel = weatherNoise(vWeather * 0.55 + 7.0) * 0.6 + weatherNoise(vWeather * 2.1) * 0.27 + weatherNoise(vWeather * 8.0) * 0.13;
weatherPeel += 0.12 * (1.0 - smoothstep(0.2, 2.2, vWeather.y));
float weatherBare = smoothstep(0.615, 0.63, weatherPeel);
float weatherRim = smoothstep(0.585, 0.615, weatherPeel) * (1.0 - weatherBare);
diffuseColor.rgb *= 1.0 - weatherRim * 0.35;
diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(weatherStones, vMapUv).rgb * 0.72, weatherBare);`

/** Aggiunge l'usura a un materiale con `map`. Va chiamata prima che il materiale venga compilato. */
export function addWeathering(material: THREE.MeshStandardMaterial, options: WeatheringOptions): void {
  material.onBeforeCompile = (shader) => {
    if (options.stones) shader.uniforms.weatherStones = { value: options.stones }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWeather;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 weatherPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          weatherPosition = instanceMatrix * weatherPosition;
        #endif
        vWeather = (modelMatrix * weatherPosition).xyz;`)
    const declarations = options.stones ? NOISE : NOISE.replace('uniform sampler2D weatherStones;\n', '')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${declarations}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${MACRO}${options.stones ? PEEL : ''}${options.damp ? DAMP : ''}`)
  }
  material.customProgramCacheKey = () => `weather-${options.damp ? 1 : 0}${options.stones ? 1 : 0}`
}

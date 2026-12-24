#version 300 es
#define varying out
#define attribute in
#define texture2D texture
precision highp float;precision highp int;precision highp sampler2D;
#define STANDARD
#define USE_ENVMAP
#define ENVMAP_TYPE_CUBE_UV
#define CUBEUV_TEXEL_WIDTH 0.001
#define CUBEUV_TEXEL_HEIGHT 0.001
#define CUBEUV_MAX_MIP 8.0
#define USE_SHADOWMAP
#define SHADOWMAP_TYPE_PCF_SOFT
#define USE_LOGDEPTHBUF
#define USE_INSTANCING
#define DOUBLE_SIDED
#define TONE_MAPPING
#define USE_FOG
#define FOG_EXP2
#define CW_FAR 1
uniform mat4 modelMatrix,modelViewMatrix,projectionMatrix,viewMatrix;uniform mat3 normalMatrix;uniform vec3 cameraPosition;uniform bool isOrthographic;in mat4 instanceMatrix;in vec3 position;in vec3 normal;in vec2 uv;
#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float avgX( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated
  attribute vec4 aJ, aW, aK, iA, iB;
  uniform highp sampler2D tAnim; uniform float uT; uniform vec3 uSkC, uSkR;
  mat4 cwBone(float b, float r) { ivec2 p = ivec2(int(b) * 3, int(r)); vec4 x = texelFetch(tAnim, p, 0), y = texelFetch(tAnim, p + ivec2(1, 0), 0), z = texelFetch(tAnim, p + ivec2(2, 0), 0); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
  mat4 cwPose(float r) {
    #ifdef CW_FAR
      return cwBone(aJ.x, r) * (aW.x / max(aW.x + aW.y, 0.01)) + cwBone(aJ.y, r) * (aW.y / max(aW.x + aW.y, 0.01));
    #else
      return cwBone(aJ.x, r) * aW.x + cwBone(aJ.y, r) * aW.y + cwBone(aJ.z, r) * aW.z + cwBone(aJ.w, r) * aW.w;
    #endif
  }
  
  attribute vec4 iLook, aG; uniform sampler2D tLook; uniform vec4 uFit;
  float cwRow() { return floor(iLook.x + iLook.y * 256.0 + 0.5); }
  vec4 cwL(int i) { return texelFetch(tLook, ivec2(i, int(cwRow())), 0); }
  bool cwBit(float v, float b) { return mod(floor(v / b), 2.0) > 0.5; }
  bool cwGearOff(float kind, float hat) { if (kind < 4.5) return true; float a = floor(cwL(7).a * 255.0 + 0.5); return !((kind < 5.5 && cwBit(a, 1.0)) || (kind > 5.5 && kind < 6.5 && cwBit(a, 2.0)) || (kind > 6.5 && kind < 7.5 && cwBit(a, 4.0)) || (kind > 7.5 && kind < 8.5 && cwBit(a, 8.0)) || (kind > 8.5 && hat > 1.5 && cwBit(a, 16.0))); }
  vec3 cwBulk(vec3 p, vec3 n) { if (aK.x > 0.5 && aG.x < 0.5) return p; vec4 b = cwL(4), t = cwL(6), d = cwL(0); if (d.a < 0.5) return p; float f = floor(b.a * 255.0 + 0.5), k = floor(f / 8.0) / 31.0 * 0.03; if (abs(floor(t.a * 15.94) - 8.0) < 0.5) k *= 1.0 - 0.75 * smoothstep(0.35, 0.65, aG.z);
    return p + n * (k * aG.x + (cwBit(f, 2.0) ? 0.009 : 0.0) * max(0.0, aG.y * 2.0 - 1.0)); }
  mat4 cwM; bool cwOff;
  void cwSkin() {
    float f = mod(uT * iA.z + iA.w, iA.y), f0 = floor(f);
    #ifdef CW_FAR
      cwM = cwPose(iA.x + f0);
    #else
      cwM = cwPose(iA.x + f0) * (1.0 - fract(f)) + cwPose(iA.x + mod(f0 + 1.0, iA.y)) * fract(f);
    #endif
    cwOff = aK.y > 0.5 && aK.y != iB.x && aK.y != iB.y && cwGearOff(aK.y, iB.x);
  }
  #define FACE_LITE
uniform highp sampler2D tFP; uniform vec4 uFP; flat varying int vFid;
  #ifndef FACE_ID
    #define FACE_ID() int(iLook.z + iLook.w * 256.0 + 0.5)
  #endif
  vec3 fgE[2]; vec3 fgM[2]; // how far eyes and mouth corners moved
  vec4 fgT(int o) { return texelFetch(tFP, ivec2(o & 511, o >> 9), 0); }
  void fgShape(inout vec3 p, inout vec3 n) {
    vFid = FACE_ID(); fgE[0] = fgE[1] = fgM[0] = fgM[1] = vec3(0.0);
    int f = vFid - int(uFP.x); if (vFid == 0 || f < 0 || f >= int(uFP.w) || aK.x < 0.5 || aK.x > 2.5) return;
    int o = (int(uFP.y) + f * int(uFP.z)) * 512; if (aK.x > 1.5 && fgT(o).a > 0.5) { p = vec3(0.0, 0.1, 1.55); return; } // cropped: only the hair painted on the scalp
    #ifndef CW_FAR
    const vec3 z = vec3(128.0 / 255.0); const float s = 0.040157;
    fgE[0] = (fgT(o).xyz - z) * s; fgE[1] = (fgT(o + 1).xyz - z) * s; fgM[0] = (fgT(o + 2).xyz - z) * s; fgM[1] = (fgT(o + 3).xyz - z) * s;
    vec4 c = fgT(gl_VertexID); int i = int(c.x * 255.0 + 0.5) + int(c.y * 255.0 + 0.5) * 256 - 1; if (i < 0) return;
    p += (fgT(o + 4 + i * 2).xyz - z) * s; n = normalize(n + (fgT(o + 5 + i * 2).xyz - z) * 2.008);
    #endif
  }
  uniform vec4 uEye, uTalk; uniform vec3 uRest, uJaw, uMouth, uSunW; uniform float uSex;
  varying vec3 vFace; // glow through thin skin, mouth interior, shade on the eyeball
  #if defined(USE_SHADOWMAP) && 3 > 0 && !defined(CW_FAR) && !defined(FACE_LITE)
    varying vec3 vLift;
  #endif
  float fH(float n) { return fract(sin(n * 91.345) * 4753.5453); }
  mat3 fRx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
  mat3 fRz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
  float fSeed() { return fract(iB.w * 977.31 + 0.37); }
  void cwFace(inout vec3 p, inout vec3 n) {
    vFace = vec3(0.0, 0.0, 1.0); fgShape(p, n);
    #ifndef CW_FAR
    if (aK.x < 0.5) { if (aK.z > 250.0) vFace.x = (aJ.x > 9.5 && aJ.x < 19.5) || aJ.x > 27.5 ? 0.45 : 0.0; return; }
    if (aK.x > 2.5) return;
    float s = fSeed(), sd = p.x > 0.0 ? 1.0 : -1.0; vec3 eo = sd > 0.0 ? fgE[1] : fgE[0], mo = sd > 0.0 ? fgM[1] : fgM[0], c = vec3(uEye.x * sd, uEye.yz) + eo;
    if (aK.x < 1.5 && aK.z > 127.5) vFace.x = (aK.z - 128.0) / 127.0;
    // gaze: steady for a second or two, then a quick jump; about half the people glance at the viewer when close and roughly in front
    float per = 1.1 + s * 1.3, ts = uT / per + s * 57.0, k = floor(ts), f = smoothstep(0.0, 0.05 / per, fract(ts));
    vec2 g0 = vec2(fH(k - 1.0 + s) - 0.5, fH(k - 0.5 + s) - 0.5) * vec2(0.42, 0.16), g1 = vec2(fH(k + s) - 0.5, fH(k + 0.5 + s) - 0.5) * vec2(0.42, 0.16);
    vec2 g = mix(g0, g1, f) + vec2(0.0, -0.03);
    vec3 w = (instanceMatrix * vec4((cwM * vec4(0.0, uEye.y, uEye.z, 1.0)).xyz, 1.0)).xyz, to = cameraPosition - w; float d = length(to);
    if (d < 9.0) { vec3 q = normalize(transpose(mat3(cwM)) * (transpose(mat3(instanceMatrix)) * to)); vec2 a = vec2(atan(q.x, -q.y), asin(clamp(q.z, -1.0, 1.0)));
      float kk = floor(uT / 4.7 + s * 31.0), look = step(0.42, fH(kk + s * 7.0)) * (1.0 - smoothstep(0.5, 0.62, abs(a.x))) * (1.0 - smoothstep(0.3, 0.4, abs(a.y))); a.x -= sd * 0.032 / max(d, 0.6); g = mix(g, a, look); }
    g = clamp(g, vec2(-0.6, -0.3), vec2(0.6, 0.26));
    // blink: every three to six seconds, sometimes twice
    float bp = 3.0 + 3.0 * s, bt = mod(uT + s * 40.0, bp), b = smoothstep(0.0, 0.07, bt) * (1.0 - smoothstep(0.1, 0.22, bt)); if (fH(floor((uT + s * 40.0) / bp)) > 0.75) b = max(b, smoothstep(0.32, 0.38, bt) * (1.0 - smoothstep(0.42, 0.54, bt)));
    #ifndef FACE_BLINK
      b = 0.0; // off: these lids were not modelled to close, and up close a shut eye looked torn
    #endif
    if (aK.x < 1.5 && aK.w > 240.0) {
      mat3 R = fRz(g.x - uRest.x * sd) * fRx(-(g.y - uRest.y)); p = c + R * (p - c); n = R * n; vec3 e = (p - c) / uEye.w;
      vFace.y = 0.0; vFace.z = 1.0 - 0.72 * smoothstep(0.02, 0.46 - b * 0.3, e.z) - 0.25 * smoothstep(0.3, 0.6, -e.z) - 0.35 * smoothstep(0.45, 0.8, abs(e.x));
    } else {
      float lt = aK.w < 99.5 ? aK.w / 99.0 : 0.0, lb = aK.w > 99.5 && aK.w < 199.5 ? (aK.w - 100.0) / 99.0 : 0.0, sq = 0.02 + 0.17 * fH(s * 3.0);
      float la = lt * (b * 0.62 + sq - max(g.y, -0.14) * 0.55) - lb * (b * 0.1 + sq * 0.6 + g.y * 0.3); if (lt + lb > 0.0) { mat3 R = fRx(la); p = c + R * (p - c); n = R * n; }
      if (aK.x < 1.5) {
        vFace.y = aK.w > 199.5 && aK.w < 240.0 ? 1.0 : -lt * b; // below zero: a lid coming down
        float talk = iA.x == uTalk.x || iA.x == uTalk.y ? 1.0 : 0.0, laugh = iA.x == uTalk.z ? 1.0 : 0.0, tt = uT * 1.0 + s * 90.0;
        float open = talk * max(0.0, 0.035 + 0.05 * sin(tt * 13.1) * sin(tt * 4.7 + 1.0) + 0.03 * sin(tt * 21.0)) * smoothstep(-0.35, 0.1, sin(tt * 1.3) + 0.5 * sin(tt * 2.9)) + laugh * (0.06 + 0.03 * sin(tt * 17.0));
        float jw = aK.z < 127.5 ? aK.z / 127.0 : 0.0; if (jw > 0.0 && open > 0.0) p = uJaw + fRx(open * jw) * (p - uJaw);
        vec3 mc = p - vec3(uMouth.x * sd, uMouth.yz) - mo; float cor = exp(-dot(mc, mc) / 0.00022), sm = (fH(s * 11.0) * 1.5 - 0.45) * (0.7 + 0.3 * sin(tt * 0.31)) + laugh * 1.3; p += vec3(sd * 0.0032, 0.0022, 0.0038) * cor * sm;
        vec3 br = p - vec3(uEye.x * sd * 1.1, uEye.y - 0.02, uEye.z + 0.019) - eo; float bw = exp(-dot(br * vec3(0.7, 0.5, 1.2), br * vec3(0.7, 0.5, 1.2)) / 0.00016); if (aK.w < 0.5) p.z += bw * 0.0026 * ((fH(s * 5.0) - 0.45) * 1.5 + smoothstep(0.35, 1.0, sin(tt * 0.53) * sin(tt * 0.91 + 2.0)) + talk * 0.5 * smoothstep(0.2, 0.9, sin(tt * 1.7)));
      }
    }
    #endif
  }
  vec3 cwPos(vec3 p) {
    if (cwOff) return vec3(0.0, -4.0, 0.0);
    if (iB.x > 0.5 && aK.x > 0.5 && aK.x < 2.5 && p.z > uSkC.z - 0.050) { vec3 d = (p - uSkC) / uSkR; float l = length(d), k = smoothstep(uSkC.z - 0.050, uSkC.z - 0.034, p.z) * smoothstep(-0.055, -0.035, p.y - uSkC.y + max(0.0, p.z - uSkC.z) * 9.0); if (l > 0.94) p = mix(p, uSkC + d / l * 0.94 * uSkR, k); } // hair goes under the hat, from the rim up (the rim is lower than the middle of the skull behind; the forehead keeps its shape)
    return (cwM * vec4(cwBulk(p, normal), 1.0)).xyz;
  }
varying vec4 vK, vCW, vG; varying vec2 vCuv; varying vec3 vCp; flat varying float vRow;
#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif
#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif
#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif
#ifdef USE_FOG
	varying float vFogDepth;
#endif
#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif
#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif
#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif
#if 0 > 0
	uniform mat4 spotLightMatrix[ 0 ];
	varying vec4 vSpotLightCoord[ 0 ];
#endif
#ifdef USE_SHADOWMAP
	#if 3 > 0
		uniform mat4 directionalShadowMatrix[ 3 ];
		varying vec4 vDirectionalShadowCoord[ 3 ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ 3 ];
	#endif
	#if 0 > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ 0 ];
	#endif
	#if 0 > 0
		uniform mat4 pointShadowMatrix[ 0 ];
		varying vec4 vPointShadowCoord[ 0 ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ 0 ];
	#endif
#endif
#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif
#if 0 > 0
	varying vec3 vClipPosition;
#endif
void main() {
#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif
#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif
#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif
#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif
#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif
	cwSkin(); vec3 fP = position, fNn = normal; cwFace(fP, fNn); vec3 objectNormal = mat3(cwM) * fNn;
#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif
#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif
#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif
vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif
#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif
	vec3 transformed = cwPos(fP); vRow = cwRow(); vG = aG; vK = aK; vCW = vec4(iB.z, iB.w, float(cwOff), fSeed()); vCuv = uv; vCp = position;
#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif
#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif
#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
    #if defined(USE_SHADOWMAP) && 3 > 0 && !defined(CW_FAR) && !defined(FACE_LITE)
      { vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vLift = (directionalShadowMatrix[0] * vec4(wp.xyz + uSunW * 0.055 + normalize(mat3(instanceMatrix) * objectNormal) * 0.008, 1.0)).xyz; }
    #endif
#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif
#if 0 > 0
	vClipPosition = - mvPosition.xyz;
#endif
	vViewPosition = - mvPosition.xyz;
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || 0 > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif
#if ( defined( USE_SHADOWMAP ) && ( 3 > 0 || 0 > 0 ) ) || ( 0 > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if 3 > 0
		
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ 0 ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ 0 ] = directionalShadowMatrix[ 0 ] * shadowWorldPosition;
		
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ 1 ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ 1 ] = directionalShadowMatrix[ 1 ] * shadowWorldPosition;
		
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ 2 ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ 2 ] = directionalShadowMatrix[ 2 ] * shadowWorldPosition;
		
	#endif
	#if 0 > 0
		
	#endif
#endif
#if 0 > 0
	
#endif
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}
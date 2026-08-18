/**
 * Terrain utility functions for heightmap manipulation and brush operations.
 */

/**
 * Create an empty heightmap data array.
 * @param {number} resolution - Grid resolution (e.g., 128 for 128x128)
 * @returns {Float32Array} Flat heightmap data
 */
export function createHeightmapData(resolution) {
  return new Float32Array(resolution * resolution).fill(0)
}

/**
 * Apply a brush stroke to the heightmap data.
 * @param {Float32Array} heightData - The heightmap data array
 * @param {number} resolution - Grid resolution
 * @param {number} cx - Center X in grid coords (0 to resolution-1)
 * @param {number} cz - Center Z in grid coords (0 to resolution-1)
 * @param {number} radius - Brush radius in grid cells
 * @param {number} strength - Brush strength (0-1)
 * @param {string} mode - 'raise' | 'lower' | 'flatten' | 'smooth'
 * @returns {Float32Array} Modified heightmap data (mutated in place)
 */
export function applyBrush(heightData, resolution, cx, cz, radius, strength, mode) {
  const r = Math.ceil(radius)
  const minX = Math.max(0, Math.floor(cx - r))
  const maxX = Math.min(resolution - 1, Math.ceil(cx + r))
  const minZ = Math.max(0, Math.floor(cz - r))
  const maxZ = Math.min(resolution - 1, Math.ceil(cz + r))

  // For flatten mode, get height at center
  let flattenHeight = 0
  if (mode === 'flatten') {
    const ci = Math.round(cz) * resolution + Math.round(cx)
    if (ci >= 0 && ci < heightData.length) {
      flattenHeight = heightData[ci]
    }
  }

  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx
      const dz = z - cz
      const dist = Math.sqrt(dx * dx + dz * dz)

      if (dist > radius) continue

      // Gaussian falloff
      const falloff = Math.exp(-(dist * dist) / (2 * (radius * 0.5) * (radius * 0.5)))
      const idx = z * resolution + x

      switch (mode) {
        case 'raise':
          heightData[idx] += strength * falloff * 0.5
          break
        case 'lower':
          heightData[idx] -= strength * falloff * 0.5
          break
        case 'flatten': {
          const diff = flattenHeight - heightData[idx]
          heightData[idx] += diff * strength * falloff * 0.3
          break
        }
        case 'smooth': {
          // Average of neighbors
          let sum = 0
          let count = 0
          for (let nz = Math.max(0, z - 1); nz <= Math.min(resolution - 1, z + 1); nz++) {
            for (let nx = Math.max(0, x - 1); nx <= Math.min(resolution - 1, x + 1); nx++) {
              sum += heightData[nz * resolution + nx]
              count++
            }
          }
          const avg = sum / count
          heightData[idx] += (avg - heightData[idx]) * strength * falloff * 0.5
          break
        }
      }
    }
  }

  return heightData
}

/**
 * Apply heightmap data to a PlaneGeometry's vertex positions.
 * @param {Float32Array} heightData - Heightmap data
 * @param {number} resolution - Grid resolution
 * @param {THREE.BufferGeometry} geometry - The plane geometry to update
 * @param {number} maxHeight - Maximum terrain height
 */
export function heightmapToGeometry(heightData, resolution, geometry, maxHeight) {
  const positions = geometry.attributes.position.array
  const segW = geometry.parameters.widthSegments + 1
  const segH = geometry.parameters.heightSegments + 1

  for (let j = 0; j < segH; j++) {
    for (let i = 0; i < segW; i++) {
      const vertIdx = j * segW + i

      // Map geometry grid coords to heightmap coords
      const hx = Math.floor((i / (segW - 1)) * (resolution - 1))
      const hz = Math.floor((j / (segH - 1)) * (resolution - 1))
      const hmIdx = hz * resolution + hx

      // Y is up in the vertex data (plane is XZ after rotation)
      positions[vertIdx * 3 + 2] = (heightData[hmIdx] || 0) * maxHeight
    }
  }

  geometry.attributes.position.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
}

/**
 * Convert world XZ position to heightmap grid coordinates.
 * @param {number} worldX - World X position
 * @param {number} worldZ - World Z position
 * @param {number} terrainWidth - Terrain width in world units
 * @param {number} terrainDepth - Terrain depth in world units
 * @param {number} resolution - Heightmap resolution
 * @returns {{ x: number, z: number }} Grid coordinates
 */
export function worldToHeightmapCoords(worldX, worldZ, terrainWidth, terrainDepth, resolution) {
  const x = ((worldX + terrainWidth / 2) / terrainWidth) * (resolution - 1)
  const z = ((worldZ + terrainDepth / 2) / terrainDepth) * (resolution - 1)
  return {
    x: Math.max(0, Math.min(resolution - 1, x)),
    z: Math.max(0, Math.min(resolution - 1, z)),
  }
}

/**
 * Get terrain height at a specific world XZ position by sampling the heightmap.
 * @param {Float32Array} heightData - Heightmap data
 * @param {number} resolution - Grid resolution
 * @param {number} worldX - World X position
 * @param {number} worldZ - World Z position
 * @param {number} terrainWidth - Terrain width
 * @param {number} terrainDepth - Terrain depth
 * @param {number} maxHeight - Maximum height multiplier
 * @returns {number} Height at the given position
 */
export function getTerrainHeightAt(heightData, resolution, worldX, worldZ, terrainWidth, terrainDepth, maxHeight) {
  if (!heightData) return 0

  const coords = worldToHeightmapCoords(worldX, worldZ, terrainWidth, terrainDepth, resolution)
  const ix = Math.floor(coords.x)
  const iz = Math.floor(coords.z)

  if (ix < 0 || ix >= resolution || iz < 0 || iz >= resolution) return 0

  // Bilinear interpolation
  const fx = coords.x - ix
  const fz = coords.z - iz
  const ix1 = Math.min(ix + 1, resolution - 1)
  const iz1 = Math.min(iz + 1, resolution - 1)

  const h00 = heightData[iz * resolution + ix]
  const h10 = heightData[iz * resolution + ix1]
  const h01 = heightData[iz1 * resolution + ix]
  const h11 = heightData[iz1 * resolution + ix1]

  const h0 = h00 + (h10 - h00) * fx
  const h1 = h01 + (h11 - h01) * fx
  const height = h0 + (h1 - h0) * fz

  return height * maxHeight
}

/**
 * Get the surface type at a world position based on splatmap data.
 * @param {Float32Array} splatmap - Splatmap data (4 channels per pixel)
 * @param {number} resolution - Grid resolution
 * @param {number} worldX - World X position
 * @param {number} worldZ - World Z position
 * @param {number} terrainWidth - Terrain width
 * @param {number} terrainDepth - Terrain depth
 * @param {Array} textureLayers - Texture layer configurations
 * @returns {{ surfaceType: string, friction: number }} Dominant surface info
 */
export function getSurfaceTypeAt(splatmap, resolution, worldX, worldZ, terrainWidth, terrainDepth, textureLayers) {
  if (!splatmap || !textureLayers || textureLayers.length === 0) {
    return { surfaceType: 'grass', friction: 0.6 }
  }

  const coords = worldToHeightmapCoords(worldX, worldZ, terrainWidth, terrainDepth, resolution)
  const ix = Math.round(coords.x)
  const iz = Math.round(coords.z)

  if (ix < 0 || ix >= resolution || iz < 0 || iz >= resolution) {
    return { surfaceType: 'grass', friction: 0.6 }
  }

  const pixelIdx = (iz * resolution + ix) * 4
  let maxWeight = 0
  let dominantLayer = 0

  for (let i = 0; i < 4; i++) {
    const weight = splatmap[pixelIdx + i] || 0
    if (weight > maxWeight) {
      maxWeight = weight
      dominantLayer = i
    }
  }

  const layer = textureLayers[dominantLayer] || textureLayers[0]
  return {
    surfaceType: layer.surfaceType || 'grass',
    friction: layer.friction || 0.6,
  }
}

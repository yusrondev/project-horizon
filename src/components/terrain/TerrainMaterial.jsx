import React, { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import useSceneStore from '../../store/useSceneStore'

/**
 * Terrain material loaded dynamically based on selected style.
 */
/**
 * Material for textured terrains (Seaside Rock, Forest Ground).
 */
function TexturedTerrainMaterial({ textureStyle }) {
  const texturePaths = {
    seaside_rock_2k: {
      map: '/assets/textures/seaside_rock_2k/seaside_rock_diff_2k.jpg',
      normalMap: '/assets/textures/seaside_rock_2k/seaside_rock_nor_gl_2k.png',
      roughnessMap: '/assets/textures/seaside_rock_2k/seaside_rock_rough_2k.png',
    },
    forrest_ground_01_2k: {
      map: '/assets/textures/forrest_ground_01_2k/textures/forrest_ground_01_diff_2k.jpg',
      normalMap: '/assets/textures/forrest_ground_01_2k/textures/forrest_ground_01_nor_gl_2k.png',
      roughnessMap: '/assets/textures/forrest_ground_01_2k/textures/forrest_ground_01_rough_2k.jpg',
    },
  }

  const selectedPaths = texturePaths[textureStyle] || texturePaths.seaside_rock_2k

  const textures = useTexture({
    map: selectedPaths.map,
    normalMap: selectedPaths.normalMap,
    roughnessMap: selectedPaths.roughnessMap,
  })

  useEffect(() => {
    const list = [textures.map, textures.normalMap, textures.roughnessMap]
    list.forEach((tex) => {
      if (tex) {
        tex.wrapS = THREE.RepeatWrapping
        tex.wrapT = THREE.RepeatWrapping
        tex.repeat.set(16, 16)
        tex.needsUpdate = true
      }
    })
  }, [textures])

  const normalScaleVec = useMemo(() => new THREE.Vector2(2.5, 2.5), [])

  return (
    <meshStandardMaterial
      map={textures.map}
      normalMap={textures.normalMap}
      normalScale={normalScaleVec}
      roughnessMap={textures.roughnessMap}
      roughness={1.0}
      metalness={0.0}
      flatShading={false}
    />
  )
}

/**
 * Terrain material loaded dynamically based on selected style.
 * Supports custom procedural grid material.
 */
function TerrainMaterial() {
  const textureStyle = useSceneStore((s) => s.terrain.textureStyle)

  // Generate a procedural grid texture on the fly (white background with gray grid lines)
  const gridTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    
    // Draw white background
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 128, 128)
    
    // Draw thin gray grid border
    ctx.strokeStyle = '#cccccc'
    ctx.lineWidth = 4
    ctx.strokeRect(0, 0, 128, 128)
    
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(32, 32)
    return tex
  }, [])

  if (textureStyle === 'plain_grid') {
    return (
      <meshStandardMaterial
        map={gridTexture}
        roughness={0.9}
        metalness={0.0}
        flatShading={false}
      />
    )
  }

  return <TexturedTerrainMaterial textureStyle={textureStyle} />
}

export default TerrainMaterial

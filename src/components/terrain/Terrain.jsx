import React, { useRef, useMemo, useEffect, useState, Suspense } from 'react'
import { RigidBody, TrimeshCollider } from '@react-three/rapier'
import * as THREE from 'three'
import useEditorStore from '../../store/useEditorStore'
import useSceneStore from '../../store/useSceneStore'
import { createHeightmapData } from '../../utils/terrainUtils'
import TerrainMaterial from './TerrainMaterial'

const CHUNK_COUNT = 4 // 4x4 grid of chunks (16 chunks total)

/**
 * Renders a single terrain chunk with its own local geometry and physics collider.
 * Geometry and physics are rebuilt only when the heights in this specific chunk are edited.
 */
function TerrainChunk({ cx, cz, terrain, mode, createTerrainMaterial }) {
  const meshRef = useRef()
  const [updateTrigger, setUpdateTrigger] = useState(0)

  const R = terrain.resolution
  const chunkRes = R / CHUNK_COUNT
  const chunkWidth = terrain.width / CHUNK_COUNT
  const chunkDepth = terrain.depth / CHUNK_COUNT

  // World position of this chunk's center
  const xPos = -terrain.width / 2 + cx * chunkWidth + chunkWidth / 2
  const zPos = -terrain.depth / 2 + cz * chunkDepth + chunkDepth / 2

  // Create local chunk geometry
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(chunkWidth, chunkDepth, chunkRes, chunkRes)
    geo.rotateX(-Math.PI / 2)
    return geo
  }, [chunkWidth, chunkDepth, chunkRes])

  // Map heights from heightData to local geometry
  useEffect(() => {
    if (!terrain.heightData) return

    const positions = geometry.attributes.position.array
    let hasChanged = false

    for (let j = 0; j <= chunkRes; j++) {
      const z_hm = cz * chunkRes + j
      for (let i = 0; i <= chunkRes; i++) {
        const x_hm = cx * chunkRes + i
        const hmIdx = z_hm * R + x_hm

        const height = (terrain.heightData[hmIdx] || 0) * terrain.maxHeight
        const vertIdx = j * (chunkRes + 1) + i

        // Y coordinate index is vertIdx * 3 + 1
        const currentY = positions[vertIdx * 3 + 1]
        if (Math.abs(currentY - height) > 0.0001) {
          positions[vertIdx * 3 + 1] = height
          hasChanged = true
        }
      }
    }

    if (hasChanged) {
      geometry.attributes.position.needsUpdate = true
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      setUpdateTrigger((prev) => prev + 1)
    }
  }, [terrain.heightData, terrain.maxHeight, cx, cz, chunkRes, R, geometry])

  const colliderArgs = useMemo(() => {
    return [geometry.attributes.position.array, geometry.index.array]
  }, [geometry, updateTrigger])

  if (mode === 'play') {
    return (
      <RigidBody type="fixed" position={[xPos, 0, zPos]} colliders={false}>
        <mesh
          ref={meshRef}
          geometry={geometry}
          receiveShadow
          castShadow={false}
        >
          {createTerrainMaterial()}
        </mesh>
        <TrimeshCollider args={colliderArgs} friction={0.5} />
      </RigidBody>
    )
  }

  return (
    <mesh
      ref={meshRef}
      position={[xPos, 0, zPos]}
      geometry={geometry}
      receiveShadow
      castShadow={false}
      name={`terrain-chunk-${cx}-${cz}`}
    >
      {createTerrainMaterial()}
    </mesh>
  )
}

/**
 * Main Terrain component. Handles heightmap state initialization
 * and delegates rendering to seamless chunks.
 */
function Terrain() {
  const terrain = useSceneStore((s) => s.terrain)
  const mode = useEditorStore((s) => s.mode)
  const updateTerrainHeightData = useSceneStore((s) => s.updateTerrainHeightData)

  // Initialize heightmap data on first render
  useEffect(() => {
    if (!terrain.heightData) {
      const data = createHeightmapData(terrain.resolution)
      updateTerrainHeightData(data)
    }
  }, [terrain.resolution, terrain.heightData, updateTerrainHeightData])

  const createTerrainMaterial = () => {
    return (
      <Suspense fallback={<meshStandardMaterial color="#4a7c3f" roughness={0.85} />}>
        <TerrainMaterial />
      </Suspense>
    )
  }

  if (!terrain.enabled || !terrain.heightData) return null

  // Generate 4x4 seamless chunks grid
  const chunks = []
  for (let cz = 0; cz < CHUNK_COUNT; cz++) {
    for (let cx = 0; cx < CHUNK_COUNT; cx++) {
      chunks.push(
        <TerrainChunk
          key={`${cx}-${cz}-${terrain.resolution}`}
          cx={cx}
          cz={cz}
          terrain={terrain}
          mode={mode}
          createTerrainMaterial={createTerrainMaterial}
        />
      )
    }
  }

  return <group>{chunks}</group>
}

export default Terrain

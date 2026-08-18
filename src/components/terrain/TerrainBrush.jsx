import React, { useRef, useState, useCallback } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import useEditorStore from '../../store/useEditorStore'
import useSceneStore from '../../store/useSceneStore'
import { applyBrush, worldToHeightmapCoords, createHeightmapData } from '../../utils/terrainUtils'

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const brushIndicatorGeo = new THREE.RingGeometry(0.9, 1, 64)

function TerrainBrush() {
  const brushRef = useRef()
  const isActive = useRef(false)
  const { camera, gl, scene } = useThree()

  const mode = useEditorStore((s) => s.mode)
  const activeTool = useEditorStore((s) => s.activeTool)
  const brushSize = useEditorStore((s) => s.brushSize)
  const brushStrength = useEditorStore((s) => s.brushStrength)

  const terrain = useSceneStore((s) => s.terrain)
  const updateTerrainHeightData = useSceneStore((s) => s.updateTerrainHeightData)

  const isTerrainTool = activeTool.startsWith('terrain-')
  const visible = mode === 'edit' && isTerrainTool

  // Get the brush mode (raise/lower/flatten/smooth)
  const getBrushMode = () => {
    switch (activeTool) {
      case 'terrain-raise': return 'raise'
      case 'terrain-lower': return 'lower'
      case 'terrain-flatten': return 'flatten'
      case 'terrain-smooth': return 'smooth'
      default: return 'raise'
    }
  }

  // Find terrain intersection
  const getTerrainIntersection = useCallback(
    (event) => {
      const rect = gl.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

      raycaster.setFromCamera(pointer, camera)

      // Find all terrain chunks in the scene
      const terrainChunks = []
      scene.traverse((child) => {
        if (child.isMesh && child.name && child.name.startsWith('terrain-chunk-')) {
          terrainChunks.push(child)
        }
      })
      if (terrainChunks.length === 0) return null

      const intersects = raycaster.intersectObjects(terrainChunks, false)
      if (intersects.length > 0) {
        return intersects[0].point
      }
      return null
    },
    [camera, gl, scene]
  )

  // Apply brush to terrain
  const applyBrushStroke = useCallback(
    (worldPoint) => {
      if (!terrain.heightData || !terrain.enabled) return

      const coords = worldToHeightmapCoords(
        worldPoint.x,
        worldPoint.z,
        terrain.width,
        terrain.depth,
        terrain.resolution
      )

      // Scale brush size to grid coords
      const gridBrushSize = (brushSize / terrain.width) * terrain.resolution

      // Copy heightmap data (Float32Array is mutable, but we need to trigger React update)
      const newHeightData = new Float32Array(terrain.heightData)

      applyBrush(
        newHeightData,
        terrain.resolution,
        coords.x,
        coords.z,
        gridBrushSize,
        brushStrength,
        getBrushMode()
      )

      updateTerrainHeightData(newHeightData)
    },
    [terrain, brushSize, brushStrength, activeTool, updateTerrainHeightData]
  )

  // Handle mouse events
  useFrame(() => {
    if (!visible || !brushRef.current) return

    // Update brush indicator visibility
    brushRef.current.visible = visible
  })

  // Mouse event handlers are attached to the canvas
  React.useEffect(() => {
    if (!visible) return

    const canvas = gl.domElement

    const onPointerMove = (e) => {
      const point = getTerrainIntersection(e)
      if (point && brushRef.current) {
        brushRef.current.position.set(point.x, point.y + 0.1, point.z)
      }

      if (isActive.current && point) {
        applyBrushStroke(point)
      }
    }

    const onPointerDown = (e) => {
      if (e.button !== 0) return // Left click only
      // Don't activate brush if clicking on UI panels
      if (e.target !== canvas) return

      const point = getTerrainIntersection(e)
      if (point) {
        isActive.current = true
        applyBrushStroke(point)
      }
    }

    const onPointerUp = () => {
      isActive.current = false
    }

    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointerup', onPointerUp)

    return () => {
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
    }
  }, [visible, getTerrainIntersection, applyBrushStroke, gl])

  if (!visible) return null

  // Brush scale based on brushSize
  const worldBrushSize = brushSize
  const brushScale = worldBrushSize / 2

  return (
    <group ref={brushRef} position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {/* Brush indicator ring */}
      <mesh>
        <ringGeometry args={[brushScale * 0.9, brushScale, 64]} />
        <meshBasicMaterial
          color="#00d4ff"
          transparent
          opacity={0.6}
          side={THREE.DoubleSide}
          depthTest={false}
        />
      </mesh>

      {/* Brush fill */}
      <mesh>
        <circleGeometry args={[brushScale * 0.9, 64]} />
        <meshBasicMaterial
          color="#00d4ff"
          transparent
          opacity={0.1}
          side={THREE.DoubleSide}
          depthTest={false}
        />
      </mesh>
    </group>
  )
}

export default TerrainBrush

import React, { useMemo, useCallback, Suspense, useRef, useEffect } from 'react'
import { RigidBody, MeshCollider } from '@react-three/rapier'
import { TransformControls, useGLTF, useFBX, Html } from '@react-three/drei'
import * as THREE from 'three'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import useEditorStore from '../../store/useEditorStore'
import useSceneStore from '../../store/useSceneStore'
import CharacterModel from '../character/CharacterModel'

/**
 * Renders a single primitive mesh (box, sphere, etc).
 */
function PrimitiveMesh({ obj }) {
  const geometry = useMemo(() => {
    switch (obj.primitiveType) {
      case 'box':
        return <boxGeometry args={[1, 1, 1]} />
      case 'sphere':
        return <sphereGeometry args={[0.5, 32, 32]} />
      case 'cylinder':
        return <cylinderGeometry args={[0.5, 0.5, 1, 32]} />
      case 'cone':
        return <coneGeometry args={[0.5, 1, 32]} />
      case 'torus':
        return <torusGeometry args={[0.4, 0.15, 16, 48]} />
      default:
        return <boxGeometry args={[1, 1, 1]} />
    }
  }, [obj.primitiveType])

  const castShadow = obj.castShadow ?? true
  const receiveShadow = obj.receiveShadow ?? true

  return (
    <mesh castShadow={castShadow} receiveShadow={receiveShadow}>
      {geometry}
      <meshStandardMaterial
        color={obj.material.color}
        metalness={obj.material.metalness}
        roughness={obj.material.roughness}
      />
    </mesh>
  )
}

/**
 * GLTF Model Loader Inner
 */
function GLTFModelMeshInner({ modelPath, objId }) {
  const { scene } = useGLTF(modelPath)
  const updateObject = useSceneStore((s) => s.updateObject)
  const obj = useSceneStore((s) => s.sceneObjects.find(o => o.id === objId))

  const castShadow = obj?.castShadow ?? true
  const receiveShadow = obj?.receiveShadow ?? true

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(scene)
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = castShadow
        child.receiveShadow = receiveShadow
      }
    })
    return clone
  }, [scene, castShadow, receiveShadow])

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene)
    if (!box.isEmpty()) {
      const size = new THREE.Vector3()
      box.getSize(size)
      
      const currentObj = useSceneStore.getState().sceneObjects.find(o => o.id === objId)
      if (currentObj) {
        const originalX = size.x
        const originalY = size.y
        const originalZ = size.z
        const computedOriginalSize = [originalX, originalY, originalZ]

        // Auto-scale down huge models if they exceed 5 meters on first spawn
        const maxDim = Math.max(originalX, originalY, originalZ)
        const needsAutoScale = maxDim > 5.0 && !currentObj.originalSize
        
        const updates = {}
        if (!currentObj.originalSize || Math.abs(currentObj.originalSize[0] - originalX) > 0.001) {
          updates.originalSize = computedOriginalSize
        }
        
        if (needsAutoScale) {
          // Fit comfortably to 3.0 meters maximum size
          const scaleFactor = 3.0 / maxDim
          updates.scale = [scaleFactor, scaleFactor, scaleFactor]
        }

        if (Object.keys(updates).length > 0) {
          updateObject(objId, updates)
        }
      }
    }
  }, [scene, objId, updateObject])

  return <primitive object={clonedScene} />
}

/**
 * FBX Model Loader Inner
 */
function FBXModelMeshInner({ modelPath, objId }) {
  const fbx = useFBX(modelPath)
  const updateObject = useSceneStore((s) => s.updateObject)
  const obj = useSceneStore((s) => s.sceneObjects.find(o => o.id === objId))

  const castShadow = obj?.castShadow ?? true
  const receiveShadow = obj?.receiveShadow ?? true

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(fbx)
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = castShadow
        child.receiveShadow = receiveShadow
      }
    })
    return clone
  }, [fbx, castShadow, receiveShadow])

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(fbx)
    if (!box.isEmpty()) {
      const size = new THREE.Vector3()
      box.getSize(size)
      
      const currentObj = useSceneStore.getState().sceneObjects.find(o => o.id === objId)
      if (currentObj) {
        const originalX = size.x
        const originalY = size.y
        const originalZ = size.z
        const computedOriginalSize = [originalX, originalY, originalZ]

        // Auto-scale down huge models if they exceed 5 meters on first spawn
        const maxDim = Math.max(originalX, originalY, originalZ)
        const needsAutoScale = maxDim > 5.0 && !currentObj.originalSize
        
        const updates = {}
        if (!currentObj.originalSize || Math.abs(currentObj.originalSize[0] - originalX) > 0.001) {
          updates.originalSize = computedOriginalSize
        }
        
        if (needsAutoScale) {
          // Fit comfortably to 3.0 meters maximum size
          const scaleFactor = 3.0 / maxDim
          updates.scale = [scaleFactor, scaleFactor, scaleFactor]
        }

        if (Object.keys(updates).length > 0) {
          updateObject(objId, updates)
        }
      }
    }
  }, [fbx, objId, updateObject])

  // FBX files are usually exported in centimeters, so scale by 0.01 for standard scene units
  return <primitive object={clonedScene} scale={[0.01, 0.01, 0.01]} />
}

/**
 * Inner model loader — hooks called unconditionally at top level.
 */
function ModelMeshInner({ modelPath, objId }) {
  const isFBX = modelPath && (modelPath.split('#').pop() === 'fbx' || modelPath.toLowerCase().endsWith('.fbx'))

  if (isFBX) {
    return <FBXModelMeshInner modelPath={modelPath} objId={objId} />
  }

  return <GLTFModelMeshInner modelPath={modelPath} objId={objId} />
}

/**
 * Loading placeholder shown while GLTF suspends.
 */
function ModelLoadingPlaceholder() {
  return (
    <mesh castShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color="#3a4fd4"
        wireframe
        transparent
        opacity={0.5}
      />
    </mesh>
  )
}

/**
 * Error placeholder shown when modelPath is invalid/missing.
 */
function ModelErrorPlaceholder() {
  return (
    <mesh castShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#dd3333" wireframe />
    </mesh>
  )
}

/**
 * Renders a GLTF/GLB model with Suspense.
 */
function ModelMesh({ obj }) {
  if (!obj.modelPath) return <ModelErrorPlaceholder />

  return (
    <Suspense fallback={<ModelLoadingPlaceholder />}>
      <ModelMeshInner modelPath={obj.modelPath} objId={obj.id} />
    </Suspense>
  )
}

/**
 * Player spawn marker — always visible in edit mode.
 * Supports visual selection and dragging using TransformControls.
 */
function PlayerSpawnMarker() {
  const character = useSceneStore((s) => s.character)
  const terrain = useSceneStore((s) => s.terrain)
  const mode = useEditorStore((s) => s.mode)
  const selectedObjectId = useEditorStore((s) => s.selectedObjectId)
  const activeTool = useEditorStore((s) => s.activeTool)
  const selectObject = useEditorStore((s) => s.selectObject)
  const setCharacter = useSceneStore((s) => s.setCharacter)
  const markerRef = useRef()

  if (mode !== 'edit' || !character.enabled) return null

  const isSelected = selectedObjectId === '__character__'
  const [sx, , sz] = character.spawnPosition || [0, 0, 0]

  const terrainY = terrain.heightData
    ? (() => {
        const res = terrain.resolution
        const x = Math.round(((sx + terrain.width / 2) / terrain.width) * (res - 1))
        const z = Math.round(((sz + terrain.depth / 2) / terrain.depth) * (res - 1))
        const idx = Math.max(0, Math.min(res - 1, z)) * res + Math.max(0, Math.min(res - 1, x))
        return (terrain.heightData[idx] || 0) * terrain.maxHeight
      })()
    : 0

  const pos = [sx, terrainY, sz]

  const handleClick = (e) => {
    e.stopPropagation()
    selectObject('__character__')
    const currentTool = useEditorStore.getState().activeTool
    if (currentTool === 'select') {
      useEditorStore.getState().setTool('move')
    }
  }

  const handleTransformChange = (e) => {
    if (!e) return
    const target = e.target?.object
    if (!target) return
    setCharacter({
      spawnPosition: [target.position.x, target.position.y, target.position.z]
    })
  }

  const hasModel = !!character.modelPath

  return (
    <>
      <group ref={markerRef} position={pos} onClick={handleClick}>
        {hasModel ? (
          <Suspense fallback={
            <mesh position={[0, 0.65, 0]}>
              <capsuleGeometry args={[0.3, 0.7, 4, 8]} />
              <meshBasicMaterial 
                color={isSelected ? "#00d4ff" : "#00ff88"} 
                wireframe 
                transparent 
                opacity={0.7} 
              />
            </mesh>
          }>
            <group rotation={[0, Math.PI, 0]}>
              <CharacterModel
                modelPath={character.modelPath}
                animations={character.animations}
                currentAction="idle"
              />
            </group>
          </Suspense>
        ) : (
          <mesh position={[0, 0.65, 0]}>
            <capsuleGeometry args={[0.3, 0.7, 4, 8]} />
            <meshBasicMaterial 
              color={isSelected ? "#00d4ff" : "#00ff88"} 
              wireframe 
              transparent 
              opacity={0.7} 
            />
          </mesh>
        )}

        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.45, 0.6, 32]} />
          <meshBasicMaterial 
            color={isSelected ? "#00d4ff" : "#00ff88"} 
            transparent 
            opacity={0.9} 
            side={THREE.DoubleSide} 
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.65, 0.75, 32]} />
          <meshBasicMaterial 
            color={isSelected ? "#00d4ff" : "#00ff88"} 
            transparent 
            opacity={0.35} 
            side={THREE.DoubleSide} 
          />
        </mesh>
        <Html
          position={[0, 2.0, 0]}
          center
          zIndexRange={[0, 5]}
          style={{
            pointerEvents: 'none',
            userSelect: 'none',
            color: isSelected ? '#00d4ff' : '#00ff88',
            fontSize: '11px',
            fontFamily: 'monospace',
            fontWeight: 700,
            background: 'rgba(0,0,0,0.6)',
            padding: '2px 7px',
            borderRadius: '4px',
            border: isSelected ? '1px solid #00d4ff' : '1px solid #00ff88',
            whiteSpace: 'nowrap',
            letterSpacing: '0.05em',
          }}
        >
          PLAYER SPAWN {isSelected && '(SELECTED)'}
        </Html>
      </group>

      {isSelected && (activeTool === 'move') && (
        <TransformControls
          object={markerRef}
          mode="translate"
          showY={false} // Character snaps horizontally to the ground, so lock Y movement
          onMouseUp={handleTransformChange}
        />
      )}
    </>
  )
}

/**
 * Wraps a scene object with physics RigidBody + MeshCollider and TransformControls.
 */
function SceneObject({ obj }) {
  const mode = useEditorStore((s) => s.mode)
  const selectedObjectId = useEditorStore((s) => s.selectedObjectId)
  const activeTool = useEditorStore((s) => s.activeTool)
  const selectObject = useEditorStore((s) => s.selectObject)
  const updateObject = useSceneStore((s) => s.updateObject)

  const outerRef = useRef()
  const isSelected = selectedObjectId === obj.id
  const isEditing = mode === 'edit'

  const handleClick = useCallback(
    (e) => {
      if (!isEditing) return
      e.stopPropagation()
      selectObject(obj.id)
      
      const currentTool = useEditorStore.getState().activeTool
      if (currentTool === 'select') {
        useEditorStore.getState().setTool('move')
      }
    },
    [isEditing, selectObject, obj.id]
  )

  const getTransformMode = () => {
    switch (activeTool) {
      case 'move': return 'translate'
      case 'rotate': return 'rotate'
      case 'scale': return 'scale'
      default: return 'translate'
    }
  }

  const handleTransformChange = useCallback(
    (e) => {
      if (!e) return
      const target = e.target?.object
      if (!target) return
      updateObject(obj.id, {
        position: [target.position.x, target.position.y, target.position.z],
        rotation: [target.rotation.x, target.rotation.y, target.rotation.z],
        scale: [target.scale.x, target.scale.y, target.scale.z],
      })
    },
    [obj.id, updateObject]
  )

  const position = obj.position || [0, 0, 0]
  const rotation = obj.rotation || [0, 0, 0]
  const scale = obj.scale || [1, 1, 1]

  const renderMesh = () => {
    if (obj.type === 'primitive') {
      return <PrimitiveMesh obj={obj} />
    }
    if (obj.type === 'mesh' && obj.modelPath) {
      return <ModelMesh obj={obj} />
    }
    return (
      <mesh>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
        <meshStandardMaterial color="#666" wireframe />
      </mesh>
    )
  }

  // Edit mode rendering
  if (isEditing) {
    return (
      <>
        <group
          ref={outerRef}
          position={position}
          rotation={rotation}
          scale={scale}
          onClick={handleClick}
        >
          {renderMesh()}

          {/* Selection highlight */}
          {isSelected && (
            <mesh>
              {obj.type === 'primitive' && obj.primitiveType === 'sphere' ? (
                <sphereGeometry args={[0.51, 16, 16]} />
              ) : (
                <boxGeometry
                  args={[
                    (obj.originalSize?.[0] || 1) * 1.02,
                    (obj.originalSize?.[1] || 1) * 1.02,
                    (obj.originalSize?.[2] || 1) * 1.02,
                  ]}
                />
              )}
              <meshBasicMaterial
                color="#00d4ff"
                wireframe
                transparent
                opacity={0.3}
              />
            </mesh>
          )}
        </group>

        {isSelected && (activeTool === 'move' || activeTool === 'rotate' || activeTool === 'scale') && (
          <TransformControls
            object={outerRef}
            mode={getTransformMode()}
            onMouseUp={handleTransformChange}
          />
        )}
      </>
    )
  }

  // Play mode rendering with Rapier Physics
  if (obj.physics?.enabled && obj.physics?.colliderType !== 'none') {
    const rawColliderType = obj.physics.colliderType || 'hull'
    const colliderType =
      rawColliderType === 'box'
        ? 'cuboid'
        : rawColliderType === 'sphere'
        ? 'ball'
        : rawColliderType

    return (
      <RigidBody
        type={obj.physics.bodyType || 'fixed'}
        colliders={false}
        position={position}
        rotation={rotation}
        scale={scale}
        friction={obj.physics.friction ?? 0.5}
        restitution={obj.physics.restitution ?? 0.2}
        mass={obj.physics.mass ?? 1}
      >
        <MeshCollider type={colliderType}>
          {renderMesh()}
        </MeshCollider>
      </RigidBody>
    )
  }

  // Play mode without physics
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {renderMesh()}
    </group>
  )
}

/**
 * Renders all scene objects from the store + utility markers.
 */
function SceneRenderer() {
  const sceneObjects = useSceneStore((s) => s.sceneObjects)

  return (
    <>
      {sceneObjects.map((obj) => (
        <SceneObject key={obj.id} obj={obj} />
      ))}
      <PlayerSpawnMarker />
    </>
  )
}

export default SceneRenderer

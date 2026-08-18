import React, { useMemo, Suspense } from 'react'
import { RigidBody } from '@react-three/rapier'
import { useGLTF } from '@react-three/drei'

/**
 * Renders a single environment object with physics.
 * Supports Convex Hull and Triangle Mesh colliders.
 */
function EnvironmentObject({ modelPath, position, rotation, scale, physics }) {
  const { scene } = useGLTF(modelPath)

  const clonedScene = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })
    return clone
  }, [scene])

  if (!physics || !physics.enabled) {
    return (
      <group position={position} rotation={rotation} scale={scale}>
        <primitive object={clonedScene} />
      </group>
    )
  }

  return (
    <RigidBody
      type={physics.bodyType || 'fixed'}
      colliders={physics.colliderType || 'hull'}
      position={position}
      rotation={rotation}
      scale={scale}
      friction={physics.friction || 0.5}
      restitution={physics.restitution || 0.2}
      mass={physics.mass || 1}
    >
      <primitive object={clonedScene} />
    </RigidBody>
  )
}

export default EnvironmentObject

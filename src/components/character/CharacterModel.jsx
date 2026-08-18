import React, { useEffect, useMemo, useRef, useState, useCallback, Suspense } from 'react'
import { useGLTF, useAnimations, useFBX } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import useSceneStore from '../../store/useSceneStore'

/**
 * Plays animations on a loaded model group.
 */
function usePlayAction(actions, currentAction) {
  useEffect(() => {
    if (!actions || Object.keys(actions).length === 0) return

    const actionName = currentAction || 'idle'
    let targetAction = null

    // Search through available actions (case-insensitive match)
    for (const [name, action] of Object.entries(actions)) {
      const lowerName = name.toLowerCase()
      if (
        lowerName.includes(actionName) ||
        (actionName === 'idle' && (lowerName.includes('idle') || lowerName.includes('stand'))) ||
        (actionName === 'walk' && lowerName.includes('walk')) ||
        (actionName === 'run' && (lowerName.includes('run') || lowerName.includes('sprint'))) ||
        (actionName === 'jump' && lowerName.includes('jump'))
      ) {
        targetAction = action
        break
      }
    }

    // Fallback to the first available animation
    if (!targetAction) {
      const allActions = Object.values(actions)
      if (allActions.length > 0) {
        targetAction = allActions[0]
      }
    }

    if (targetAction) {
      // Crossfade from current action to target action
      Object.values(actions).forEach((a) => {
        if (a !== targetAction && a.isRunning()) {
          a.fadeOut(0.3)
        }
      })
      targetAction.reset().fadeIn(0.3).play()
    }

    return () => {
      if (targetAction) {
        targetAction.fadeOut(0.3)
      }
    }
  }, [currentAction, actions])
}

/**
 * Loader components to load external animations in background.
 */
function GLTFAnimationLoader({ url, slot, onClipLoaded }) {
  const { animations } = useGLTF(url)
  useEffect(() => {
    if (animations && animations.length > 0) {
      const clip = animations[0].clone()
      clip.name = slot
      onClipLoaded(slot, clip)
    }
  }, [animations, slot, onClipLoaded])
  return null
}

function FBXAnimationLoader({ url, slot, onClipLoaded }) {
  const fbx = useFBX(url)
  useEffect(() => {
    if (fbx.animations && fbx.animations.length > 0) {
      const clip = fbx.animations[0].clone()
      clip.name = slot
      onClipLoaded(slot, clip)
    }
  }, [fbx.animations, slot, onClipLoaded])
  return null
}

function AnimationLoader({ slot, url, onClipLoaded }) {
  const isFBX = url && (url.split('#').pop() === 'fbx' || url.toLowerCase().endsWith('.fbx'))
  if (isFBX) {
    return <FBXAnimationLoader url={url} slot={slot} onClipLoaded={onClipLoaded} />
  }
  return <GLTFAnimationLoader url={url} slot={slot} onClipLoaded={onClipLoaded} />
}

/**
 * Inner component for rendering and animating GLTF/GLB models.
 */
function GLTFModelInner({ modelPath, currentAction, animationsConfig }) {
  const group = useRef()
  const { scene, animations: baseAnimations } = useGLTF(modelPath)
  const [loadedClips, setLoadedClips] = useState({})
  const [actions, setActions] = useState({})
  const mixerRef = useRef()

  const handleClipLoaded = useCallback((slot, clip) => {
    setLoadedClips((prev) => ({ ...prev, [slot]: clip }))
  }, [])

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(scene)
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })
    return clone
  }, [scene])

  const allClips = useMemo(() => {
    const clips = [...baseAnimations]
    Object.entries(loadedClips).forEach(([slot, clip]) => {
      const existingIdx = clips.findIndex((c) => c.name === slot)
      if (existingIdx !== -1) {
        clips[existingIdx] = clip
      } else {
        clips.push(clip)
      }
    })
    return clips
  }, [baseAnimations, loadedClips])

  useEffect(() => {
    if (group.current) {
      mixerRef.current = new THREE.AnimationMixer(group.current)
    }
    return () => {
      if (mixerRef.current) {
        mixerRef.current.stopAllAction()
      }
    }
  }, [])

  useEffect(() => {
    if (!mixerRef.current || allClips.length === 0) return
    const mixer = mixerRef.current
    mixer.stopAllAction()
    const nextActions = {}
    allClips.forEach((clip) => {
      const action = mixer.clipAction(clip)
      nextActions[clip.name] = action
    })
    setActions(nextActions)
  }, [allClips])

  useFrame((state, delta) => {
    if (mixerRef.current) {
      mixerRef.current.update(delta)
    }
  })

  usePlayAction(actions, currentAction)

  return (
    <group ref={group}>
      {Object.entries(animationsConfig).map(([slot, url]) => {
        if (!url) return null
        return (
          <Suspense key={slot} fallback={null}>
            <AnimationLoader slot={slot} url={url} onClipLoaded={handleClipLoaded} />
          </Suspense>
        )
      })}
      <primitive object={clonedScene} scale={[1, 1, 1]} />
    </group>
  )
}

/**
 * Inner component for rendering and animating FBX models.
 */
function FBXModelInner({ modelPath, currentAction, animationsConfig }) {
  const group = useRef()
  const fbx = useFBX(modelPath)
  const [loadedClips, setLoadedClips] = useState({})
  const [actions, setActions] = useState({})
  const mixerRef = useRef()

  const handleClipLoaded = useCallback((slot, clip) => {
    setLoadedClips((prev) => ({ ...prev, [slot]: clip }))
  }, [])

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(fbx)
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })
    return clone
  }, [fbx])

  const allClips = useMemo(() => {
    const clips = [...(fbx.animations || [])]
    Object.entries(loadedClips).forEach(([slot, clip]) => {
      const existingIdx = clips.findIndex((c) => c.name === slot)
      if (existingIdx !== -1) {
        clips[existingIdx] = clip
      } else {
        clips.push(clip)
      }
    })
    return clips
  }, [fbx.animations, loadedClips])

  useEffect(() => {
    if (group.current) {
      mixerRef.current = new THREE.AnimationMixer(group.current)
    }
    return () => {
      if (mixerRef.current) {
        mixerRef.current.stopAllAction()
      }
    }
  }, [])

  useEffect(() => {
    if (!mixerRef.current || allClips.length === 0) return
    const mixer = mixerRef.current
    mixer.stopAllAction()
    const nextActions = {}
    allClips.forEach((clip) => {
      const action = mixer.clipAction(clip)
      nextActions[clip.name] = action
    })
    setActions(nextActions)
  }, [allClips])

  useFrame((state, delta) => {
    if (mixerRef.current) {
      mixerRef.current.update(delta)
    }
  })

  usePlayAction(actions, currentAction)

  return (
    <group ref={group}>
      {Object.entries(animationsConfig).map(([slot, url]) => {
        if (!url) return null
        return (
          <Suspense key={slot} fallback={null}>
            <AnimationLoader slot={slot} url={url} onClipLoaded={handleClipLoaded} />
          </Suspense>
        )
      })}
      <primitive object={clonedScene} scale={[0.01, 0.01, 0.01]} />
    </group>
  )
}

/**
 * Character model component that supports both GLTF/GLB and FBX models.
 */
function CharacterModel({ modelPath, currentAction, animations }) {
  const character = useSceneStore((s) => s.character)
  const anims = animations || character.animations || {}

  if (!modelPath) return null

  // Detect format based on the hash appended by fileLoader (e.g. #fbx)
  const isFBX = modelPath.split('#').pop() === 'fbx' || modelPath.toLowerCase().endsWith('.fbx')

  if (isFBX) {
    return <FBXModelInner modelPath={modelPath} currentAction={currentAction} animationsConfig={anims} />
  }

  return <GLTFModelInner modelPath={modelPath} currentAction={currentAction} animationsConfig={anims} />
}

export default CharacterModel

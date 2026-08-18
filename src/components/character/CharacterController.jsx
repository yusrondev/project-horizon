import React, { useRef, useEffect, useMemo, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RigidBody, CapsuleCollider, BallCollider, useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import useSceneStore from '../../store/useSceneStore'
import useEditorStore from '../../store/useEditorStore'
import CharacterModel from './CharacterModel'
import { getTerrainHeightAt } from '../../utils/terrainUtils'

// ─── Constants ───────────────────────────────────────────
const CAMERA_MIN_DISTANCE = 2.5
const CAMERA_MAX_DISTANCE = 20
const CAMERA_DEFAULT_DISTANCE = 8
const CAMERA_HEIGHT_OFFSET = 1.6      // Pivot height above character feet
const CAMERA_COLLISION_PADDING = 0.3
const CAMERA_FOLLOW_SPEED = 8         // Higher = snappier follow
const CAMERA_ROTATION_SPEED = 6       // Higher = snappier rotation lerp
const MOUSE_SENSITIVITY = 0.003
const ZOOM_SENSITIVITY = 1.2
const MIN_POLAR_ANGLE = 0.15          // Prevent looking straight down (radians)
const MAX_POLAR_ANGLE = Math.PI * 0.45 // Prevent looking straight up
const GROUND_CHECK_OFFSET = 0.8
const DECELERATION = 0.12             // Per-frame multiplier for velocity damping

// Reusable THREE objects (avoid GC)
const _cameraIdealPos = new THREE.Vector3()
const _cameraIdealTarget = new THREE.Vector3()
const _camDir = new THREE.Vector3()
const _moveDir = new THREE.Vector3()
const _cameraForward = new THREE.Vector3()
const _cameraRight = new THREE.Vector3()
const _rayOrigin = new THREE.Vector3()
const _rayDir = new THREE.Vector3()
const _spherical = new THREE.Spherical()

/**
 * Professional Third-Person Character Controller
 *
 * Camera System:
 * - Mouse orbit: Move mouse freely to rotate camera around character
 * - Scroll wheel: Zoom in/out
 * - Camera collision: Raycast to prevent clipping through geometry
 * - Smooth follow: Critically damped spring-like interpolation
 * - Polar angle clamping: Prevent going under terrain or straight up
 *
 * Movement:
 * - WASD: Move relative to camera facing direction
 * - Shift: Sprint
 * - Space: Jump
 * - ESC: Exit play mode
 * - Character auto-rotates to face movement direction
 */
function CharacterController() {
  const character = useSceneStore((s) => s.character)
  const terrain = useSceneStore((s) => s.terrain)
  const mode = useEditorStore((s) => s.mode)
  const bodyRef = useRef()
  const modelRef = useRef()
  const { camera, gl, scene } = useThree()
  const { rapier, world } = useRapier()
  const [activeAction, setActiveAction] = useState('idle')

  // ─── Compute actual spawn Y based on terrain height ──────
  const spawnPosition = useMemo(() => {
    const [sx, , sz] = character.spawnPosition
    const terrainY = getTerrainHeightAt(
      terrain.heightData,
      terrain.resolution,
      sx,
      sz,
      terrain.width,
      terrain.depth,
      terrain.maxHeight
    )
    // Place character capsule bottom just above terrain surface
    // Capsule collider: height=0.7, radius=0.3 → center is at 0.65 above pivot
    return [sx, terrainY + 1.2, sz]
  }, [character.spawnPosition, terrain.heightData, terrain.resolution, terrain.width, terrain.depth, terrain.maxHeight])

  // ─── Input State ─────────────────────────────────────────
  const keys = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
  })

  // ─── Camera Orbit State ──────────────────────────────────
  const orbit = useRef({
    azimuth: Math.PI,           // Horizontal angle (yaw), start behind character
    polar: Math.PI * 0.3,       // Vertical angle (pitch)
    distance: CAMERA_DEFAULT_DISTANCE,
    targetDistance: CAMERA_DEFAULT_DISTANCE,
    // Smooth follow targets
    currentPos: new THREE.Vector3(0, 10, 15),
    currentTarget: new THREE.Vector3(),
    // Character pivot (smoothed)
    pivotPos: new THREE.Vector3(),
    isPointerLocked: false,
  })

  // ─── Character State ─────────────────────────────────────
  const charState = useRef({
    targetRotation: 0,
    currentRotation: 0,
    isGrounded: true,
    groundTimer: 0,
    currentAction: 'idle',
    lastGroundY: 0,
  })

  // ─── Raycaster for camera collision ──────────────────────
  const raycaster = useRef(new THREE.Raycaster())

  // ─── Keyboard Event Handlers ─────────────────────────────
  useEffect(() => {
    if (mode !== 'play') return

    const handleKeyDown = (e) => {
      switch (e.code) {
        case 'KeyW': keys.current.forward = true; break
        case 'KeyS': keys.current.backward = true; break
        case 'KeyA': keys.current.left = true; break
        case 'KeyD': keys.current.right = true; break
        case 'ShiftLeft':
        case 'ShiftRight': keys.current.sprint = true; break
        case 'Space':
          e.preventDefault()
          keys.current.jump = true
          break
        case 'Escape':
          // Exit pointer lock first, then exit play mode
          if (document.pointerLockElement) {
            document.exitPointerLock()
          }
          useEditorStore.getState().setMode('edit')
          break
      }
    }

    const handleKeyUp = (e) => {
      switch (e.code) {
        case 'KeyW': keys.current.forward = false; break
        case 'KeyS': keys.current.backward = false; break
        case 'KeyA': keys.current.left = false; break
        case 'KeyD': keys.current.right = false; break
        case 'ShiftLeft':
        case 'ShiftRight': keys.current.sprint = false; break
        case 'Space': keys.current.jump = false; break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [mode])

  // ─── Mouse / Pointer Lock Handlers ───────────────────────
  useEffect(() => {
    if (mode !== 'play') return
    const canvas = gl.domElement

    // Click to lock pointer
    const handleClick = () => {
      if (!document.pointerLockElement) {
        canvas.requestPointerLock()
      }
    }

    // Mouse move → orbit camera (works both locked & unlocked)
    const handleMouseMove = (e) => {
      const o = orbit.current

      // In pointer lock: always orbit
      // Without pointer lock: only orbit on right-click drag (handled below)
      if (document.pointerLockElement) {
        o.azimuth -= e.movementX * MOUSE_SENSITIVITY
        o.polar += e.movementY * MOUSE_SENSITIVITY
        o.polar = THREE.MathUtils.clamp(o.polar, MIN_POLAR_ANGLE, MAX_POLAR_ANGLE)
      }
    }

    // Right-click drag orbit (fallback when pointer lock not active)
    let rightMouseDown = false
    const handleMouseDown = (e) => {
      if (e.button === 2) {
        rightMouseDown = true
        e.preventDefault()
      }
    }
    const handleMouseUp = (e) => {
      if (e.button === 2) rightMouseDown = false
    }
    const handleMouseMoveFallback = (e) => {
      if (rightMouseDown && !document.pointerLockElement) {
        const o = orbit.current
        o.azimuth -= e.movementX * MOUSE_SENSITIVITY
        o.polar += e.movementY * MOUSE_SENSITIVITY
        o.polar = THREE.MathUtils.clamp(o.polar, MIN_POLAR_ANGLE, MAX_POLAR_ANGLE)
      }
    }

    // Scroll wheel → zoom
    const handleWheel = (e) => {
      e.preventDefault()
      const o = orbit.current
      const zoomDelta = e.deltaY > 0 ? ZOOM_SENSITIVITY : -ZOOM_SENSITIVITY
      o.targetDistance = THREE.MathUtils.clamp(
        o.targetDistance + zoomDelta,
        CAMERA_MIN_DISTANCE,
        CAMERA_MAX_DISTANCE
      )
    }

    // Track pointer lock state
    const handlePointerLockChange = () => {
      orbit.current.isPointerLocked = !!document.pointerLockElement
    }

    // Prevent context menu on right-click
    const handleContextMenu = (e) => e.preventDefault()

    canvas.addEventListener('click', handleClick)
    canvas.addEventListener('wheel', handleWheel, { passive: false })
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mousemove', handleMouseMoveFallback)
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('pointerlockchange', handlePointerLockChange)
    canvas.addEventListener('contextmenu', handleContextMenu)

    return () => {
      canvas.removeEventListener('click', handleClick)
      canvas.removeEventListener('wheel', handleWheel)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mousemove', handleMouseMoveFallback)
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('pointerlockchange', handlePointerLockChange)
      canvas.removeEventListener('contextmenu', handleContextMenu)

      // Release pointer lock on cleanup
      if (document.pointerLockElement) {
        document.exitPointerLock()
      }
    }
  }, [mode, gl])

  // ─── Animation State ─────────────────────────────────────
  const getAnimationState = () => {
    const k = keys.current
    const cs = charState.current
    const isMoving = k.forward || k.backward || k.left || k.right

    if (!cs.isGrounded) return 'jump'
    if (isMoving && k.sprint) return 'run'
    if (isMoving) return 'walk'
    return 'idle'
  }

  // ─── Main Game Loop ──────────────────────────────────────
  // Set priority=1 to run after Rapier physics updates the translation matrices,
  // completely eliminating camera follow jitter on high refresh rate displays.
  useFrame((threeState, delta) => {
    if (mode !== 'play' || !bodyRef.current) return

    const body = bodyRef.current
    const k = keys.current
    const o = orbit.current
    const cs = charState.current
    const dt = Math.min(delta, 0.05) // Cap delta to prevent physics explosion
    const speed = k.sprint ? character.runSpeed : character.moveSpeed

    // ─── 1. Camera Direction (from orbit angles) ─────────
    // Camera forward direction projected onto XZ plane
    _cameraForward.set(
      -Math.sin(o.azimuth) * Math.cos(o.polar),
      0,
      -Math.cos(o.azimuth) * Math.cos(o.polar)
    ).normalize()

    _cameraRight.set(
      Math.sin(o.azimuth + Math.PI / 2),
      0,
      Math.cos(o.azimuth + Math.PI / 2)
    ).normalize()

    // ─── 2. Character Movement ───────────────────────────
    _moveDir.set(0, 0, 0)
    if (k.forward) _moveDir.add(_cameraForward)
    if (k.backward) _moveDir.sub(_cameraForward)
    if (k.left) _moveDir.sub(_cameraRight)
    if (k.right) _moveDir.add(_cameraRight)
    _moveDir.normalize()

    const currentVel = body.linvel()
    let newVelX, newVelZ

    if (_moveDir.lengthSq() > 0.001) {
      // Accelerate towards target velocity (framerate-independent using exp)
      const targetVelX = _moveDir.x * speed
      const targetVelZ = _moveDir.z * speed
      const accelFactor = 1 - Math.exp(-15 * dt)
      newVelX = THREE.MathUtils.lerp(currentVel.x, targetVelX, accelFactor)
      newVelZ = THREE.MathUtils.lerp(currentVel.z, targetVelZ, accelFactor)
 
      // Rotate character to face movement direction (smooth)
      cs.targetRotation = Math.atan2(_moveDir.x, _moveDir.z)
    } else {
      // Decelerate to stop (framerate-independent using exp)
      const deaccelFactor = 1 - Math.exp(-10 * dt)
      newVelX = THREE.MathUtils.lerp(currentVel.x, 0, deaccelFactor)
      newVelZ = THREE.MathUtils.lerp(currentVel.z, 0, deaccelFactor)
    }
 
    // ─── 3. Jump ─────────────────────────────────────────
    let newVelY = currentVel.y
    if (k.jump && cs.isGrounded) {
      newVelY = character.jumpForce
      cs.isGrounded = false
      cs.groundTimer = 0
      k.jump = false // Consume jump input
    }
 
    body.setLinvel({ x: newVelX, y: newVelY, z: newVelZ }, true)

    // ─── 4. Ground Detection (Stable Physics Raycasting) ───
    const pos = body.translation()

    const ray = new rapier.Ray(
      { x: pos.x, y: pos.y + 0.1, z: pos.z },
      { x: 0, y: -1, z: 0 }
    )

    const hit = world.castRay(
      ray,
      0.25,
      true,
      undefined,
      undefined,
      undefined,
      body
    )

    cs.isGrounded = hit !== null

    // ─── 5. Character Model Rotation ─────────────────────
    if (modelRef.current) {
      // Smooth rotation interpolation (prevents snapping)
      const angleDiff = cs.targetRotation - cs.currentRotation
      // Wrap angle difference to [-PI, PI]
      const wrappedDiff = ((angleDiff + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
      cs.currentRotation += wrappedDiff * Math.min(1, dt * CAMERA_ROTATION_SPEED)
      modelRef.current.rotation.y = cs.currentRotation
    }

    // ─── 6. Camera System ────────────────────────────────
    // Smoothly interpolate zoom distance
    o.distance = THREE.MathUtils.lerp(o.distance, o.targetDistance, dt * 8)

    // Calculate camera pivot point (character position + height offset)
    const pivotY = pos.y + CAMERA_HEIGHT_OFFSET
    o.pivotPos.lerp(
      new THREE.Vector3(pos.x, pivotY, pos.z),
      Math.min(1, dt * CAMERA_FOLLOW_SPEED)
    )

    // Calculate ideal camera position using spherical coordinates
    _spherical.set(o.distance, Math.PI / 2 - o.polar, o.azimuth)
    _cameraIdealPos.setFromSpherical(_spherical).add(o.pivotPos)

    // ─── 7. Camera Collision (Raycast) ───────────────────
    // Cast a ray from pivot → ideal camera position to detect obstacles
    _rayOrigin.copy(o.pivotPos)
    _rayDir.copy(_cameraIdealPos).sub(_rayOrigin)
    const rayLength = _rayDir.length()
    _rayDir.normalize()

    raycaster.current.set(_rayOrigin, _rayDir)
    raycaster.current.far = rayLength + CAMERA_COLLISION_PADDING

    // Find all meshes in scene to test collision against (exclude character)
    const meshes = []
    scene.traverse((child) => {
      if (
        child.isMesh &&
        child.name !== 'character-mesh' &&
        !child.userData?.isCharacter &&
        child.visible
      ) {
        meshes.push(child)
      }
    })

    const intersects = raycaster.current.intersectObjects(meshes, false)
    let finalDistance = o.distance

    if (intersects.length > 0) {
      const hitDist = intersects[0].distance - CAMERA_COLLISION_PADDING
      if (hitDist > 0 && hitDist < finalDistance) {
        finalDistance = Math.max(CAMERA_MIN_DISTANCE * 0.5, hitDist)
      }
    }

    // Recalculate camera position with collision-adjusted distance
    _spherical.set(finalDistance, Math.PI / 2 - o.polar, o.azimuth)
    _cameraIdealPos.setFromSpherical(_spherical).add(o.pivotPos)

    // Smooth camera position interpolation
    const followLerp = Math.min(1, dt * CAMERA_FOLLOW_SPEED)
    o.currentPos.lerp(_cameraIdealPos, followLerp)

    // Camera look-at target (slightly above pivot for better framing)
    _cameraIdealTarget.copy(o.pivotPos)
    _cameraIdealTarget.y += 0.3
    o.currentTarget.lerp(_cameraIdealTarget, followLerp)

    // Apply to camera
    camera.position.copy(o.currentPos)
    camera.lookAt(o.currentTarget)

    // ─── 8. Animation State ──────────────────────────────
    const nextAction = getAnimationState()
    if (cs.currentAction !== nextAction) {
      cs.currentAction = nextAction
      setActiveAction(nextAction)
    }
  })

  if (mode !== 'play') return null

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      position={spawnPosition}
      enabledRotations={[false, false, false]}
      linearDamping={0.5}
      mass={1}
      lockRotations
    >
      {/* Compound physics colliders: sphere at bottom to prevent ghost edge stickiness, capsule on top for torso/head */}
      <BallCollider args={[0.35]} position={[0, 0.35, 0]} friction={0} />
      <CapsuleCollider args={[0.2, 0.3]} position={[0, 0.9, 0]} friction={0} />

      {/* Character visual */}
      <group ref={modelRef}>
        {character.modelPath ? (
          <CharacterModel
            modelPath={character.modelPath}
            animations={character.animations}
            currentAction={activeAction}
          />
        ) : (
          /* Default capsule character */
          <group>
            {/* Body */}
            <mesh castShadow position={[0, 0.65, 0]} name="character-mesh" userData={{ isCharacter: true }}>
              <capsuleGeometry args={[0.3, 0.7, 8, 16]} />
              <meshStandardMaterial color="#5b8def" metalness={0.3} roughness={0.5} />
            </mesh>
            {/* Head */}
            <mesh castShadow position={[0, 1.2, 0]} userData={{ isCharacter: true }}>
              <sphereGeometry args={[0.22, 16, 16]} />
              <meshStandardMaterial color="#6b9df0" metalness={0.2} roughness={0.4} />
            </mesh>
            {/* Right Eye */}
            <mesh position={[0.08, 1.26, 0.18]} userData={{ isCharacter: true }}>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshStandardMaterial color="white" emissive="white" emissiveIntensity={0.5} />
            </mesh>
            {/* Right Pupil */}
            <mesh position={[0.08, 1.26, 0.22]} userData={{ isCharacter: true }}>
              <sphereGeometry args={[0.02, 8, 8]} />
              <meshStandardMaterial color="#1a1a2e" />
            </mesh>
            {/* Left Eye */}
            <mesh position={[-0.08, 1.26, 0.18]} userData={{ isCharacter: true }}>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshStandardMaterial color="white" emissive="white" emissiveIntensity={0.5} />
            </mesh>
            {/* Left Pupil */}
            <mesh position={[-0.08, 1.26, 0.22]} userData={{ isCharacter: true }}>
              <sphereGeometry args={[0.02, 8, 8]} />
              <meshStandardMaterial color="#1a1a2e" />
            </mesh>
          </group>
        )}
      </group>
    </RigidBody>
  )
}

export default CharacterController

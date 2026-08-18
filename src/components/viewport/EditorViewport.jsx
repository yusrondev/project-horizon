import React, { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { Preload, Stats } from '@react-three/drei'
import useEditorStore from '../../store/useEditorStore'
import EditorCamera from './EditorCamera'
import SceneRenderer from './SceneRenderer'
import GridHelper from './GridHelper'
import Terrain from '../terrain/Terrain'
import TerrainBrush from '../terrain/TerrainBrush'
import CharacterController from '../character/CharacterController'

function EditorViewport() {
  const mode = useEditorStore((s) => s.mode)
  const activeTool = useEditorStore((s) => s.activeTool)
  const showPhysicsDebug = useEditorStore((s) => s.showPhysicsDebug)
  const showPerformance = useEditorStore((s) => s.showPerformance)

  return (
    <div
      className="viewport-container"
      style={{ cursor: activeTool === 'pan' ? 'grab' : 'default' }}
    >
      <Canvas
        className="viewport-canvas"
        shadows
        camera={{ position: [15, 15, 15], fov: 60, near: 0.1, far: 1000 }}
        gl={{ antialias: true, alpha: false }}
        onPointerMissed={() => {
          if (mode === 'edit') {
            useEditorStore.getState().clearSelection()
          }
        }}
      >
        <Suspense fallback={null}>
          {/* Lighting */}
          <ambientLight intensity={0.4} color="#b8c4ff" />
          <directionalLight
            position={[30, 50, 20]}
            intensity={1.2}
            color="#fff8e7"
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-camera-far={150}
            shadow-camera-left={-50}
            shadow-camera-right={50}
            shadow-camera-top={50}
            shadow-camera-bottom={-50}
            shadow-bias={-0.001}
          />
          <directionalLight
            position={[-20, 20, -10]}
            intensity={0.3}
            color="#6088ff"
          />

          {/* Sky / Background */}
          <color attach="background" args={['#0a0a1a']} />
          <fog attach="fog" args={['#0a0a1a', 80, 200]} />

          {/* Physics World */}
          <Physics
            gravity={[0, -9.81, 0]}
            debug={showPhysicsDebug}
            paused={mode === 'edit'}
          >
            {/* Terrain */}
            <Terrain />
            <TerrainBrush />

            {/* Scene objects */}
            <SceneRenderer />

            {/* Character (play mode only) */}
            {mode === 'play' && <CharacterController />}
          </Physics>

          {/* Camera */}
          <EditorCamera />

          {/* Grid & helpers (edit mode) */}
          {mode === 'edit' && <GridHelper />}

          <Preload all />
        </Suspense>

        {showPerformance && <Stats />}
      </Canvas>

      {/* Play mode overlay */}
      {mode === 'play' && (
        <>
          <div className="play-mode-overlay">
            ▶ PLAY MODE — Press ESC to stop
          </div>
          <div className="play-controls-hint">
            <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span>
            <span><kbd>Shift</kbd> Sprint</span>
            <span><kbd>Space</kbd> Jump</span>
            <span><kbd>Click</kbd> Lock Camera</span>
            <span><kbd>Mouse</kbd> Orbit</span>
            <span><kbd>Scroll</kbd> Zoom</span>
          </div>
        </>
      )}
    </div>
  )
}

export default EditorViewport

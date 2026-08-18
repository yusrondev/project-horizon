import React, { useRef, useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import useEditorStore from '../../store/useEditorStore'

function EditorCamera() {
  const mode = useEditorStore((s) => s.mode)
  const activeTool = useEditorStore((s) => s.activeTool)
  const controlsRef = useRef()

  // Only show OrbitControls in edit mode
  if (mode !== 'edit') return null

  const isPanTool = activeTool === 'pan'

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2}
      maxDistance={200}
      maxPolarAngle={Math.PI * 0.48}
      // If Hand/Pan tool is active: left-click = PAN (2), right-click = ROTATE (0)
      // Otherwise: left-click = ROTATE (0), right-click = PAN (2)
      mouseButtons={{
        LEFT: isPanTool ? 2 : 0,
        MIDDLE: 1,
        RIGHT: isPanTool ? 0 : 2,
      }}
    />
  )
}

export default EditorCamera

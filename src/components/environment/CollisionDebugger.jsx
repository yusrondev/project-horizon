import React from 'react'
import useEditorStore from '../../store/useEditorStore'

/**
 * Collision debugger overlay.
 * Uses Rapier's built-in debug rendering via the <Physics debug> prop.
 * This component provides additional UI toggle info.
 */
function CollisionDebugger() {
  const showPhysicsDebug = useEditorStore((s) => s.showPhysicsDebug)

  if (!showPhysicsDebug) return null

  return (
    <div className="viewport-info" style={{ top: 'auto', bottom: 8, left: 8 }}>
      ⬡ Physics Debug: ON
      <br />
      <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>
        Green = hull | Blue = trimesh | Yellow = box
      </span>
    </div>
  )
}

export default CollisionDebugger

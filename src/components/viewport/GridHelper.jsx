import React from 'react'
import { GridHelper as ThreeGridHelper } from 'three'

function GridHelper() {
  return (
    <group>
      {/* Main grid */}
      <gridHelper
        args={[100, 100, '#1a2a4a', '#111830']}
        position={[0, 0.01, 0]}
      />

      {/* Axes helper */}
      <axesHelper args={[5]} position={[0, 0.02, 0]} />
    </group>
  )
}

export default GridHelper

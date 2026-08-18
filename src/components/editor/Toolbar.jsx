import React, { useState, useRef, useEffect } from 'react'
import useEditorStore from '../../store/useEditorStore'
import useSceneStore from '../../store/useSceneStore'
import { downloadSceneJSON, loadSceneFromFile } from '../../utils/sceneSerializer'

function Toolbar() {
  const mode = useEditorStore((s) => s.mode)
  const toggleMode = useEditorStore((s) => s.toggleMode)
  const activeTool = useEditorStore((s) => s.activeTool)
  const setTool = useEditorStore((s) => s.setTool)
  const showPhysicsDebug = useEditorStore((s) => s.showPhysicsDebug)
  const togglePhysicsDebug = useEditorStore((s) => s.togglePhysicsDebug)
  const showPerformance = useEditorStore((s) => s.showPerformance)
  const togglePerformance = useEditorStore((s) => s.togglePerformance)
  const toggleAnimationMapper = useEditorStore((s) => s.toggleAnimationMapper)

  const sceneName = useSceneStore((s) => s.sceneName)
  const exportScene = useSceneStore((s) => s.exportScene)
  const importScene = useSceneStore((s) => s.importScene)
  const addObject = useSceneStore((s) => s.addObject)

  const [showAddMenu, setShowAddMenu] = useState(false)
  const addMenuRef = useRef(null)

  useEffect(() => {
    const handleClick = (e) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setShowAddMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleSave = () => {
    const json = exportScene()
    downloadSceneJSON(json, `${sceneName.replace(/\s+/g, '_')}.json`)
  }

  const handleLoad = async () => {
    const json = await loadSceneFromFile()
    if (json) {
      importScene(json)
    }
  }

  const handleAddPrimitive = (primitiveType) => {
    const names = { box: 'Cube', sphere: 'Sphere', cylinder: 'Cylinder', cone: 'Cone', torus: 'Torus' }
    addObject({
      name: names[primitiveType] || 'Object',
      type: 'primitive',
      primitiveType,
      position: [0, 1, 0],
      material: {
        color: '#6c7ae0',
        metalness: 0.2,
        roughness: 0.6,
      },
    })
    setShowAddMenu(false)
  }

  const transformTools = [
    { key: 'pan', icon: '✋', label: 'Pan View (Hand)' },
    { key: 'select', icon: '⊙', label: 'Select' },
    { key: 'move', icon: '✥', label: 'Move' },
    { key: 'rotate', icon: '↻', label: 'Rotate' },
    { key: 'scale', icon: '⤢', label: 'Scale' },
  ]

  return (
    <div className="toolbar">
      {/* Play/Pause */}
      <div className="toolbar-group">
        <button
          className={`toolbar-btn play-btn ${mode === 'play' ? 'playing' : ''}`}
          onClick={toggleMode}
          title={mode === 'edit' ? 'Play (F5)' : 'Stop (Esc)'}
        >
          {mode === 'edit' ? '▶ Play' : '⏹ Stop'}
        </button>
        <span className={`toolbar-mode-badge ${mode}`}>
          {mode === 'edit' ? 'EDIT' : 'PLAY'}
        </span>
      </div>

      {/* Transform Tools */}
      {mode === 'edit' && (
        <div className="toolbar-group">
          {transformTools.map((t) => (
            <button
              key={t.key}
              className={`toolbar-btn ${activeTool === t.key ? 'active' : ''}`}
              onClick={() => setTool(t.key)}
              title={t.label}
            >
              {t.icon}
            </button>
          ))}
        </div>
      )}

      {/* Add Object */}
      {mode === 'edit' && (
        <div className="toolbar-group" ref={addMenuRef} style={{ position: 'relative' }}>
          <button
            className="toolbar-btn"
            onClick={() => setShowAddMenu(!showAddMenu)}
            title="Add Object"
          >
            ＋ Add
          </button>
          {showAddMenu && (
            <div className="add-object-menu">
              <div className="add-object-item" onClick={() => handleAddPrimitive('box')}>
                <span className="icon">□</span> Cube
              </div>
              <div className="add-object-item" onClick={() => handleAddPrimitive('sphere')}>
                <span className="icon">○</span> Sphere
              </div>
              <div className="add-object-item" onClick={() => handleAddPrimitive('cylinder')}>
                <span className="icon">◎</span> Cylinder
              </div>
              <div className="add-object-item" onClick={() => handleAddPrimitive('cone')}>
                <span className="icon">△</span> Cone
              </div>
              <div className="add-object-item" onClick={() => handleAddPrimitive('torus')}>
                <span className="icon">◉</span> Torus
              </div>
            </div>
          )}
        </div>
      )}

      {/* Terrain Tools */}
      {mode === 'edit' && (
        <div className="toolbar-group">
          <button
            className={`toolbar-btn ${activeTool === 'terrain-raise' ? 'active' : ''}`}
            onClick={() => setTool(activeTool === 'terrain-raise' ? 'select' : 'terrain-raise')}
            title="Terrain Sculpt"
          >
            ⛰ Terrain
          </button>
        </div>
      )}

      {/* Character */}
      {mode === 'edit' && (
        <div className="toolbar-group">
          <button
            className="toolbar-btn"
            onClick={toggleAnimationMapper}
            title="Character & Animation Setup"
          >
            🏃 Character
          </button>
        </div>
      )}

      <div className="toolbar-spacer" />

      {/* Scene Name */}
      <span className="toolbar-scene-name">{sceneName}</span>

      {/* Debug / Perf */}
      <div className="toolbar-group">
        <button
          className={`toolbar-btn ${showPhysicsDebug ? 'active' : ''}`}
          onClick={togglePhysicsDebug}
          title="Toggle Physics Debug"
        >
          ⬡
        </button>
        <button
          className={`toolbar-btn ${showPerformance ? 'active' : ''}`}
          onClick={togglePerformance}
          title="Toggle Performance Monitor"
        >
          📊
        </button>
      </div>

      {/* Save/Load */}
      {mode === 'edit' && (
        <div className="toolbar-group">
          <button className="toolbar-btn" onClick={handleSave} title="Save Scene">
            💾 Save
          </button>
          <button className="toolbar-btn" onClick={handleLoad} title="Load Scene">
            📂 Load
          </button>
        </div>
      )}
    </div>
  )
}

export default Toolbar

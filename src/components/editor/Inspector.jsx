import React, { useCallback, useState, useEffect, useRef } from 'react'
import useEditorStore from '../../store/useEditorStore'
import useSceneStore from '../../store/useSceneStore'

/**
 * Reusable input component that handles local string state to prevent
 * decimal typing blocks (e.g. typing "2." is blocked if value is immediately parsed).
 */
function InspectorInput({ value, onChange, step = 0.1, className = "inspector-input" }) {
  const [localVal, setLocalVal] = useState(String(value))
  const inputRef = useRef()

  // Update local value if external value changes (like dragging the transform gizmo)
  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setLocalVal(String(value))
    }
  }, [value])

  const handleChange = (e) => {
    const valStr = e.target.value
    setLocalVal(valStr)

    const parsed = parseFloat(valStr)
    if (!isNaN(parsed)) {
      onChange(parsed)
    }
  }

  const handleBlur = () => {
    const parsed = parseFloat(localVal)
    if (!isNaN(parsed)) {
      onChange(parsed)
      setLocalVal(String(parsed))
    } else {
      setLocalVal(String(value))
    }
  }

  return (
    <input
      ref={inputRef}
      className={className}
      type="number"
      step={step}
      value={localVal}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  )
}

function Inspector() {
  const selectedObjectId = useEditorStore((s) => s.selectedObjectId)
  const activeTool = useEditorStore((s) => s.activeTool)
  const isTerrainEditMode = useEditorStore((s) => s.isTerrainEditMode)
  const brushSize = useEditorStore((s) => s.brushSize)
  const brushStrength = useEditorStore((s) => s.brushStrength)
  const setTool = useEditorStore((s) => s.setTool)
  const setBrushSize = useEditorStore((s) => s.setBrushSize)
  const setBrushStrength = useEditorStore((s) => s.setBrushStrength)
  const selectObject = useEditorStore((s) => s.selectObject)

  const sceneObjects = useSceneStore((s) => s.sceneObjects)
  const terrain = useSceneStore((s) => s.terrain)
  const character = useSceneStore((s) => s.character)
  const updateObject = useSceneStore((s) => s.updateObject)
  const updateObjectPhysics = useSceneStore((s) => s.updateObjectPhysics)
  const updateObjectMaterial = useSceneStore((s) => s.updateObjectMaterial)
  const setTerrain = useSceneStore((s) => s.setTerrain)
  const setCharacter = useSceneStore((s) => s.setCharacter)
  const duplicateObject = useSceneStore((s) => s.duplicateObject)
  const removeObject = useSceneStore((s) => s.removeObject)

  const selectedObj = sceneObjects.find((o) => o.id === selectedObjectId)

  const handleTransformChange = useCallback(
    (field, axis, value) => {
      if (!selectedObj) return
      const numVal = parseFloat(value) || 0
      const arr = [...selectedObj[field]]
      arr[axis] = numVal
      updateObject(selectedObj.id, { [field]: arr })
    },
    [selectedObj, updateObject]
  )

  const handleSizeChange = useCallback(
    (axis, value) => {
      if (!selectedObj) return
      const numVal = parseFloat(value) || 0
      const origSize = selectedObj.originalSize || [1, 1, 1]
      const origVal = origSize[axis] || 1
      const newScale = [...selectedObj.scale]
      newScale[axis] = numVal / origVal
      updateObject(selectedObj.id, { scale: newScale })
    },
    [selectedObj, updateObject]
  )

  // Render terrain inspector
  if (selectedObjectId === '__terrain__') {
    return (
      <div className="panel panel-inspector">
        <div className="panel-header">
          <h3>Inspector</h3>
        </div>
        <div className="panel-content">
          <div className="inspector-section">
            <div className="inspector-section-header">⛰ Terrain Settings</div>

            <div className="inspector-row">
              <span className="inspector-label">Width</span>
              <div className="inspector-inputs">
                <input
                  className="inspector-input"
                  type="number"
                  value={terrain.width}
                  onChange={(e) => setTerrain({ width: parseFloat(e.target.value) || 100 })}
                />
              </div>
            </div>

            <div className="inspector-row">
              <span className="inspector-label">Depth</span>
              <div className="inspector-inputs">
                <input
                  className="inspector-input"
                  type="number"
                  value={terrain.depth}
                  onChange={(e) => setTerrain({ depth: parseFloat(e.target.value) || 100 })}
                />
              </div>
            </div>

            <div className="inspector-row">
              <span className="inspector-label">Max Height</span>
              <div className="inspector-inputs">
                <input
                  className="inspector-input"
                  type="number"
                  value={terrain.maxHeight}
                  onChange={(e) => setTerrain({ maxHeight: parseFloat(e.target.value) || 20 })}
                />
              </div>
            </div>

            <div className="inspector-row">
              <span className="inspector-label">Resolution</span>
              <div className="inspector-inputs">
                <select
                  className="inspector-select"
                  value={terrain.resolution}
                  onChange={(e) => setTerrain({ resolution: parseInt(e.target.value) })}
                >
                  <option value={64}>64×64</option>
                  <option value={128}>128×128</option>
                  <option value={256}>256×256</option>
                </select>
              </div>
            </div>

            <div className="inspector-row">
              <span className="inspector-label">Texture</span>
              <div className="inspector-inputs">
                <select
                  className="inspector-select"
                  value={terrain.textureStyle || 'seaside_rock_2k'}
                  onChange={(e) => setTerrain({ textureStyle: e.target.value })}
                >
                  <option value="seaside_rock_2k">Seaside Rock</option>
                  <option value="forrest_ground_01_2k">Forest Ground</option>
                  <option value="plain_grid">Plain White (Grid)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Terrain Brush Tools */}
          <div className="inspector-section">
            <div className="inspector-section-header">🖌 Sculpt Brush</div>
            <div className="terrain-tools">
              <div className="terrain-tools-grid">
                {[
                  { key: 'terrain-raise', icon: '▲', label: 'Raise' },
                  { key: 'terrain-lower', icon: '▼', label: 'Lower' },
                  { key: 'terrain-flatten', icon: '═', label: 'Flat' },
                  { key: 'terrain-smooth', icon: '〰', label: 'Smooth' },
                ].map((t) => (
                  <button
                    key={t.key}
                    className={`terrain-tool-btn ${activeTool === t.key ? 'active' : ''}`}
                    onClick={() => setTool(t.key)}
                  >
                    <span className="icon">{t.icon}</span>
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="terrain-slider-group">
                <div className="terrain-slider-label">
                  <span>Brush Size</span>
                  <span className="terrain-slider-value">{brushSize}</span>
                </div>
                <input
                  className="terrain-slider"
                  type="range"
                  min={1}
                  max={30}
                  step={1}
                  value={brushSize}
                  onChange={(e) => setBrushSize(parseInt(e.target.value))}
                />
              </div>

              <div className="terrain-slider-group">
                <div className="terrain-slider-label">
                  <span>Strength</span>
                  <span className="terrain-slider-value">{brushStrength.toFixed(2)}</span>
                </div>
                <input
                  className="terrain-slider"
                  type="range"
                  min={0.01}
                  max={1}
                  step={0.01}
                  value={brushStrength}
                  onChange={(e) => setBrushStrength(parseFloat(e.target.value))}
                />
              </div>
            </div>
          </div>

          {/* Texture Layers */}
          <div className="inspector-section">
            <div className="inspector-section-header">🎨 Texture Layers</div>
            {terrain.textureLayers.map((layer, i) => (
              <div key={i} className="inspector-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2, padding: '4px 12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="inspector-label" style={{ minWidth: 'auto', fontSize: 11, fontWeight: 500 }}>
                    Layer {i + 1}: {layer.name}
                  </span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    friction: {layer.friction}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Render character inspector
  if (selectedObjectId === '__character__') {
    return (
      <div className="panel panel-inspector">
        <div className="panel-header">
          <h3>Inspector</h3>
        </div>
        <div className="panel-content">
          <div className="inspector-section">
            <div className="inspector-section-header">🏃 Character Settings</div>

            <div className="inspector-row">
              <span className="inspector-label">Speed</span>
              <div className="inspector-inputs">
                <input
                  className="inspector-input"
                  type="number"
                  step={0.5}
                  value={character.moveSpeed}
                  onChange={(e) => setCharacter({ moveSpeed: parseFloat(e.target.value) || 4 })}
                />
              </div>
            </div>

            <div className="inspector-row">
              <span className="inspector-label">Run Speed</span>
              <div className="inspector-inputs">
                <input
                  className="inspector-input"
                  type="number"
                  step={0.5}
                  value={character.runSpeed}
                  onChange={(e) => setCharacter({ runSpeed: parseFloat(e.target.value) || 8 })}
                />
              </div>
            </div>

            <div className="inspector-row">
              <span className="inspector-label">Jump Force</span>
              <div className="inspector-inputs">
                <input
                  className="inspector-input"
                  type="number"
                  step={0.5}
                  value={character.jumpForce}
                  onChange={(e) => setCharacter({ jumpForce: parseFloat(e.target.value) || 5 })}
                />
              </div>
            </div>
          </div>

          <div className="inspector-section">
            <div className="inspector-section-header">📍 Spawn Position</div>
            <div className="inspector-row">
              <span className="inspector-label">Position</span>
              <div className="inspector-inputs">
                {['X', 'Y', 'Z'].map((axis, i) => (
                  <div key={axis} className="inspector-input-group">
                    <span className={`axis-label ${axis.toLowerCase()}`}>{axis}</span>
                    <input
                      className="inspector-input"
                      type="number"
                      step={0.5}
                      value={character.spawnPosition[i]}
                      onChange={(e) => {
                        const pos = [...character.spawnPosition]
                        pos[i] = parseFloat(e.target.value) || 0
                        setCharacter({ spawnPosition: pos })
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="inspector-section">
            <div className="inspector-section-header">🎬 Animations</div>
            {Object.entries(character.animations).map(([action, path]) => (
              <div key={action} className="inspector-row">
                <span className="inspector-label" style={{ textTransform: 'capitalize' }}>{action}</span>
                <span style={{ flex: 1, fontSize: 10, color: path ? 'var(--accent-success)' : 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {path ? '✓ Loaded' : 'Not set'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Render object inspector
  if (!selectedObj) {
    return (
      <div className="panel panel-inspector">
        <div className="panel-header">
          <h3>Inspector</h3>
        </div>
        <div className="panel-content">
          <div className="inspector-empty">
            <div className="inspector-empty-icon">⊙</div>
            Select an object to inspect its properties
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="panel panel-inspector">
      <div className="panel-header">
        <h3>Inspector</h3>
      </div>
      <div className="panel-content">
        {/* Name */}
        <div className="inspector-section">
          <div className="inspector-section-header">📦 {selectedObj.name}</div>
          <div className="inspector-row">
            <span className="inspector-label">Name</span>
            <div className="inspector-inputs">
              <input
                className="inspector-input"
                type="text"
                value={selectedObj.name}
                onChange={(e) => updateObject(selectedObj.id, { name: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Transform */}
        <div className="inspector-section">
          <div className="inspector-section-header">✥ Transform</div>
          {['position', 'rotation', 'scale'].map((field) => (
            <div key={field} className="inspector-row">
              <span className="inspector-label" style={{ textTransform: 'capitalize' }}>
                {field === 'position' ? 'Pos' : field === 'rotation' ? 'Rot' : 'Scale'}
              </span>
              <div className="inspector-inputs">
                {['X', 'Y', 'Z'].map((axis, i) => (
                  <div key={axis} className="inspector-input-group">
                    <span className={`axis-label ${axis.toLowerCase()}`}>{axis}</span>
                    <InspectorInput
                      step={field === 'rotation' ? 5 : 0.1}
                      value={selectedObj[field][i]}
                      onChange={(val) => handleTransformChange(field, i, val)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Size (m) / px Dimensions */}
          {selectedObj.originalSize && (
            <div className="inspector-row">
              <span className="inspector-label" style={{ textTransform: 'capitalize' }}>
                Size (m)
              </span>
              <div className="inspector-inputs">
                {['X', 'Y', 'Z'].map((axis, i) => {
                  const currentSizeVal = parseFloat((selectedObj.scale[i] * (selectedObj.originalSize[i] || 1)).toFixed(4))
                  return (
                    <div key={axis} className="inspector-input-group">
                      <span className={`axis-label ${axis.toLowerCase()}`}>{axis}</span>
                      <InspectorInput
                        step={0.1}
                        value={currentSizeVal}
                        onChange={(val) => handleSizeChange(i, val)}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Material */}
        <div className="inspector-section">
          <div className="inspector-section-header">🎨 Material</div>
          <div className="inspector-row">
            <span className="inspector-label">Color</span>
            <div className="inspector-inputs">
              <input
                className="inspector-color-input"
                type="color"
                value={selectedObj.material.color}
                onChange={(e) => updateObjectMaterial(selectedObj.id, { color: e.target.value })}
              />
              <input
                className="inspector-input"
                type="text"
                value={selectedObj.material.color}
                onChange={(e) => updateObjectMaterial(selectedObj.id, { color: e.target.value })}
              />
            </div>
          </div>
          <div className="inspector-row">
            <span className="inspector-label">Metalness</span>
            <div className="inspector-inputs">
              <input
                className="inspector-input"
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={selectedObj.material.metalness}
                onChange={(e) =>
                  updateObjectMaterial(selectedObj.id, { metalness: parseFloat(e.target.value) || 0 })
                }
              />
            </div>
          </div>
          <div className="inspector-row">
            <span className="inspector-label">Roughness</span>
            <div className="inspector-inputs">
              <input
                className="inspector-input"
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={selectedObj.material.roughness}
                onChange={(e) =>
                  updateObjectMaterial(selectedObj.id, { roughness: parseFloat(e.target.value) || 0 })
                }
              />
            </div>
          </div>
        </div>

        {/* Shadows */}
        <div className="inspector-section">
          <div className="inspector-section-header">👥 Shadows</div>
          <div className="inspector-row">
            <span className="inspector-label">Cast Shadow</span>
            <div className="inspector-inputs">
              <input
                type="checkbox"
                checked={selectedObj.castShadow ?? true}
                onChange={(e) =>
                  updateObject(selectedObj.id, { castShadow: e.target.checked })
                }
              />
            </div>
          </div>
          <div className="inspector-row">
            <span className="inspector-label">Receive Shadow</span>
            <div className="inspector-inputs">
              <input
                type="checkbox"
                checked={selectedObj.receiveShadow ?? true}
                onChange={(e) =>
                  updateObject(selectedObj.id, { receiveShadow: e.target.checked })
                }
              />
            </div>
          </div>
        </div>

        {/* Physics */}
        <div className="inspector-section">
          <div className="inspector-section-header">⬡ Physics</div>
          <div className="inspector-row">
            <span className="inspector-label">Enabled</span>
            <div className="inspector-inputs">
              <input
                className="inspector-checkbox"
                type="checkbox"
                checked={selectedObj.physics.enabled}
                onChange={(e) =>
                  updateObjectPhysics(selectedObj.id, { enabled: e.target.checked })
                }
              />
            </div>
          </div>
          {selectedObj.physics.enabled && (
            <>
              <div className="inspector-row">
                <span className="inspector-label">Body Type</span>
                <div className="inspector-inputs">
                  <select
                    className="inspector-select"
                    value={selectedObj.physics.bodyType}
                    onChange={(e) =>
                      updateObjectPhysics(selectedObj.id, { bodyType: e.target.value })
                    }
                  >
                    <option value="fixed">Fixed (Static)</option>
                    <option value="dynamic">Dynamic</option>
                    <option value="kinematic">Kinematic</option>
                  </select>
                </div>
              </div>
              <div className="inspector-row">
                <span className="inspector-label">Collider</span>
                <div className="inspector-inputs">
                  <select
                    className="inspector-select"
                    value={selectedObj.physics.colliderType}
                    onChange={(e) =>
                      updateObjectPhysics(selectedObj.id, { colliderType: e.target.value })
                    }
                  >
                    <option value="hull">Convex Hull</option>
                    <option value="trimesh">Triangle Mesh</option>
                    <option value="cuboid">Box</option>
                    <option value="ball">Sphere</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>
              <div className="inspector-row">
                <span className="inspector-label">Mass</span>
                <div className="inspector-inputs">
                  <input
                    className="inspector-input"
                    type="number"
                    min={0}
                    step={0.5}
                    value={selectedObj.physics.mass}
                    onChange={(e) =>
                      updateObjectPhysics(selectedObj.id, { mass: parseFloat(e.target.value) || 1 })
                    }
                  />
                </div>
              </div>
              <div className="inspector-row">
                <span className="inspector-label">Friction</span>
                <div className="inspector-inputs">
                  <input
                    className="inspector-input"
                    type="number"
                    min={0}
                    max={2}
                    step={0.1}
                    value={selectedObj.physics.friction}
                    onChange={(e) =>
                      updateObjectPhysics(selectedObj.id, { friction: parseFloat(e.target.value) || 0.5 })
                    }
                  />
                </div>
              </div>
              <div className="inspector-row">
                <span className="inspector-label">Bounce</span>
                <div className="inspector-inputs">
                  <input
                    className="inspector-input"
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={selectedObj.physics.restitution}
                    onChange={(e) =>
                      updateObjectPhysics(selectedObj.id, { restitution: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="inspector-section" style={{ marginTop: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="upload-btn"
              style={{ flex: 1, justifyContent: 'center', background: 'var(--accent-color)', color: 'white', fontWeight: 'bold' }}
              onClick={() => {
                const newId = duplicateObject(selectedObj.id)
                if (newId) selectObject(newId)
              }}
            >
              👯 Duplicate
            </button>
            <button
              className="upload-btn"
              style={{ flex: 1, justifyContent: 'center', background: '#ff4444', color: 'white', fontWeight: 'bold' }}
              onClick={() => removeObject(selectedObj.id)}
            >
              ✕ Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Inspector

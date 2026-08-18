import React, { useState, useCallback } from 'react'
import useEditorStore from '../../store/useEditorStore'
import useSceneStore from '../../store/useSceneStore'
import { openModelFilePicker } from '../../utils/fileLoader'

const ANIMATION_SLOTS = [
  { key: 'idle', label: 'Idle', icon: '🧍' },
  { key: 'walk', label: 'Walk', icon: '🚶' },
  { key: 'run', label: 'Run', icon: '🏃' },
  { key: 'jump', label: 'Jump', icon: '🦘' },
]

function AnimationMapper() {
  const toggleAnimationMapper = useEditorStore((s) => s.toggleAnimationMapper)
  const character = useSceneStore((s) => s.character)
  const setCharacter = useSceneStore((s) => s.setCharacter)
  const setCharacterAnimation = useSceneStore((s) => s.setCharacterAnimation)

  const [modelName, setModelName] = useState(
    character.modelPath ? 'Custom Model' : 'No model loaded'
  )
  const [animFiles, setAnimFiles] = useState({})

  const handleLoadModel = async () => {
    const results = await openModelFilePicker(false)
    if (results.length > 0) {
      const { url, name } = results[0]
      setCharacter({ modelPath: url, enabled: true })
      setModelName(name)
    }
  }

  const handleLoadAnimation = async (slot) => {
    const results = await openModelFilePicker(false)
    if (results.length > 0) {
      const { url, name } = results[0]
      setCharacterAnimation(slot, url)
      setAnimFiles((prev) => ({ ...prev, [slot]: name }))
    }
  }

  const handleClose = () => {
    toggleAnimationMapper()
  }

  const handleEnableCharacter = () => {
    setCharacter({ enabled: !character.enabled })
  }

  return (
    <div className="animation-mapper-overlay" onClick={handleClose}>
      <div className="animation-mapper-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="animation-mapper-title">
          🏃 Character & Animation Setup
        </div>

        {/* Enable/Disable */}
        <div className="animation-mapper-row" style={{ justifyContent: 'space-between' }}>
          <span className="animation-mapper-label">Enable Character</span>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="inspector-checkbox"
              checked={character.enabled}
              onChange={handleEnableCharacter}
            />
            <span style={{ fontSize: 11, color: character.enabled ? 'var(--accent-success)' : 'var(--text-muted)' }}>
              {character.enabled ? 'Active' : 'Disabled'}
            </span>
          </label>
        </div>

        {/* Character Model */}
        <div className="animation-mapper-row">
          <span className="animation-mapper-label">Model</span>
          <span className={`animation-mapper-file ${character.modelPath ? 'has-file' : ''}`}>
            {character.modelPath ? `✓ ${modelName}` : 'No model loaded'}
          </span>
          <button className="animation-mapper-browse" onClick={handleLoadModel}>
            Browse .glb
          </button>
        </div>

        {/* Animation Slots */}
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
            Animation Clips (Mixamo)
          </div>
          {ANIMATION_SLOTS.map((slot) => (
            <div key={slot.key} className="animation-mapper-row">
              <span className="animation-mapper-label">
                {slot.icon} {slot.label}
              </span>
              <span className={`animation-mapper-file ${character.animations[slot.key] ? 'has-file' : ''}`}>
                {character.animations[slot.key]
                  ? `✓ ${animFiles[slot.key] || 'Loaded'}`
                  : 'Not set'}
              </span>
              <button
                className="animation-mapper-browse"
                onClick={() => handleLoadAnimation(slot.key)}
              >
                Browse
              </button>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 12, padding: '8px 0', borderTop: '1px solid var(--border-color)' }}>
          <p style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            💡 Tip: Export animations from Mixamo as separate .glb files (Idle.glb, Walk.glb, Run.glb, Jump.glb).
            If your character model already includes embedded animations, they will be auto-detected.
          </p>
        </div>

        {/* Actions */}
        <div className="animation-mapper-actions">
          <button className="btn-secondary" onClick={handleClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

export default AnimationMapper

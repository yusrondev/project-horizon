import React from 'react'
import useEditorStore from '../../store/useEditorStore'
import useSceneStore from '../../store/useSceneStore'

function Hierarchy() {
  const selectedObjectId = useEditorStore((s) => s.selectedObjectId)
  const selectObject = useEditorStore((s) => s.selectObject)
  const sceneObjects = useSceneStore((s) => s.sceneObjects)
  const terrain = useSceneStore((s) => s.terrain)
  const character = useSceneStore((s) => s.character)
  const removeObject = useSceneStore((s) => s.removeObject)

  const getIcon = (obj) => {
    if (obj.type === 'primitive') {
      switch (obj.primitiveType) {
        case 'box': return '□'
        case 'sphere': return '○'
        case 'cylinder': return '◎'
        case 'cone': return '△'
        case 'torus': return '◉'
        default: return '◇'
      }
    }
    if (obj.type === 'mesh') return '🔷'
    if (obj.type === 'light') return '💡'
    return '◇'
  }

  const handleDelete = (e, id) => {
    e.stopPropagation()
    removeObject(id)
  }

  return (
    <div className="panel panel-hierarchy">
      <div className="panel-header">
        <h3>Hierarchy</h3>
      </div>
      <div className="panel-content">
        {/* Terrain entry */}
        {terrain.enabled && (
          <div
            className={`hierarchy-item ${selectedObjectId === '__terrain__' ? 'selected' : ''}`}
            onClick={() => selectObject('__terrain__')}
          >
            <span className="hierarchy-item-icon">⛰</span>
            <span className="hierarchy-item-name">Terrain</span>
            <span className="hierarchy-item-type">terrain</span>
          </div>
        )}

        {/* Character entry */}
        {character.enabled && (
          <div
            className={`hierarchy-item ${selectedObjectId === '__character__' ? 'selected' : ''}`}
            onClick={() => selectObject('__character__')}
          >
            <span className="hierarchy-item-icon">🏃</span>
            <span className="hierarchy-item-name">Character</span>
            <span className="hierarchy-item-type">character</span>
          </div>
        )}

        {/* Scene objects */}
        {sceneObjects.map((obj) => (
          <div
            key={obj.id}
            className={`hierarchy-item ${selectedObjectId === obj.id ? 'selected' : ''}`}
            onClick={() => selectObject(obj.id)}
          >
            <span className="hierarchy-item-icon">{getIcon(obj)}</span>
            <span className="hierarchy-item-name">{obj.name}</span>
            <span className="hierarchy-item-type">{obj.type}</span>
            <button
              className="delete-btn"
              onClick={(e) => handleDelete(e, obj.id)}
              title="Delete"
            >
              ✕
            </button>
          </div>
        ))}

        {sceneObjects.length === 0 && !terrain.enabled && (
          <div className="hierarchy-empty">
            No objects in scene.<br />
            Use + Add to create objects.
          </div>
        )}
      </div>
    </div>
  )
}

export default Hierarchy

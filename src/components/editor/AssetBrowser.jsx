import React, { useState, useCallback } from 'react'
import useSceneStore from '../../store/useSceneStore'
import { handleFileDrop, openModelFilePicker } from '../../utils/fileLoader'
import { getTerrainHeightAt } from '../../utils/terrainUtils'

const PRIMITIVE_ASSETS = [
  { name: 'Cube', type: 'primitive', primitiveType: 'box', icon: '□' },
  { name: 'Sphere', type: 'primitive', primitiveType: 'sphere', icon: '○' },
  { name: 'Cylinder', type: 'primitive', primitiveType: 'cylinder', icon: '◎' },
  { name: 'Cone', type: 'primitive', primitiveType: 'cone', icon: '△' },
  { name: 'Torus', type: 'primitive', primitiveType: 'torus', icon: '◉' },
  { name: 'Ramp', type: 'primitive', primitiveType: 'box', icon: '⟋', defaultRotation: [-0.3, 0, 0], defaultScale: [4, 0.3, 2] },
  { name: 'Wall', type: 'primitive', primitiveType: 'box', icon: '▬', defaultScale: [8, 4, 0.3] },
  { name: 'Platform', type: 'primitive', primitiveType: 'box', icon: '▭', defaultScale: [6, 0.4, 6] },
]

const ASSET_CATEGORIES = [
  { key: 'primitives', name: 'Primitives', icon: '◇' },
  { key: 'models', name: 'Models', icon: '🔷' },
  { key: 'characters', name: 'Characters', icon: '🏃' },
  { key: 'textures', name: 'Textures', icon: '🎨' },
]

function AssetBrowser() {
  const addObject = useSceneStore((s) => s.addObject)
  const [activeCategory, setActiveCategory] = useState('primitives')
  const [isDragOver, setIsDragOver] = useState(false)
  const [importedModels, setImportedModels] = useState([])

  const handleAddPrimitive = (asset) => {
    const { heightData, resolution, width, depth, maxHeight } = useSceneStore.getState().terrain
    const terrainY = getTerrainHeightAt(heightData, resolution, 0, 0, width, depth, maxHeight)
    const initialY = terrainY + (asset.defaultScale ? asset.defaultScale[1] / 2 : 0.5)

    addObject({
      name: asset.name,
      type: asset.type,
      primitiveType: asset.primitiveType,
      position: [0, initialY, 0],
      rotation: asset.defaultRotation || [0, 0, 0],
      scale: asset.defaultScale || [1, 1, 1],
      material: {
        color: '#6c7ae0',
        metalness: 0.2,
        roughness: 0.6,
      },
    })
  }

  const handleImportModel = async () => {
    const results = await openModelFilePicker(true)
    const { heightData, resolution, width, depth, maxHeight } = useSceneStore.getState().terrain
    const terrainY = getTerrainHeightAt(heightData, resolution, 0, 0, width, depth, maxHeight)

    results.forEach((r) => {
      setImportedModels((prev) => [...prev, { name: r.name, url: r.url }])
      addObject({
        name: r.name,
        type: 'mesh',
        modelPath: r.url,
        position: [0, terrainY, 0],
      })
    })
  }

  const onDragOver = useCallback((e) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const onDragLeave = useCallback(() => {
    setIsDragOver(false)
  }, [])

  const onDrop = useCallback(
    (e) => {
      setIsDragOver(false)
      const results = handleFileDrop(e)
      const { heightData, resolution, width, depth, maxHeight } = useSceneStore.getState().terrain
      const terrainY = getTerrainHeightAt(heightData, resolution, 0, 0, width, depth, maxHeight)

      results.forEach((r) => {
        if (r.type === '3d') {
          setImportedModels((prev) => [...prev, { name: r.name, url: r.url }])
          addObject({
            name: r.name,
            type: 'mesh',
            modelPath: r.url,
            position: [0, terrainY, 0],
          })
        }
      })
    },
    [addObject]
  )

  const handleAddImportedModel = (model) => {
    const { heightData, resolution, width, depth, maxHeight } = useSceneStore.getState().terrain
    const terrainY = getTerrainHeightAt(heightData, resolution, 0, 0, width, depth, maxHeight)

    addObject({
      name: model.name,
      type: 'mesh',
      modelPath: model.url,
      position: [0, terrainY, 0],
    })
  }

  return (
    <div className="panel panel-assets">
      <div className="asset-browser">
        {/* Sidebar */}
        <div className="asset-sidebar">
          <div className="panel-header">
            <h3>Assets</h3>
          </div>
          {ASSET_CATEGORIES.map((cat) => (
            <div
              key={cat.key}
              className={`asset-sidebar-item ${activeCategory === cat.key ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat.key)}
            >
              <span>{cat.icon}</span>
              {cat.name}
            </div>
          ))}
          <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border-color)', marginTop: 'auto' }}>
            <button className="upload-btn" onClick={handleImportModel} style={{ width: '100%', justifyContent: 'center' }}>
              📥 Import Model
            </button>
          </div>
        </div>

        {/* Content */}
        {activeCategory === 'primitives' && (
          <div className="asset-grid">
            {PRIMITIVE_ASSETS.map((asset) => (
              <div
                key={asset.name}
                className="asset-card"
                onClick={() => handleAddPrimitive(asset)}
                title={`Add ${asset.name}`}
              >
                <span className="asset-card-icon">{asset.icon}</span>
                <span className="asset-card-name">{asset.name}</span>
              </div>
            ))}
          </div>
        )}

        {activeCategory === 'models' && (
          <div
            style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
          >
            {importedModels.length > 0 ? (
              <div className="asset-grid">
                {importedModels.map((model, i) => (
                  <div
                    key={i}
                    className="asset-card"
                    onClick={() => handleAddImportedModel(model)}
                    title={`Add ${model.name}`}
                  >
                    <span className="asset-card-icon">🔷</span>
                    <span className="asset-card-name">{model.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`asset-drop-zone ${isDragOver ? 'drag-over' : ''}`}>
                <span className="asset-drop-zone-icon">📦</span>
                <span>Drag & Drop .glb/.gltf/.fbx files here</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  or click "Import Model" in sidebar
                </span>
              </div>
            )}
          </div>
        )}

        {activeCategory === 'characters' && (
          <div className="asset-drop-zone" style={{ margin: 8 }}>
            <span className="asset-drop-zone-icon">🏃</span>
            <span>Drop character .glb/.gltf here</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
              Use the Character button in toolbar to configure animations
            </span>
          </div>
        )}

        {activeCategory === 'textures' && (
          <div className="asset-drop-zone" style={{ margin: 8 }}>
            <span className="asset-drop-zone-icon">🎨</span>
            <span>Drop texture images here</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
              Albedo, Normal, Roughness, Heightmap
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default AssetBrowser

import React, { Suspense, useCallback, useEffect } from 'react'
import useEditorStore from './store/useEditorStore'
import useSceneStore from './store/useSceneStore'
import Toolbar from './components/editor/Toolbar'
import Hierarchy from './components/editor/Hierarchy'
import Inspector from './components/editor/Inspector'
import AssetBrowser from './components/editor/AssetBrowser'
import EditorViewport from './components/viewport/EditorViewport'
import AnimationMapper from './components/character/AnimationMapper'
import { handleFileDrop } from './utils/fileLoader'
import { getTerrainHeightAt } from './utils/terrainUtils'

function App() {
  const mode = useEditorStore((s) => s.mode)
  const showAnimationMapper = useEditorStore((s) => s.showAnimationMapper)
  const addObject = useSceneStore((s) => s.addObject)

  // Handle keyboard shortcuts in Edit mode (W/E/R/Q, Duplicate Ctrl+D, Delete)
  useEffect(() => {
    if (mode !== 'edit') return

    const handleKeyDown = (e) => {
      // Ignore if user is typing in inputs or textareas
      if (
        document.activeElement.tagName === 'INPUT' ||
        document.activeElement.tagName === 'TEXTAREA' ||
        document.activeElement.isContentEditable
      ) {
        return
      }

      const selectedId = useEditorStore.getState().selectedObjectId

      // Duplication: Ctrl+D or Cmd+D
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD') {
        if (selectedId && selectedId !== '__terrain__' && selectedId !== '__character__') {
          e.preventDefault()
          const newId = useSceneStore.getState().duplicateObject(selectedId)
          if (newId) {
            useEditorStore.getState().selectObject(newId)
          }
        }
        return
      }

      // Delete / Backspace
      if (e.code === 'Delete' || e.code === 'Backspace') {
        if (selectedId && selectedId !== '__terrain__' && selectedId !== '__character__') {
          e.preventDefault()
          useSceneStore.getState().removeObject(selectedId)
          useEditorStore.getState().clearSelection()
        }
        return
      }

      // Transform Tool shortcuts
      switch (e.code) {
        case 'KeyH':
          useEditorStore.getState().setTool('pan')
          break
        case 'KeyQ':
          useEditorStore.getState().setTool('select')
          break
        case 'KeyW':
          useEditorStore.getState().setTool('move')
          break
        case 'KeyE':
          useEditorStore.getState().setTool('rotate')
          break
        case 'KeyR':
          useEditorStore.getState().setTool('scale')
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mode])

  const onDragOver = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const onDrop = useCallback((e) => {
    const results = handleFileDrop(e)
    const { heightData, resolution, width, depth, maxHeight } = useSceneStore.getState().terrain
    const terrainY = getTerrainHeightAt(heightData, resolution, 0, 0, width, depth, maxHeight)

    results.forEach((r) => {
      if (r.type === '3d') {
        addObject({
          name: r.name,
          type: 'mesh',
          modelPath: r.url,
          position: [0, terrainY, 0],
        })
      }
    })
  }, [addObject])

  return (
    <div
      className={`editor-layout ${mode === 'play' ? 'play-mode' : ''}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <Toolbar />

      {mode === 'edit' && <Hierarchy />}

      <EditorViewport />

      {mode === 'edit' && <Inspector />}

      {mode === 'edit' && <AssetBrowser />}

      {showAnimationMapper && <AnimationMapper />}
    </div>
  )
}

export default App

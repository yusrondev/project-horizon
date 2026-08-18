import { create } from 'zustand'

const useEditorStore = create((set, get) => ({
  // Mode: 'edit' or 'play'
  mode: 'edit',

  // Selected object ID
  selectedObjectId: null,

  // Active tool
  activeTool: 'select', // 'select' | 'move' | 'rotate' | 'scale' | 'terrain-raise' | 'terrain-lower' | 'terrain-flatten' | 'terrain-smooth'

  // Terrain brush settings
  brushSize: 5,
  brushStrength: 0.3,

  // UI panels visibility
  showHierarchy: true,
  showInspector: true,
  showAssetBrowser: true,
  showPhysicsDebug: false,
  showPerformance: false,

  // Terrain editor active
  isTerrainEditMode: false,

  // Animation mapper dialog
  showAnimationMapper: false,

  // Actions
  setMode: (mode) => set({ mode }),
  toggleMode: () => set((state) => ({ mode: state.mode === 'edit' ? 'play' : 'edit' })),

  selectObject: (id) => set({ selectedObjectId: id }),
  clearSelection: () => set({ selectedObjectId: null }),

  setTool: (tool) => {
    const isTerrainTool = tool.startsWith('terrain-')
    set({ activeTool: tool, isTerrainEditMode: isTerrainTool })
  },

  setBrushSize: (size) => set({ brushSize: Math.max(1, Math.min(50, size)) }),
  setBrushStrength: (strength) => set({ brushStrength: Math.max(0.01, Math.min(1, strength)) }),

  togglePanel: (panel) => set((state) => ({ [panel]: !state[panel] })),
  togglePhysicsDebug: () => set((state) => ({ showPhysicsDebug: !state.showPhysicsDebug })),
  togglePerformance: () => set((state) => ({ showPerformance: !state.showPerformance })),
  toggleAnimationMapper: () => set((state) => ({ showAnimationMapper: !state.showAnimationMapper })),
}))

export default useEditorStore

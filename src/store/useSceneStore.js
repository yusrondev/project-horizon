import { create } from 'zustand'
import { v4 as uuidv4 } from 'uuid'

const DEFAULT_TERRAIN = {
  enabled: true,
  width: 100,
  depth: 100,
  resolution: 128, // 128x128 heightmap grid
  heightData: null, // Float32Array, initialized on first load
  maxHeight: 20,
  textureStyle: 'seaside_rock_2k', // 'seaside_rock_2k' | 'forrest_ground_01_2k'
  textureLayers: [
    { name: 'Grass', albedo: null, normal: null, roughness: null, tiling: 10, surfaceType: 'grass', friction: 0.6 },
    { name: 'Dirt', albedo: null, normal: null, roughness: null, tiling: 10, surfaceType: 'dirt', friction: 0.7 },
    { name: 'Gravel', albedo: null, normal: null, roughness: null, tiling: 15, surfaceType: 'gravel', friction: 0.9 },
    { name: 'Rock', albedo: null, normal: null, roughness: null, tiling: 8, surfaceType: 'rock', friction: 0.5 },
  ],
  splatmap: null, // Texture blending weights
}

const DEFAULT_CHARACTER = {
  enabled: false,
  modelPath: null,
  animations: {
    idle: null,
    walk: null,
    run: null,
    jump: null,
  },
  spawnPosition: [0, 2, 0],
  moveSpeed: 4,
  runSpeed: 8,
  jumpForce: 5,
}

const useSceneStore = create((set, get) => ({
  // Scene objects array
  sceneObjects: [],

  // Terrain configuration
  terrain: { ...DEFAULT_TERRAIN },

  // Character configuration
  character: { ...DEFAULT_CHARACTER },

  // Scene metadata
  sceneName: 'Untitled Scene',
  sceneVersion: '1.0',

  // ========= Scene Object Actions =========
  addObject: (objectData) => {
    const newObj = {
      id: uuidv4(),
      name: objectData.name || 'Object',
      type: objectData.type || 'mesh', // 'mesh' | 'primitive' | 'light' | 'empty'
      modelPath: objectData.modelPath || null,
      primitiveType: objectData.primitiveType || null, // 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus'
      position: objectData.position || [0, 0, 0],
      rotation: objectData.rotation || [0, 0, 0],
      scale: objectData.scale || [1, 1, 1],
      originalSize: objectData.originalSize || (objectData.type === 'primitive' ? [1, 1, 1] : null),
      material: {
        color: objectData.material?.color || '#888888',
        metalness: objectData.material?.metalness ?? 0.1,
        roughness: objectData.material?.roughness ?? 0.7,
      },
      physics: {
        enabled: objectData.physics?.enabled ?? true,
        bodyType: objectData.physics?.bodyType || 'fixed', // 'fixed' | 'dynamic' | 'kinematic'
        colliderType: objectData.physics?.colliderType || 'hull', // 'box' | 'sphere' | 'hull' | 'trimesh' | 'none'
        mass: objectData.physics?.mass ?? 1,
        friction: objectData.physics?.friction ?? 0.5,
        restitution: objectData.physics?.restitution ?? 0.2,
      },
      visible: true,
      locked: false,
      castShadow: objectData.castShadow ?? true,
      receiveShadow: objectData.receiveShadow ?? true,
    }
    set((state) => ({ sceneObjects: [...state.sceneObjects, newObj] }))
    return newObj.id
  },

  removeObject: (id) => {
    set((state) => ({
      sceneObjects: state.sceneObjects.filter((obj) => obj.id !== id),
    }))
  },

  updateObject: (id, updates) => {
    set((state) => ({
      sceneObjects: state.sceneObjects.map((obj) =>
        obj.id === id ? { ...obj, ...updates } : obj
      ),
    }))
  },

  updateObjectTransform: (id, transform) => {
    set((state) => ({
      sceneObjects: state.sceneObjects.map((obj) =>
        obj.id === id
          ? {
              ...obj,
              position: transform.position || obj.position,
              rotation: transform.rotation || obj.rotation,
              scale: transform.scale || obj.scale,
            }
          : obj
      ),
    }))
  },

  updateObjectPhysics: (id, physics) => {
    set((state) => ({
      sceneObjects: state.sceneObjects.map((obj) =>
        obj.id === id ? { ...obj, physics: { ...obj.physics, ...physics } } : obj
      ),
    }))
  },

  updateObjectMaterial: (id, material) => {
    set((state) => ({
      sceneObjects: state.sceneObjects.map((obj) =>
        obj.id === id ? { ...obj, material: { ...obj.material, ...material } } : obj
      ),
    }))
  },

  duplicateObject: (id) => {
    const state = get()
    const source = state.sceneObjects.find((obj) => obj.id === id)
    if (!source) return null
    const newObj = {
      ...JSON.parse(JSON.stringify(source)),
      id: uuidv4(),
      name: source.name + ' (Copy)',
      position: [source.position[0] + 2, source.position[1], source.position[2]],
    }
    set((state) => ({ sceneObjects: [...state.sceneObjects, newObj] }))
    return newObj.id
  },

  // ========= Terrain Actions =========
  setTerrain: (terrainData) => {
    set((state) => ({
      terrain: { ...state.terrain, ...terrainData },
    }))
  },

  updateTerrainHeightData: (heightData) => {
    set((state) => ({
      terrain: { ...state.terrain, heightData },
    }))
  },

  updateTerrainTexture: (layerIndex, textureData) => {
    set((state) => {
      const layers = [...state.terrain.textureLayers]
      layers[layerIndex] = { ...layers[layerIndex], ...textureData }
      return { terrain: { ...state.terrain, textureLayers: layers } }
    })
  },

  // ========= Character Actions =========
  setCharacter: (charData) => {
    set((state) => ({
      character: { ...state.character, ...charData },
    }))
  },

  setCharacterAnimation: (action, path) => {
    set((state) => ({
      character: {
        ...state.character,
        animations: { ...state.character.animations, [action]: path },
      },
    }))
  },

  // ========= Scene Import/Export =========
  exportScene: () => {
    const state = get()
    const sceneData = {
      version: state.sceneVersion,
      name: state.sceneName,
      terrain: {
        ...state.terrain,
        heightData: state.terrain.heightData ? Array.from(state.terrain.heightData) : null,
        splatmap: state.terrain.splatmap ? Array.from(state.terrain.splatmap) : null,
      },
      character: state.character,
      objects: state.sceneObjects,
    }
    return JSON.stringify(sceneData, null, 2)
  },

  importScene: (jsonString) => {
    try {
      const data = JSON.parse(jsonString)
      set({
        sceneName: data.name || 'Imported Scene',
        sceneVersion: data.version || '1.0',
        terrain: {
          ...DEFAULT_TERRAIN,
          ...data.terrain,
          heightData: data.terrain?.heightData
            ? new Float32Array(data.terrain.heightData)
            : null,
          splatmap: data.terrain?.splatmap
            ? new Float32Array(data.terrain.splatmap)
            : null,
        },
        character: { ...DEFAULT_CHARACTER, ...data.character },
        sceneObjects: data.objects || [],
      })
      return true
    } catch (e) {
      console.error('Failed to import scene:', e)
      return false
    }
  },

  // Reset scene
  resetScene: () => {
    set({
      sceneObjects: [],
      terrain: { ...DEFAULT_TERRAIN },
      character: { ...DEFAULT_CHARACTER },
      sceneName: 'Untitled Scene',
    })
  },

  setSceneName: (name) => set({ sceneName: name }),
}))

export default useSceneStore

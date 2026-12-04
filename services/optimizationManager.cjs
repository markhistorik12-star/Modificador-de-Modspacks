const toml = require('@iarna/toml');

const OPTIMIZATION_MODS = [
  'sodium', 'embeddium', 'rubidium', 'lithium', 'phosphor', 'ferritecore',
  'entityculling', 'modernfix', 'immediatelyfast', 'enhancedblockentities',
  'starlight', 'canary', 'radium', 'krypton', 'hydrogen', 'lazydfu',
  'smoothboot', 'fastload', 'memoryleakfix', 'betterfpsdist',
  'particleculling', 'connectivity', 'farsight', 'oculus', 'noisium', 'c2me',
];

const HEAVY_MODS = ['create', 'mekanism', 'biomesoplenty', 'ad_astra', 'adastra', 'tectonic', 'terralith', 'alexsmobs', 'alexs_mobs', 'enderio', 'ender_io', 'thermal', 'draconicevolution', 'draconic_evolution', 'arsnouveau', 'ars_nouveau', 'botania', 'thaumcraft', 'twilightforest', 'iceandfire', 'ice_and_fire', 'minecolonies', 'appliedenergistics', 'refinedstorage', 'gregtech', 'gregtechceu', 'oculus', 'iris'];

const getModNameFromJar = (zip, fileName) => {
  try {
    const fabricJson = zip.getEntry('fabric.mod.json');
    if (fabricJson) {
      const data = JSON.parse(zip.readAsText(fabricJson));
      return (data.id || data.name || fileName).toLowerCase().replace(/[\s_-]/g, '');
    }
    const forgeToml = zip.getEntry('META-INF/mods.toml') || zip.getEntry('META-INF/neoforge.mods.toml');
    if (forgeToml) {
      const data = toml.parse(zip.readAsText(forgeToml));
      if (data.mods && data.mods[0]) return (data.mods[0].modId || fileName).toLowerCase().replace(/[\s_-]/g, '');
    }
  } catch (e) {
    console.warn('[optimizationManager] Error parsing mod name:', e.message);
  }
  return fileName.toLowerCase().replace(/[\s_-]/g, '');
};

const OPTIMIZATION_CATEGORIES = {
  gpu_vram: {
    'sodium-options.json': { 'quality.graphics_quality': 'FANCY', 'quality.smooth_lighting': 'OFF', 'performance.fog': 'FAST' },
    'embeddium-options.json': { 'quality.graphics_quality': 'FANCY', 'quality.smooth_lighting': 'OFF', 'performance.fog': 'FAST' },
    'immediatelyfast.json': {
      font_atlas_resizing: true,
      map_atlas_generation: true,
      hud_batching: true,
      fast_text_lookup: true,
      experimental_screen_batching: true,
    },
    'oculus.properties': { shaderPack: '', internalShaders: false, fog: false },
    'iris.properties': { shaderPack: '', internalShaders: false, fog: false },
  },
  cpu_maps: {
    'xaerominimap.toml': { enable_update_chunks: false, update_frequency: 0, enable_entity_icons: false, max_entities: 32 },
    'xaeroworldmap.toml': { enable_cave_mapping: false, max_zoom_level: 2 },
    'journeymap.core.config': { renderDistance: 2, surfaceMapping: false },
  },
  cpu_entities: {
    'entityculling.toml': { cull_blocks: true, cull_entities: true, cull_distance: 64 },
    'entityculling.json': { tracePlayers: false, skipHiddenEntityRendering: true, tickCulling: true },
    'alexsmobs.toml': { limit_spawns: true, spawn_weight_multiplier: 0.5 },
    'iceandfire.toml': { dragon_spawn_distance: 1000, dragon_griefing: 0 },
    'iceandfire-common.toml': { GenerateDragonRoosts: true, DragonGriefing: 2 },
    'physicsmod.json': { mobPhysics: false, blockPhysics: false, vinePhysics: false, itemPhysics: false },
  },
  engine_system: {
    'betterfpsdist.toml': { reduced_view_distance: 32, fast_render: true },
    'particleculling.properties': { cull_particles: true, max_particles: 200 },
    'connectivity.properties': { timeout: 10000, retry_attempts: 1 },
    'farsight.toml': { fake_chunks: false, max_chunks: 256 },
    'forge-client.toml': { 'client.alwaysSetupTerrainOffThread': true },
    'lithium.properties': {
      'mixin.ai.poi': true,
      'mixin.chunk.palette': true,
      'mixin.entity.collisions': true,
      'mixin.world.chunk_ticking': true,
    },
    'noisium.json': { chunkPopulation: true, biomeBlending: true },
    'c2me.toml': {
      'ioSystem.async': true,
      'threadedWorldGen.enabled': true,
      'vanillaWorldGenOptimizations.enabled': true,
    },
  },
  memory: {
    'modernfix-mixins.properties': {
      'mixin.perf.dynamic_resources': true,
      'mixin.perf.deduplicate_location': true,
      'mixin.perf.faster_item_rendering': true,
      'mixin.perf.blast_search_trees': true,
      'mixin.perf.thread_priorities': true,
    },
    'ferritecore-mixin.toml': {
      replaceNeighborLookup: true,
      replacePropertyMap: true,
      cacheMultipartBakedModels: true,
      modelSides: true,
    },
    'ferritecore.toml': {
      replaceNeighborLookup: true,
      replacePropertyMap: true,
      cacheMultipartBakedModels: true,
    },
    'smoothboot.toml': {
      'threadCount.bootstrap': 2,
      'threadCount.main': 4,
    },
  },
};

const ESSENTIAL_OPTIMIZATION_MODS = [
  {
    id: 'ferritecore',
    name: 'FerriteCore',
    modrinthSlug: 'ferrite-core',
    category: 'RAM',
    impact: 'Reduce el uso de memoria RAM hasta un 45%',
    loaders: ['forge', 'neoforge', 'fabric', 'quilt'],
    matchKeys: ['ferritecore'],
    priority: 1,
  },
  {
    id: 'modernfix',
    name: 'ModernFix',
    modrinthSlug: 'modernfix',
    category: 'RAM / Carga',
    impact: 'Acelera el arranque del modpack y reduce fugas de memoria',
    loaders: ['forge', 'neoforge', 'fabric', 'quilt'],
    matchKeys: ['modernfix'],
    priority: 1,
  },
  {
    id: 'embeddium',
    name: 'Embeddium',
    modrinthSlug: 'embeddium',
    category: 'GPU / FPS',
    impact: 'Motor de renderizado tipo Sodium para Forge/NeoForge (subida masiva de FPS)',
    loaders: ['forge', 'neoforge'],
    matchKeys: ['embeddium', 'sodium', 'rubidium'],
    priority: 1,
  },
  {
    id: 'sodium',
    name: 'Sodium',
    modrinthSlug: 'sodium',
    category: 'GPU / FPS',
    impact: 'Motor de renderizado moderno para Fabric/Quilt/NeoForge',
    loaders: ['fabric', 'quilt', 'neoforge'],
    matchKeys: ['sodium', 'embeddium', 'rubidium'],
    priority: 1,
  },
  {
    id: 'entityculling',
    name: 'Entity Culling',
    modrinthSlug: 'entityculling',
    category: 'CPU / GPU',
    impact: 'Oculta entidades y bloques no visibles detras de paredes',
    loaders: ['forge', 'neoforge', 'fabric', 'quilt'],
    matchKeys: ['entityculling'],
    priority: 2,
  },
  {
    id: 'immediatelyfast',
    name: 'ImmediatelyFast',
    modrinthSlug: 'immediatelyfast',
    category: 'GPU / HUD',
    impact: 'Optimiza renderizado de entidades, HUD, cofres y carteles',
    loaders: ['forge', 'neoforge', 'fabric', 'quilt'],
    matchKeys: ['immediatelyfast'],
    priority: 2,
  },
  {
    id: 'lithium',
    name: 'Lithium',
    modrinthSlug: 'lithium',
    category: 'CPU / TPS',
    impact: 'Optimiza fisica, IA de mobs y ticks del mundo sin alterar mecanicas',
    loaders: ['fabric', 'quilt', 'neoforge'],
    matchKeys: ['lithium', 'canary', 'radium'],
    priority: 2,
  },
  {
    id: 'canary',
    name: 'Canary',
    modrinthSlug: 'canary',
    category: 'CPU / TPS',
    impact: 'Port de Lithium para Forge que acelera logica de entidades y chunks',
    loaders: ['forge'],
    matchKeys: ['canary', 'radium', 'lithium'],
    priority: 2,
  },
  {
    id: 'noisium',
    name: 'Noisium',
    modrinthSlug: 'noisium',
    category: 'Chunks / Mundo',
    impact: 'Acelera la generacion de terreno y reduce tirones al explorar',
    loaders: ['forge', 'neoforge', 'fabric', 'quilt'],
    matchKeys: ['noisium'],
    priority: 3,
  },
];

const CLIENT_OPTIONS_BY_TIER = {
  low: {
    renderDistance: 6,
    simulationDistance: 5,
    entityShadows: false,
    mipmapLevels: 0,
    maxFps: 60,
    particles: 2,
    graphicsMode: 0,
  },
  mid: {
    renderDistance: 8,
    simulationDistance: 6,
    entityShadows: false,
    mipmapLevels: 2,
    maxFps: 120,
    particles: 1,
  },
  high: {
    renderDistance: 12,
    simulationDistance: 8,
    entityShadows: true,
    mipmapLevels: 4,
    maxFps: 144,
  },
  extreme: {
    renderDistance: 16,
    simulationDistance: 12,
    entityShadows: true,
    mipmapLevels: 4,
    maxFps: 260,
  },
};

const SERVER_PROPERTIES_RULES = {
  'view-distance': 8,
  'simulation-distance': 6,
  'network-compression-threshold': 256,
  'max-tick-time': 60000,
  'entity-broadcast-range-percentage': 80,
};

const OPTIMIZATION_RULES = {};
for (const cat of Object.values(OPTIMIZATION_CATEGORIES)) {
  for (const [file, rules] of Object.entries(cat)) {
    if (!OPTIMIZATION_RULES[file]) OPTIMIZATION_RULES[file] = {};
    Object.assign(OPTIMIZATION_RULES[file], rules);
  }
}

const parseConfigValue = (raw, key) => {
  const ruleKey = Object.keys(OPTIMIZATION_RULES).find(r => key.endsWith(r)) || key;
  const rules = OPTIMIZATION_RULES[ruleKey];
  if (!rules) return null;
  const val = rules[key];
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return String(val);
  return val;
};

module.exports = {
  OPTIMIZATION_MODS,
  HEAVY_MODS,
  ESSENTIAL_OPTIMIZATION_MODS,
  CLIENT_OPTIONS_BY_TIER,
  SERVER_PROPERTIES_RULES,
  getModNameFromJar,
  OPTIMIZATION_CATEGORIES,
  OPTIMIZATION_RULES,
  parseConfigValue,
};

# Modpack Assist

> [!NOTE]
> **En desarrollo (Pre-release `v0.4.1-alpha`):** Esta aplicacion se encuentra en desarrollo activo. Algunas funciones pueden recibir ajustes y mejoras en proximas versiones.
>
> *[Read in English below](#modpack-assist-english)*

**Modpack Assist** es una aplicacion de escritorio construida con Electron, React y Vite para crear, gestionar, editar, diagnosticar y optimizar modpacks de Minecraft (**Forge, Fabric, NeoForge y Quilt**) desde una interfaz visual unificada.

---

## Caracteristicas principales

* **Ecosistema visual:** Grafo interactivo (ReactFlow) que agrupa automaticamente los mods en librerias/coremods y modulos de contenido, con busqueda focalizada, controles de zoom, minimapa, exploracion interna de archivos `.jar` sin descomprimir y acceso directo a sus configuraciones.
* **Explorador global y editor de configuraciones avanzado:**
  * Deteccion automatica de formato por extension (`.json`, `.json5`, `.toml`, `.properties`, `.cfg`, `.conf`, `.ini`).
  * Modo visual interactivo con soporte para JSON anidado, secciones `[section]` en TOML, preservacion de comentarios inline y proteccion de arreglos multilinea.
  * Buscador interno de claves, secciones y valores.
  * Validacion de sintaxis antes de guardar (`JSON.parse` y `@iarna/toml`) y pestana de **Vista RAW con Monaco Editor** sincronizada en tiempo real.
* **Tienda online integrada (Modrinth + CurseForge):** Busqueda simultanea y deduplicada en ambas plataformas con recomendaciones inteligentes segun los mods instalados, cache local, monitor de estado y latencia de APIs, filtros por categoria/loader/version, selector de archivos e instalacion recursiva de dependencias obligatorias (Modrinth).
* **Centro de Tweaks (KubeJS y Loot Tables):**
  * **Ajuste de items** (`startup_scripts/1_item_tweaks.js`): Modificacion de dano de ataque, velocidad de ataque, armadura, dureza, resistencia al empuje, durabilidad maxima, tamano de stack e inmunidad al fuego/lava.
  * **Mutador genetico de entidades** (`server_scripts/2_entity_tweaks.js`): Ajuste por valor fijo o multiplicador de vida, dano, velocidad, armadura, resistencia al empuje y rango de vision (compatible con Minecraft 1.18 a 1.21+).
  * **Control de spawns** (`server_scripts/3_spawn_tweaks.js`): Bloqueo total, limite por probabilidad (%) o reemplazo de entidades con filtros por dimension, rango de altura Y y variantes bebe.
  * **Editor de loot:** Constructor visual para entidades, cofres de estructuras y tablas personalizadas (modo aditivo sin sobrescribir el botin original o reemplazo completo en `kubejs/data/...`, compatible con 1.20 `loot_tables` y 1.21+ `loot_table`), ademas de modo JSON avanzado.
  * **Detector de Tweaks Huerfanos:** Analiza scripts de KubeJS (`.js`), tablas de loot (`.json`) y el registro interno contra los `.jar` instalados para detectar referencias a mods desinstalados, limpiar reglas huerfanas en un clic o saltar a la linea exacta en el IDE.
  * **Autocompletado y deteccion:** Catalogo combinado de IDs vanilla y extraidos de los `.jar` (items, bloques, entidades y cofres), mas verificacion automatica de KubeJS.
* **Optimizador inteligente y cuellos de botella:** Perfiles configurables (`default`, `heavy-modpack`, `server`) por categorias (GPU/VRAM, Memoria/RAM, CPU/Minimapas, CPU/Entidades, Motor/Red) con motor dedicado (`optimizationEngine.cjs`): parseo seguro de TOML por secciones, ajuste automatico de `options.txt` segun el nivel de hardware y `server.properties`, sincronizacion en `defaultconfigs/`, reglas para ModernFix, FerriteCore, ImmediatelyFast, Lithium, Noisium y C2ME, deteccion e instalacion en 1 clic de mods de optimizacion esenciales faltantes desde Modrinth, respaldo previo y restauracion (*rollback*) completa.
* **Monitor de rendimiento:** Deteccion de hardware del sistema (CPU, RAM, GPU) y calculo heuristico de impacto por mod en segundo plano mediante `worker_threads`.
* **Editor IDE:** Editor basado en Monaco Editor con arbol recursivo de archivos para KubeJS (`.js`) y CraftTweaker (`.zs`).
* **Diagnostico y exportacion:** Verificacion de compatibilidad por hash SHA1 contra Modrinth (version de Minecraft, modloader y dependencias faltantes), puntuacion heuristica de peso (1-10), asistente de creacion de proyectos nuevos y exportacion limpia a `.zip`.

## Descarga e instalacion

### Opcion 1: Ejecutable portable para Windows (Releases)
1. En la seccion [**Releases**](https://github.com/markhistorik12-star/Modificador-de-Modspacks/releases), descarga el ejecutable portable autocontenido (`Modpack-Assist-*-win-x64.exe`) para abrirlo directamente sin instalar ni descomprimir, o bien el paquete `.zip`.
2. Ejecuta el archivo `.exe` descargado (o `Modpack Assist.exe` si elegiste el `.zip`).
3. *(Opcional)* Para habilitar busquedas en CurseForge, coloca un archivo `.env` en la misma carpeta del ejecutable con `CURSEFORGE_API_KEY=tu_clave`. Modrinth funciona sin clave adicional.

### Opcion 2: Desarrollo local desde codigo fuente
Requisitos: [Node.js](https://nodejs.org/) 20+.

```bash
git clone https://github.com/markhistorik12-star/Modificador-de-Modspacks.git
cd Modificador-de-Modspacks
npm install
npm run start
```

Variables opcionales en `.env`:
```env
CURSEFORGE_API_KEY=tu_clave_de_curseforge
LOG_LEVEL=info
LOG_TO_FILE=false
```

Comandos disponibles:
* `npm run start` - Inicia Vite + Electron en modo desarrollo.
* `npm run test` - Ejecuta la suite de pruebas unitarias con Vitest (9 suites, 44 tests).
* `npm run lint` - Verifica el codigo con ESLint.
* `npm run build:exe` - Compila el frontend React y genera el paquete Windows x64 en `release/`.

## Stack tecnologico
* **Frontend:** React 19, Vite 8, ReactFlow, Monaco Editor, Lucide Icons.
* **Desktop y Backend:** Electron 41, Node.js, `adm-zip`, `@iarna/toml`, `systeminformation`, `bottleneck`, `winston`.
* **Calidad y Seguridad:** ESLint, Vitest, sanitizacion contra *path traversal*, autorizacion por sesion de carpetas de modpack, `contextIsolation: true`, `sandbox: true` y validacion estricta de dominios HTTPS en descargas.

---

# Modpack Assist (English)

> [!NOTE]
> **Work in Progress (Pre-release `v0.4.1-alpha`):** This application is currently under active development. Features and behavior may receive updates in upcoming releases.

**Modpack Assist** is a desktop application built with Electron, React, and Vite designed to create, manage, edit, diagnose, and optimize Minecraft modpacks (**Forge, Fabric, NeoForge, and Quilt**) from a unified visual interface.

## Key Features

* **Visual Ecosystem:** Interactive node graph (ReactFlow) that automatically groups mods into libraries/coremods and content modules, featuring focused search, zoom controls, minimap, internal `.jar` file browsing without extraction, and direct access to mod configs.
* **Global File Explorer & Advanced Config Editor:**
  * Format auto-detection by extension (`.json`, `.json5`, `.toml`, `.properties`, `.cfg`, `.conf`, `.ini`).
  * Interactive visual mode supporting nested JSON objects, TOML `[section]` headers, inline comment preservation, and multiline array protection.
  * Built-in key/section/value search bar, pre-save syntax validation (`JSON.parse` and `@iarna/toml`), and a synchronized **Monaco Editor RAW View** tab.
* **Integrated Online Store (Modrinth + CurseForge):** Simultaneous dual-platform search with deduplicated results, smart mod recommendations tailored to your installed pack, local caching, API status and latency indicators, category/loader/version filters, file version selector, and recursive required dependency installation (Modrinth).
* **Tweaks Center (KubeJS & Loot Tables):**
  * **Item Tweaks** (`startup_scripts/1_item_tweaks.js`): Modify attack damage, attack speed, armor, toughness, knockback resistance, max durability, stack size, and fire/lava resistance.
  * **Entity Mutator** (`server_scripts/2_entity_tweaks.js`): Set fixed values or multipliers for health, damage, speed, armor, knockback resistance, and follow range (compatible with Minecraft 1.18 through 1.21+).
  * **Spawn Control** (`server_scripts/3_spawn_tweaks.js`): Block spawns, limit spawn probability (%), or replace entities with dimension, Y-level range, and baby-only filters.
  * **Loot Editor:** Visual builder for entities, structure chests, and custom tables (additive mode preserving original drops or full table replacement in `kubejs/data/...`, supporting 1.20 `loot_tables` and 1.21+ `loot_table`), plus an advanced raw JSON patch mode.
  * **Orphan Tweaks Detector:** Cross-checks KubeJS `.js` scripts, `.json` loot tables, and managed tweaks against installed `.jar` mods to spot references to uninstalled mods, clean up orphaned rules in one click, or jump directly to the exact line in the Script IDE.
  * **Auto-completion & Detection:** Combines vanilla IDs with IDs scanned from installed `.jar` files (items, blocks, entities, chests) and detects KubeJS installation status.
* **Smart Optimizer & Bottleneck Analysis:** Configurable profiles (`default`, `heavy-modpack`, `server`) across selectable categories (GPU/VRAM, Memory/RAM, CPU/Maps, CPU/Entities, Engine/Network) powered by `optimizationEngine.cjs`: safe section-aware TOML patching, hardware-tiered `options.txt` and `server.properties` tuning, `defaultconfigs/` synchronization, rules for ModernFix, FerriteCore, ImmediatelyFast, Lithium, Noisium, and C2ME, missing essential optimization mod detection with one-click Modrinth installation, automatic backups, and full rollback.
* **Performance Monitor:** System hardware detection (CPU, RAM, GPU) and heuristic per-mod impact scoring running off the main thread via `worker_threads`.
* **Script IDE:** Monaco-based code editor with a recursive file tree for KubeJS (`.js`) and CraftTweaker (`.zs`) scripts.
* **Diagnostics & Export:** SHA1 hash verification against Modrinth (Minecraft version, modloader, and missing required dependencies), heuristic pack weight score (1-10), new project wizard, and clean `.zip` export.

## Download & Local Setup

### Windows Portable Release
Download the self-contained portable `.exe` (`Modpack-Assist-*-win-x64.exe`) from [**Releases**](https://github.com/markhistorik12-star/Modificador-de-Modspacks/releases) and run it directly with zero installation or extraction (a `.zip` archive is also provided). Optionally place a `.env` file next to the executable with `CURSEFORGE_API_KEY=your_key` to enable CurseForge queries (Modrinth works out of the box).

### Run from Source
```bash
git clone https://github.com/markhistorik12-star/Modificador-de-Modspacks.git
cd Modificador-de-Modspacks
npm install
npm run start
```

## Tech Stack
* **Frontend:** React 19, Vite 8, ReactFlow, Monaco Editor, Lucide Icons.
* **Desktop & Backend:** Electron 41, Node.js, `adm-zip`, `@iarna/toml`, `systeminformation`, `bottleneck`, `winston`.
* **Quality & Security:** ESLint, Vitest (9 test suites, 44 unit tests), path traversal sanitization, session-scoped modpack path authorization, Electron `contextIsolation` + `sandbox`, and strict HTTPS download domain validation.

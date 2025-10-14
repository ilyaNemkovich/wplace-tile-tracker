// ==UserScript==
// @name         WPlace Tile Tracker
// @namespace    https://github.com/ilyaNemkovich/wplace-tile-tracker
// @version      1.0.1
// @description  Advanced tile monitoring and difference detection for WPlace.live with Blue Marble-style overlay rendering, multi-area selection, and zoom editing capabilities
// @author       ilyaNemkovich
// @match        https://wplace.live/*
// @match        https://*.wplace.live/*
// @grant        none
// @run-at       document-start
// @license      MIT
// @homepageURL  https://github.com/ilyaNemkovich/wplace-tile-tracker
// @supportURL   https://github.com/ilyaNemkovich/wplace-tile-tracker/issues
// @downloadURL  https://github.com/ilyaNemkovich/wplace-tile-tracker/raw/main/WPlace%20tile%20tracker-1.0-fixed.user.js
// @updateURL    https://github.com/ilyaNemkovich/wplace-tile-tracker/raw/main/WPlace%20tile%20tracker-1.0-fixed.user.js
// @icon         data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAB3RJTUUH5woDDC0fJ2nB6AAAAkpJREFUWIXt1k9IU2EYBvDnzm7mP7IkLcFoEBFBJBAURRBBEERQBBFEEERQBBFEEERQBBFEEERQBBFEEERQBBFEEERQBBFEEERQBBFEEERQBBFEEERQBBFEEERQBBFEEERQBH
// ==/UserScript==

/*
 * WPlace Tile Tracker v1.0.1
 * 
 * FEATURES:
 * ✅ Blue Marble-style tile interception and overlay rendering
 * ✅ Real-time difference detection with visual indicators
 * ✅ Multiple area selection per tile with precision zoom editing
 * ✅ Persistent storage across browser sessions
 * ✅ Interactive tile editor with pan and zoom controls
 * ✅ Color-coded area management and individual deletion
 * 
 * USAGE:
 * 1. Click "Start Detect" to discover tiles while browsing
 * 2. Save interesting tiles as references by clicking the save button
 * 3. Use the ✏️ edit button to select specific areas of interest
 * 4. Zoom and pan in the editor for pixel-perfect area selection
 * 5. The script automatically highlights differences in your selected areas
 * 
 * CONTROLS:
 * - Detect Mode: Browse map to find tiles → Save as references
 * - Edit Mode: Select multiple rectangular areas per tile
 * - Pan Mode: Move around zoomed images (toggle with Pan button)  
 * - Zoom: Mouse wheel or +/- buttons for precision editing
 * 
 * VISUAL INDICATORS:
 * - Red circles: Pixels that should be removed
 * - Colored pixels: Missing pixels or color changes that need fixing
 * - Multiple colored rectangles: Different areas within same tile
 * 
 * Created by: ilyaNemkovich
 * Repository: https://github.com/ilyaNemkovich/wplace-tile-tracker
 */

(function(){
  'use strict';

  // Blue Marble style constants
  const TILE_SIZE = 1000; // WPlace tile size
  const SCALE_FACTOR = 3; // Blue Marble uses 3x scaling

  // Tile tracking storage
  let detectedTiles = new Map(); // tileKey -> {x, y, imageBlob, lastSeen} - Latest tiles from WPlace
  let savedTiles = new Map(); // tileKey -> {x, y, savedImageBlob, enabled, savedAt} - Saved reference tiles
  let isDetectMode = false; // Detect mode for tile detection

  // Helper function to convert array buffer to base64 (avoids stack overflow)
  const arrayBufferToBase64 = (buffer) => {
    const bytes = new Uint8Array(buffer);
    const len = bytes.length;
    let binary = '';
    
    // Process in chunks to avoid stack overflow
    const chunkSize = 8192;
    for (let i = 0; i < len; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
      binary += String.fromCharCode.apply(null, chunk);
    }
    
    return btoa(binary);
  };

  // Persistence functions
  const saveTilesToStorage = async () => {
    try {
      const tilesToSave = {};
      
      for (const [tileKey, tileData] of savedTiles.entries()) {
        // Convert blob to base64 for storage
        let imageData = null;
        if (tileData.savedImageBlob) {
          const arrayBuffer = await tileData.savedImageBlob.arrayBuffer();
          imageData = arrayBufferToBase64(arrayBuffer);
        }
        
        tilesToSave[tileKey] = {
          x: tileData.x,
          y: tileData.y,
          enabled: tileData.enabled,
          savedAt: tileData.savedAt,
          imageData: imageData,
          selectedAreas: tileData.selectedAreas || []
        };
      }
      
      const dataToSave = JSON.stringify(tilesToSave);
      localStorage.setItem('wplace-saved-tiles', dataToSave);
      console.log(`💾 Saved ${savedTiles.size} reference tiles to storage (${Math.round(dataToSave.length / 1024)}KB)`);
      
      // Verify save was successful by reading it back
      const verification = localStorage.getItem('wplace-saved-tiles');
      if (!verification) {
        console.error('❌ CRITICAL: Save verification failed - data not in localStorage!');
        alert('Failed to save tiles! Check browser console for details.');
      } else {
        console.log('✅ Save verification successful');
      }
    } catch (error) {
      console.error('❌ Failed to save tiles to storage:', error);
      if (error.name === 'QuotaExceededError') {
        alert('Storage quota exceeded! Try saving fewer tiles or clear browser data.');
      } else {
        alert('Failed to save tiles: ' + error.message);
      }
      throw error; // Re-throw to let caller know save failed
    }
  };

  const loadTilesFromStorage = async (panelRef) => {
    try {
      const saved = localStorage.getItem('wplace-saved-tiles');
      if (!saved) return;

      const savedTileData = JSON.parse(saved);
      let loadedCount = 0;

      for (const [tileKey, tileData] of Object.entries(savedTileData)) {
        try {
          let imageBlob = null;
          
          if (tileData.imageData) {
            // Load from stored base64 data
            const binaryString = atob(tileData.imageData);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            imageBlob = new Blob([bytes], { type: 'image/png' });
          } else {
            // Fallback: re-fetch from server (for old saved tiles)
            const tileUrl = `https://backend.wplace.live/s0/tiles/${tileData.x}/${tileData.y}.png`;
            const response = await fetch(tileUrl);
            if (response.ok) {
              imageBlob = await response.blob();
            }
          }
          
          if (imageBlob) {
            // Handle migration from old selectedArea to new selectedAreas
            let selectedAreas = tileData.selectedAreas || [];
            if (tileData.selectedArea && selectedAreas.length === 0) {
              selectedAreas = [tileData.selectedArea]; // Migrate old single area
            }
            
            savedTiles.set(tileKey, {
              x: tileData.x,
              y: tileData.y,
              savedImageBlob: imageBlob,
              enabled: tileData.enabled,
              savedAt: tileData.savedAt || Date.now(),
              selectedAreas: selectedAreas
            });
            loadedCount++;
          }
        } catch (error) {
          console.warn(`Failed to reload saved tile ${tileKey}:`, error);
        }
      }

      if (loadedCount > 0 && panelRef) {
        panelRef.updateDetectedList();
        panelRef.updateTileList();
        panelRef.updateTileCounter(detectedTiles.size, savedTiles.size);
        panelRef.updateStatus(`Loaded ${loadedCount} saved reference tiles`, '#4CAF50');
        console.log(`📂 Loaded ${loadedCount} saved reference tiles from storage`);
      }
    } catch (error) {
      console.error('Failed to load tiles from storage:', error);
    }
  };

  // UI Panel
  const panel = (() => {
    const p = document.createElement('div');
    p.id = 'tile-tracker-panel';
    p.style.position = 'fixed';
    p.style.left = '10px';
    p.style.top = '10px';
    p.style.zIndex = 999999;
    p.style.width = '280px';
    p.style.background = 'rgba(0,0,0,0.85)';
    p.style.color = '#fff';
    p.style.fontSize = '12px';
    p.style.padding = '10px';
    p.style.borderRadius = '6px';
    p.style.fontFamily = 'monospace';
    p.style.border = '1px solid rgba(255,255,255,0.2)';

    // Header
    const header = document.createElement('div');
    header.style.marginBottom = '10px';
    header.style.textAlign = 'center';
    header.style.fontWeight = 'bold';
    header.style.fontSize = '14px';
    header.style.color = '#4CAF50';
    header.textContent = '🎯 WPlace Tile Tracker';
    p.appendChild(header);

    // Status indicator
    const status = document.createElement('div');
    status.id = 'tracker-status';
    status.style.marginBottom = '8px';
    status.style.padding = '4px';
    status.style.background = 'rgba(255,255,255,0.1)';
    status.style.borderRadius = '4px';
    status.style.textAlign = 'center';
    status.textContent = 'Ready. Use "Start Detect" to find tiles for saving.';
    p.appendChild(status);

    // Tile counter
    const tileCounter = document.createElement('div');
    tileCounter.style.marginBottom = '8px';
    tileCounter.style.textAlign = 'center';
    tileCounter.style.fontSize = '11px';
    tileCounter.style.color = '#aaf';
    tileCounter.textContent = 'Detected: 0 | Saved: 0';
    p.appendChild(tileCounter);

    // Detected tiles section
    const detectedSection = document.createElement('div');
    detectedSection.style.marginBottom = '10px';
    detectedSection.style.border = '1px solid rgba(255,255,255,0.2)';
    detectedSection.style.borderRadius = '4px';
    detectedSection.style.padding = '5px';
    
    const detectedHeader = document.createElement('div');
    detectedHeader.style.fontWeight = 'bold';
    detectedHeader.style.marginBottom = '5px';
    detectedHeader.style.color = '#FFD700';
    detectedHeader.textContent = '🔍 Detected Tiles (Click to Save):';
    detectedSection.appendChild(detectedHeader);

    const detectedList = document.createElement('div');
    detectedList.id = 'detected-list';
    detectedList.style.maxHeight = '150px';
    detectedList.style.overflow = 'auto';
    detectedSection.appendChild(detectedList);
    
    p.appendChild(detectedSection);

    // Controls
    const controls = document.createElement('div');
    controls.style.marginBottom = '10px';
    controls.style.display = 'flex';
    controls.style.gap = '5px';
    controls.style.flexWrap = 'wrap';

    const detectBtn = document.createElement('button');
    detectBtn.id = 'detect-btn';
    detectBtn.textContent = 'Start Detect';
    detectBtn.style.padding = '6px 8px';
    detectBtn.style.fontSize = '11px';
    detectBtn.style.background = '#4CAF50';
    detectBtn.style.color = 'white';
    detectBtn.style.border = 'none';
    detectBtn.style.borderRadius = '4px';
    detectBtn.style.cursor = 'pointer';
    detectBtn.style.width = '100%';

    controls.appendChild(detectBtn);
    p.appendChild(controls);

    // Tile list
    const tileListContainer = document.createElement('div');
    tileListContainer.style.maxHeight = '300px';
    tileListContainer.style.overflow = 'auto';
    tileListContainer.style.border = '1px solid rgba(255,255,255,0.2)';
    tileListContainer.style.borderRadius = '4px';
    tileListContainer.style.padding = '5px';

    const tileListHeader = document.createElement('div');
    tileListHeader.style.fontWeight = 'bold';
    tileListHeader.style.marginBottom = '5px';
    tileListHeader.style.color = '#4CAF50';
    tileListHeader.textContent = '💾 Saved Reference Tiles:';
    tileListContainer.appendChild(tileListHeader);

    const tileList = document.createElement('div');
    tileList.id = 'tile-list';
    tileListContainer.appendChild(tileList);

    p.appendChild(tileListContainer);

    return {
      element: p,
      status: status,
      detectBtn: detectBtn,
      tileList: tileList,
      detectedList: detectedList,
      tileCounter: tileCounter,
      updateStatus: (text, color = '#fff') => {
        status.textContent = text;
        status.style.color = color;
      },
      updateTileCounter: (detectedCount, savedCount) => {
        tileCounter.textContent = `Detected: ${detectedCount} | Saved: ${savedCount}`;
      },
      updateDetectedList: () => {
        detectedList.innerHTML = '';
        
        // Only show detected tiles when detect mode is enabled
        if (!isDetectMode) {
          const offMsg = document.createElement('div');
          offMsg.style.color = '#999';
          offMsg.style.fontStyle = 'italic';
          offMsg.style.fontSize = '10px';
          offMsg.textContent = 'Enable "Start Detect" to find tiles for saving...';
          detectedList.appendChild(offMsg);
          return;
        }
        
        if (detectedTiles.size === 0) {
          const emptyMsg = document.createElement('div');
          emptyMsg.style.color = '#999';
          emptyMsg.style.fontStyle = 'italic';
          emptyMsg.style.fontSize = '10px';
          emptyMsg.textContent = 'Browse map to detect tiles...';
          detectedList.appendChild(emptyMsg);
          return;
        }

        detectedTiles.forEach((tileData, tileKey) => {
          // Skip if already saved
          if (savedTiles.has(tileKey)) return;
          
          const tileItem = document.createElement('div');
          tileItem.style.marginBottom = '2px';
          tileItem.style.display = 'flex';
          tileItem.style.alignItems = 'center';
          tileItem.style.gap = '5px';
          tileItem.style.padding = '2px';
          tileItem.style.background = 'rgba(255,215,0,0.2)';
          tileItem.style.borderRadius = '2px';
          tileItem.style.cursor = 'pointer';

          const tileInfo = document.createElement('span');
          tileInfo.style.flex = '1';
          tileInfo.style.fontSize = '9px';
          tileInfo.textContent = `Tile (${tileData.x}, ${tileData.y})`;

          const saveBtn = document.createElement('button');
          saveBtn.textContent = '💾';
          saveBtn.style.background = '#4CAF50';
          saveBtn.style.color = 'white';
          saveBtn.style.border = 'none';
          saveBtn.style.borderRadius = '2px';
          saveBtn.style.width = '16px';
          saveBtn.style.height = '16px';
          saveBtn.style.fontSize = '8px';
          saveBtn.style.cursor = 'pointer';
          saveBtn.title = 'Save as reference tile';
          
          const saveThisTile = async () => {
            // Save this tile as a reference
            savedTiles.set(tileKey, {
              x: tileData.x,
              y: tileData.y,
              savedImageBlob: tileData.imageBlob, // Save current state as reference
              enabled: true,
              savedAt: Date.now(),
              selectedAreas: [] // Initialize empty selectedAreas array for persistence
            });
            
            panel.updateDetectedList();
            panel.updateTileList();
            panel.updateTileCounter(detectedTiles.size, savedTiles.size);
            
            // Wait for save to complete
            try {
              await saveTilesToStorage();
              panel.updateStatus(`✅ Saved tile (${tileData.x}, ${tileData.y}) as reference`, '#4CAF50');
              console.log(`💾 Saved tile ${tileKey} as reference`);
            } catch (error) {
              panel.updateStatus(`❌ Failed to save tile (${tileData.x}, ${tileData.y})`, '#f44336');
              console.error(`Failed to save tile ${tileKey}:`, error);
            }
          };

          saveBtn.addEventListener('click', saveThisTile);
          tileItem.addEventListener('click', saveThisTile);

          tileItem.appendChild(tileInfo);
          tileItem.appendChild(saveBtn);
          detectedList.appendChild(tileItem);
        });
      },
      updateTileList: () => {
        tileList.innerHTML = '';
        
        if (savedTiles.size === 0) {
          const emptyMsg = document.createElement('div');
          emptyMsg.style.color = '#999';
          emptyMsg.style.fontStyle = 'italic';
          emptyMsg.textContent = 'No reference tiles saved yet';
          tileList.appendChild(emptyMsg);
          return;
        }

        savedTiles.forEach((tileData, tileKey) => {
          const tileItem = document.createElement('div');
          tileItem.style.marginBottom = '3px';
          tileItem.style.display = 'flex';
          tileItem.style.alignItems = 'center';
          tileItem.style.gap = '5px';
          tileItem.style.padding = '2px';
          tileItem.style.background = tileData.enabled ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.1)';
          tileItem.style.borderRadius = '3px';

          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.checked = tileData.enabled;
          checkbox.style.cursor = 'pointer';
          checkbox.addEventListener('change', async () => {
            tileData.enabled = checkbox.checked;
            panel.updateTileList();
            await saveTilesToStorage();
            console.log(`Saved tile ${tileKey} ${checkbox.checked ? 'enabled' : 'disabled'}`);
          });

          const tileInfo = document.createElement('span');
          tileInfo.style.flex = '1';
          tileInfo.style.fontSize = '10px';
          const savedDate = new Date(tileData.savedAt).toLocaleString();
          const areasCount = (tileData.selectedAreas || []).length;
          const hasAreas = areasCount > 0 ? ` 📐×${areasCount}` : '';
          tileInfo.textContent = `Tile (${tileData.x}, ${tileData.y})${hasAreas}`;
          
          let tooltip = `Reference saved: ${savedDate}`;
          if (areasCount > 0) {
            tooltip += `\n${areasCount} selected area(s)`;
            tileData.selectedAreas.forEach((area, i) => {
              tooltip += `\nArea ${i + 1}: (${area.x1},${area.y1}) to (${area.x2},${area.y2})`;
            });
          }
          tileInfo.title = tooltip;

          const editBtn = document.createElement('button');
          editBtn.textContent = '✏️';
          editBtn.style.background = '#2196F3';
          editBtn.style.color = 'white';
          editBtn.style.border = 'none';
          editBtn.style.borderRadius = '2px';
          editBtn.style.width = '18px';
          editBtn.style.height = '18px';
          editBtn.style.fontSize = '10px';
          editBtn.style.cursor = 'pointer';
          editBtn.title = 'Edit area selection';
          editBtn.addEventListener('click', () => {
            openTileEditor(tileKey, tileData);
          });

          const removeBtn = document.createElement('button');
          removeBtn.textContent = '✕';
          removeBtn.style.background = '#f44336';
          removeBtn.style.color = 'white';
          removeBtn.style.border = 'none';
          removeBtn.style.borderRadius = '2px';
          removeBtn.style.width = '18px';
          removeBtn.style.height = '18px';
          removeBtn.style.fontSize = '10px';
          removeBtn.style.cursor = 'pointer';
          removeBtn.addEventListener('click', async () => {
            savedTiles.delete(tileKey);
            panel.updateTileList();
            panel.updateDetectedList();
            panel.updateTileCounter(detectedTiles.size, savedTiles.size);
            await saveTilesToStorage();
            console.log(`Saved tile ${tileKey} removed`);
          });

          tileItem.appendChild(checkbox);
          tileItem.appendChild(tileInfo);
          tileItem.appendChild(editBtn);
          tileItem.appendChild(removeBtn);
          tileList.appendChild(tileItem);
        });
      }
    };
  })();

  // Helper to load image from blob
  const loadImage = (blob) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  };

  // Tile editor modal for selecting rectangle areas
  const openTileEditor = async (tileKey, tileData) => {
    console.log(`📝 Opening tile editor for ${tileKey}`);
    
    // Initialize selectedAreas if not exists
    if (!tileData.selectedAreas) {
      tileData.selectedAreas = [];
    }
    
    // Create modal overlay
    const modal = document.createElement('div');
    modal.id = 'tile-editor-modal';
    modal.style.position = 'fixed';
    modal.style.top = '0';
    modal.style.left = '0';
    modal.style.width = '100%';
    modal.style.height = '100%';
    modal.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
    modal.style.zIndex = '1000000';
    modal.style.display = 'flex';
    modal.style.alignItems = 'center';
    modal.style.justifyContent = 'center';
    modal.style.cursor = 'pointer';
    
    // Create modal content container
    const container = document.createElement('div');
    container.style.position = 'relative';
    container.style.backgroundColor = '#fff';
    container.style.borderRadius = '8px';
    container.style.padding = '20px';
    container.style.maxWidth = '95%';
    container.style.maxHeight = '95%';
    container.style.cursor = 'default';
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.addEventListener('click', e => e.stopPropagation());
    
    // Header
    const header = document.createElement('div');
    header.style.marginBottom = '15px';
    header.style.textAlign = 'center';
    header.style.fontFamily = 'monospace';
    header.style.fontSize = '16px';
    header.style.fontWeight = 'bold';
    header.style.color = '#333';
    header.textContent = `Edit Areas - Tile (${tileData.x}, ${tileData.y})`;
    container.appendChild(header);
    
    // Main content area
    const mainContent = document.createElement('div');
    mainContent.style.display = 'flex';
    mainContent.style.gap = '20px';
    mainContent.style.flex = '1';
    mainContent.style.minHeight = '0';
    
    // Left side - Canvas area
    const canvasSection = document.createElement('div');
    canvasSection.style.display = 'flex';
    canvasSection.style.flexDirection = 'column';
    canvasSection.style.alignItems = 'center';
    
    // Instructions
    const instructions = document.createElement('div');
    instructions.style.marginBottom = '10px';
    instructions.style.textAlign = 'center';
    instructions.style.fontFamily = 'monospace';
    instructions.style.fontSize = '12px';
    instructions.style.color = '#666';
    instructions.textContent = 'Drag to select areas | Pan mode to move image | Scroll/buttons to zoom';
    canvasSection.appendChild(instructions);
    
    // Zoom controls
    const zoomControls = document.createElement('div');
    zoomControls.style.marginBottom = '10px';
    zoomControls.style.display = 'flex';
    zoomControls.style.gap = '10px';
    zoomControls.style.alignItems = 'center';
    zoomControls.style.flexWrap = 'wrap';
    
    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.textContent = '🔍−';
    zoomOutBtn.style.padding = '5px 10px';
    zoomOutBtn.style.border = 'none';
    zoomOutBtn.style.borderRadius = '4px';
    zoomOutBtn.style.cursor = 'pointer';
    zoomOutBtn.style.fontFamily = 'monospace';
    
    const zoomLevel = document.createElement('span');
    zoomLevel.style.fontFamily = 'monospace';
    zoomLevel.style.fontSize = '12px';
    zoomLevel.style.minWidth = '60px';
    zoomLevel.style.textAlign = 'center';
    
    const zoomInBtn = document.createElement('button');
    zoomInBtn.textContent = '🔍+';
    zoomInBtn.style.padding = '5px 10px';
    zoomInBtn.style.border = 'none';
    zoomInBtn.style.borderRadius = '4px';
    zoomInBtn.style.cursor = 'pointer';
    zoomInBtn.style.fontFamily = 'monospace';
    
    const resetZoomBtn = document.createElement('button');
    resetZoomBtn.textContent = '1:1';
    resetZoomBtn.style.padding = '5px 10px';
    resetZoomBtn.style.border = 'none';
    resetZoomBtn.style.borderRadius = '4px';
    resetZoomBtn.style.cursor = 'pointer';
    resetZoomBtn.style.fontFamily = 'monospace';
    
    const panModeBtn = document.createElement('button');
    panModeBtn.textContent = '✋ Pan';
    panModeBtn.style.padding = '5px 10px';
    panModeBtn.style.border = 'none';
    panModeBtn.style.borderRadius = '4px';
    panModeBtn.style.cursor = 'pointer';
    panModeBtn.style.fontFamily = 'monospace';
    panModeBtn.style.backgroundColor = '#ddd';
    panModeBtn.title = 'Toggle between Pan mode (move image) and Select mode (draw rectangles)';
    
    zoomControls.appendChild(zoomOutBtn);
    zoomControls.appendChild(zoomLevel);
    zoomControls.appendChild(zoomInBtn);
    zoomControls.appendChild(resetZoomBtn);
    zoomControls.appendChild(panModeBtn);
    canvasSection.appendChild(zoomControls);
    
    // Canvas container with fixed scrollable area
    const canvasContainer = document.createElement('div');
    canvasContainer.style.position = 'relative';
    canvasContainer.style.border = '2px solid #333';
    canvasContainer.style.overflow = 'auto';
    canvasContainer.style.width = '600px';
    canvasContainer.style.height = '600px';
    canvasContainer.style.cursor = 'crosshair';
    canvasContainer.style.backgroundColor = '#f5f5f5';
    
    // Canvas for tile display
    const canvas = document.createElement('canvas');
    canvas.width = TILE_SIZE;
    canvas.height = TILE_SIZE;
    
    const ctx = canvas.getContext('2d');
    
    // Zoom and pan state
    let zoom = 1;
    const MIN_ZOOM = 0.25;
    const MAX_ZOOM = 4;
    const BASE_SIZE = 600;
    let isPanMode = false;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let scrollStartX = 0;
    let scrollStartY = 0;
    
    const updateCanvasDisplay = () => {
      const displaySize = Math.floor(BASE_SIZE * zoom);
      canvas.style.width = `${displaySize}px`;
      canvas.style.height = `${displaySize}px`;
      canvas.style.imageRendering = zoom > 1 ? 'pixelated' : 'auto';
      zoomLevel.textContent = `${Math.round(zoom * 100)}%`;
    };
    
    const updatePanMode = () => {
      if (isPanMode) {
        canvasContainer.style.cursor = 'grab';
        panModeBtn.style.backgroundColor = '#4CAF50';
        panModeBtn.style.color = 'white';
        panModeBtn.textContent = '✋ Pan ON';
      } else {
        canvasContainer.style.cursor = 'crosshair';
        panModeBtn.style.backgroundColor = '#ddd';
        panModeBtn.style.color = 'black';
        panModeBtn.textContent = '✋ Pan OFF';
      }
    };
    
    // Load and draw tile image
    let tileImage;
    try {
      tileImage = await loadImage(tileData.savedImageBlob);
      updateCanvasDisplay();
      
    } catch (error) {
      console.error('Failed to load tile image:', error);
      modal.remove();
      return;
    }
    
    canvasContainer.appendChild(canvas);
    canvasSection.appendChild(canvasContainer);
    
    // Right side - Areas list
    const areasSection = document.createElement('div');
    areasSection.style.width = '250px';
    areasSection.style.display = 'flex';
    areasSection.style.flexDirection = 'column';
    
    const areasHeader = document.createElement('div');
    areasHeader.style.fontFamily = 'monospace';
    areasHeader.style.fontWeight = 'bold';
    areasHeader.style.marginBottom = '10px';
    areasHeader.style.color = '#333';
    areasHeader.textContent = '📐 Selected Areas:';
    areasSection.appendChild(areasHeader);
    
    const areasList = document.createElement('div');
    areasList.style.flex = '1';
    areasList.style.overflow = 'auto';
    areasList.style.border = '1px solid #ddd';
    areasList.style.borderRadius = '4px';
    areasList.style.padding = '10px';
    areasList.style.maxHeight = '300px';
    areasSection.appendChild(areasList);
    
    mainContent.appendChild(canvasSection);
    mainContent.appendChild(areasSection);
    container.appendChild(mainContent);
    
    // Rectangle selection state
    let isSelecting = false;
    let startX = 0;
    let startY = 0;
    let currentRect = null;
    
    // Mouse event handlers for both pan and rectangle selection
    const getCanvasCoordinates = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: Math.round((e.clientX - rect.left) * scaleX),
        y: Math.round((e.clientY - rect.top) * scaleY)
      };
    };
    
    const redrawCanvas = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(tileImage, 0, 0);
      
      // Draw existing saved areas with different colors
      const colors = ['#0066CC', '#00CC66', '#CC6600', '#CC0066', '#6600CC', '#CCCC00'];
      tileData.selectedAreas.forEach((area, index) => {
        const color = colors[index % colors.length];
        drawSelectionRectangle(ctx, area, color, 2);
      });
      
      // Draw current selection in red
      if (currentRect) {
        drawSelectionRectangle(ctx, currentRect, '#FF0000', 2);
      }
    };
    
    const updateAreasList = () => {
      areasList.innerHTML = '';
      
      if (tileData.selectedAreas.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.style.color = '#999';
        emptyMsg.style.fontStyle = 'italic';
        emptyMsg.style.fontSize = '12px';
        emptyMsg.textContent = 'No areas selected yet';
        areasList.appendChild(emptyMsg);
        return;
      }
      
      tileData.selectedAreas.forEach((area, index) => {
        const areaItem = document.createElement('div');
        areaItem.style.marginBottom = '8px';
        areaItem.style.padding = '8px';
        areaItem.style.border = '1px solid #ddd';
        areaItem.style.borderRadius = '4px';
        areaItem.style.fontSize = '11px';
        areaItem.style.fontFamily = 'monospace';
        
        const areaInfo = document.createElement('div');
        areaInfo.style.marginBottom = '5px';
        areaInfo.textContent = `Area ${index + 1}: (${area.x1},${area.y1}) → (${area.x2},${area.y2})`;
        areaInfo.style.wordBreak = 'break-all';
        
        const deleteBtn = document.createElement('button');
        deleteBtn.textContent = '🗑️ Delete';
        deleteBtn.style.padding = '2px 6px';
        deleteBtn.style.fontSize = '10px';
        deleteBtn.style.background = '#f44336';
        deleteBtn.style.color = 'white';
        deleteBtn.style.border = 'none';
        deleteBtn.style.borderRadius = '2px';
        deleteBtn.style.cursor = 'pointer';
        deleteBtn.addEventListener('click', () => {
          tileData.selectedAreas.splice(index, 1);
          updateAreasList();
          redrawCanvas();
        });
        
        areaItem.appendChild(areaInfo);
        areaItem.appendChild(deleteBtn);
        areasList.appendChild(areaItem);
      });
    };
    
    // Zoom functionality
    const setZoom = (newZoom) => {
      zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
      updateCanvasDisplay();
    };
    
    // Pan mode toggle
    const togglePanMode = () => {
      isPanMode = !isPanMode;
      updatePanMode();
      
      // Clear any ongoing selection when switching modes
      if (isSelecting) {
        isSelecting = false;
        currentRect = null;
        redrawCanvas();
      }
    };
    
    zoomInBtn.addEventListener('click', () => setZoom(zoom * 1.5));
    zoomOutBtn.addEventListener('click', () => setZoom(zoom / 1.5));
    resetZoomBtn.addEventListener('click', () => setZoom(1));
    panModeBtn.addEventListener('click', togglePanMode);
    
    // Mouse wheel zoom
    canvasContainer.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      setZoom(zoom * zoomFactor);
    });
    
    canvas.addEventListener('mousedown', (e) => {
      if (isPanMode) {
        // Pan mode - start dragging
        isDragging = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        scrollStartX = canvasContainer.scrollLeft;
        scrollStartY = canvasContainer.scrollTop;
        canvasContainer.style.cursor = 'grabbing';
      } else {
        // Selection mode - start rectangle selection
        const coords = getCanvasCoordinates(e);
        isSelecting = true;
        startX = coords.x;
        startY = coords.y;
        currentRect = null;
      }
    });
    
    canvas.addEventListener('mousemove', (e) => {
      if (isPanMode && isDragging) {
        // Pan mode - drag the image
        const deltaX = dragStartX - e.clientX;
        const deltaY = dragStartY - e.clientY;
        canvasContainer.scrollLeft = scrollStartX + deltaX;
        canvasContainer.scrollTop = scrollStartY + deltaY;
      } else if (!isPanMode && isSelecting) {
        // Selection mode - update rectangle
        const coords = getCanvasCoordinates(e);
        const x1 = Math.min(startX, coords.x);
        const y1 = Math.min(startY, coords.y);
        const x2 = Math.max(startX, coords.x);
        const y2 = Math.max(startY, coords.y);
        
        currentRect = { x1, y1, x2, y2 };
        redrawCanvas();
      }
    });
    
    canvas.addEventListener('mouseup', () => {
      if (isPanMode) {
        // Pan mode - stop dragging
        isDragging = false;
        canvasContainer.style.cursor = 'grab';
      } else {
        // Selection mode - finalize rectangle
        isSelecting = false;
        if (currentRect && (currentRect.x2 - currentRect.x1 > 5) && (currentRect.y2 - currentRect.y1 > 5)) {
          // Add new area to the list
          tileData.selectedAreas.push(currentRect);
          currentRect = null;
          updateAreasList();
          redrawCanvas();
          console.log(`📏 Added new area for ${tileKey}:`, tileData.selectedAreas[tileData.selectedAreas.length - 1]);
        } else {
          currentRect = null;
          redrawCanvas();
        }
      }
    });
    
    // Handle mouse leave to stop dragging
    canvas.addEventListener('mouseleave', () => {
      if (isPanMode && isDragging) {
        isDragging = false;
        canvasContainer.style.cursor = 'grab';
      }
    });
    
    // Control buttons
    const buttonContainer = document.createElement('div');
    buttonContainer.style.marginTop = '15px';
    buttonContainer.style.textAlign = 'center';
    buttonContainer.style.display = 'flex';
    buttonContainer.style.gap = '10px';
    buttonContainer.style.justifyContent = 'center';
    
    const clearAllBtn = document.createElement('button');
    clearAllBtn.textContent = 'Clear All Areas';
    clearAllBtn.style.padding = '8px 16px';
    clearAllBtn.style.backgroundColor = '#f44336';
    clearAllBtn.style.color = 'white';
    clearAllBtn.style.border = 'none';
    clearAllBtn.style.borderRadius = '4px';
    clearAllBtn.style.cursor = 'pointer';
    clearAllBtn.style.fontFamily = 'monospace';
    clearAllBtn.addEventListener('click', () => {
      tileData.selectedAreas = [];
      currentRect = null;
      updateAreasList();
      redrawCanvas();
    });
    
    const saveBtn = document.createElement('button');
    saveBtn.textContent = 'Save & Close';
    saveBtn.style.padding = '8px 16px';
    saveBtn.style.backgroundColor = '#4CAF50';
    saveBtn.style.color = 'white';
    saveBtn.style.border = 'none';
    saveBtn.style.borderRadius = '4px';
    saveBtn.style.cursor = 'pointer';
    saveBtn.style.fontFamily = 'monospace';
    saveBtn.addEventListener('click', async () => {
      // Update the saved tile data
      savedTiles.set(tileKey, tileData);
      await saveTilesToStorage();
      panel.updateTileList();
      modal.remove();
      console.log(`💾 Saved ${tileData.selectedAreas.length} areas for ${tileKey}`);
    });
    
    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'Cancel';
    cancelBtn.style.padding = '8px 16px';
    cancelBtn.style.backgroundColor = '#666';
    cancelBtn.style.color = 'white';
    cancelBtn.style.border = 'none';
    cancelBtn.style.borderRadius = '4px';
    cancelBtn.style.cursor = 'pointer';
    cancelBtn.style.fontFamily = 'monospace';
    cancelBtn.addEventListener('click', () => {
      modal.remove();
    });
    
    buttonContainer.appendChild(clearAllBtn);
    buttonContainer.appendChild(saveBtn);
    buttonContainer.appendChild(cancelBtn);
    container.appendChild(buttonContainer);
    
    // Initialize display
    updateCanvasDisplay();
    updatePanMode();
    updateAreasList();
    redrawCanvas();
    
    // Close modal on overlay click
    modal.addEventListener('click', () => {
      modal.remove();
    });
    
    // Close modal on escape key
    const escapeHandler = (e) => {
      if (e.key === 'Escape') {
        modal.remove();
        document.removeEventListener('keydown', escapeHandler);
      }
    };
    document.addEventListener('keydown', escapeHandler);
    
    modal.appendChild(container);
    document.body.appendChild(modal);
  };

  // Helper function to draw selection rectangle
  const drawSelectionRectangle = (ctx, rect, color, lineWidth) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(rect.x1, rect.y1, rect.x2 - rect.x1, rect.y2 - rect.y1);
    ctx.setLineDash([]);
    
    // Add semi-transparent fill
    ctx.fillStyle = color + '20'; // 20 = ~12% opacity
    ctx.fillRect(rect.x1, rect.y1, rect.x2 - rect.x1, rect.y2 - rect.y1);
  };



  // Event handlers
  panel.detectBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    isDetectMode = !isDetectMode;
    
    if (isDetectMode) {
      panel.detectBtn.textContent = 'Stop Detect';
      panel.detectBtn.style.background = '#f44336';
      panel.updateStatus('DETECT MODE: Browse map to find tiles for saving', '#4CAF50');
      // Clear detected tiles when starting new detection session
      detectedTiles.clear();
    } else {
      panel.detectBtn.textContent = 'Start Detect';
      panel.detectBtn.style.background = '#4CAF50';
      panel.updateStatus('Detection stopped. Use saved reference tiles for overlay.', '#fff');
      // Clear detected tiles when stopping detection
      detectedTiles.clear();
    }
    
    panel.updateDetectedList();
    panel.updateTileCounter(detectedTiles.size, savedTiles.size);
  });

  // Tile URL detection
  const isTileUrl = url => {
    const result = typeof url === 'string' && url.includes('/s0/tiles/') && url.endsWith('.png');
    if (result) {
      console.log('🎯 Tile URL match found:', url);
    }
    return result;
  };

  // Tile handling function
  const handleTileResponse = async (url, responseBlob) => {
    try {
      console.log('🔍 Processing tile response for URL:', url);
      
      const urlMatch = url.match(/\/s0\/tiles\/(\d+)\/(\d+)\.png/);
      if (!urlMatch) {
        console.warn('❌ URL regex failed for:', url);
        return;
      }
      
      const tileX = parseInt(urlMatch[1]);
      const tileY = parseInt(urlMatch[2]);
      const tileKey = `${tileX},${tileY}`;
      
      console.log(`📍 Tile loaded: ${tileKey} (X=${tileX}, Y=${tileY})`);
      
      // Only update detected tiles when detect mode is enabled
      if (isDetectMode) {
        const existingDetected = detectedTiles.get(tileKey);
        detectedTiles.set(tileKey, {
          x: tileX,
          y: tileY,
          imageBlob: responseBlob,
          lastSeen: Date.now(),
          enabled: existingDetected ? existingDetected.enabled : true,
          totalSeen: (existingDetected?.totalSeen || 0) + 1
        });
      }
      
      // Check if this tile has changes compared to saved version
      const savedTile = savedTiles.get(tileKey);
      if (savedTile && savedTile.savedImageBlob) {
        const hasChanges = await compareTileImages(responseBlob, savedTile.savedImageBlob);
        if (hasChanges) {
          console.log(`🔄 Changes detected in saved tile ${tileKey}!`);
          panel.updateStatus(`Changes detected in tile (${tileX}, ${tileY})!`, '#ff4444');
        }
      }
      
      // Update UI only if detect mode is enabled
      if (isDetectMode) {
        panel.updateDetectedList();
        panel.updateTileCounter(detectedTiles.size, savedTiles.size);
      }
      panel.updateTileList();
      
    } catch (error) {
      console.error('❌ Error processing tile:', error);
    }
  };

  // Quick comparison of two tile images
  const compareTileImages = async (blob1, blob2) => {
    try {
      const [img1, img2] = await Promise.all([
        loadImage(blob1),
        loadImage(blob2)
      ]);
      
      // Create canvas to compare
      const canvas = document.createElement('canvas');
      canvas.width = img1.width;
      canvas.height = img1.height;
      const ctx = canvas.getContext('2d');
      
      // Get image data for both
      ctx.drawImage(img1, 0, 0);
      const data1 = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img2, 0, 0);
      const data2 = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Simple byte comparison
      for (let i = 0; i < data1.data.length; i++) {
        if (data1.data[i] !== data2.data[i]) {
          return true; // Found difference
        }
      }
      
      return false; // No differences found
    } catch (error) {
      console.error('Error comparing images:', error);
      return false;
    }
  };

  // Blue Marble style tile interception - modify tiles before display
  const origFetch = window.fetch;
  window.fetch = async function(input, init) {
    const response = await origFetch.apply(this, arguments);
    const url = (typeof input === 'string') ? input : (input && input.url) || '';
    
    // Check if this is a tile request
    if (isTileUrl(url)) {
      console.log('🎨 Intercepting tile:', url);
      
      // Clone response to get tile data
      const clonedResponse = response.clone();
      const originalBlob = await clonedResponse.blob();
      
      // Process tile and update tracking
      await handleTileResponse(url, originalBlob);
      
      // Check if we need to modify this tile (Blue Marble approach)
      const urlMatch = url.match(/\/s0\/tiles\/(\d+)\/(\d+)\.png/);
      if (urlMatch) {
        const tileX = parseInt(urlMatch[1]);
        const tileY = parseInt(urlMatch[2]);
        const tileKey = `${tileX},${tileY}`;
        
        const modifiedBlob = await processTileForOverlay(originalBlob, tileX, tileY);
        if (modifiedBlob) {
          console.log('🔧 Modified tile for display:', tileKey);
          
          // Return modified response (Blue Marble style)
          return new Response(modifiedBlob, {
            headers: response.headers,
            status: response.status,
            statusText: response.statusText
          });
        }
      }
    }
    
    return response;
  };

  // Process tile for overlay rendering (Blue Marble Gt method equivalent)
  const processTileForOverlay = async (originalBlob, tileX, tileY) => {
    const tileKey = `${tileX},${tileY}`;
    const savedTile = savedTiles.get(tileKey);
    
    // Only modify tiles that have saved references
    if (!savedTile || !savedTile.enabled) {
      return null;
    }
    
    try {
      // Create canvases for processing (Blue Marble uses 3x scaling)
      const SCALED_SIZE = TILE_SIZE * SCALE_FACTOR; // 3000x3000
      
      // Load original tile
      const originalImage = await createImageBitmap(originalBlob);
      
      // Create processing canvas
      const processCanvas = new OffscreenCanvas(SCALED_SIZE, SCALED_SIZE);
      const ctx = processCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      
      // Clear and clip
      ctx.beginPath();
      ctx.rect(0, 0, SCALED_SIZE, SCALED_SIZE);
      ctx.clip();
      ctx.clearRect(0, 0, SCALED_SIZE, SCALED_SIZE);
      
      // Draw original tile scaled up
      ctx.drawImage(originalImage, 0, 0, SCALED_SIZE, SCALED_SIZE);
      
      // Load saved reference image
      const savedImage = await createImageBitmap(savedTile.savedImageBlob);
      const savedCanvas = new OffscreenCanvas(TILE_SIZE, TILE_SIZE);
      const savedCtx = savedCanvas.getContext('2d');
      savedCtx.imageSmoothingEnabled = false;
      savedCtx.drawImage(savedImage, 0, 0);
      const savedImageData = savedCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
      
      // Get current tile data
      const currentImageData = ctx.getImageData(0, 0, SCALED_SIZE, SCALED_SIZE);
      const pixels = currentImageData.data;
      
      // Determine areas to check - either selected areas or full tile
      const areasToCheck = (savedTile.selectedAreas && savedTile.selectedAreas.length > 0) 
        ? savedTile.selectedAreas 
        : [{
            x1: 0,
            y1: 0,
            x2: TILE_SIZE,
            y2: TILE_SIZE
          }];
      
      // Check each area for differences
      for (const checkArea of areasToCheck) {
        // Highlight differences while preserving original colors
        for (let y = checkArea.y1; y < Math.min(checkArea.y2, TILE_SIZE); y++) {
          for (let x = checkArea.x1; x < Math.min(checkArea.x2, TILE_SIZE); x++) {
            // Sample at 3x scale intervals (Blue Marble style)
            const scaledX = x * SCALE_FACTOR + 1;
            const scaledY = y * SCALE_FACTOR + 1;
            
            if (scaledX >= SCALED_SIZE || scaledY >= SCALED_SIZE) continue;
            
            const scaledIndex = (scaledY * SCALED_SIZE + scaledX) * 4;
            const originalIndex = (y * TILE_SIZE + x) * 4;
            
            // Get current pixel
            const currentR = pixels[scaledIndex];
            const currentG = pixels[scaledIndex + 1];
            const currentB = pixels[scaledIndex + 2];
            const currentA = pixels[scaledIndex + 3];
            
            // Get saved pixel (the reference)
            const savedR = savedImageData[originalIndex];
            const savedG = savedImageData[originalIndex + 1];
            const savedB = savedImageData[originalIndex + 2];
            const savedA = savedImageData[originalIndex + 3];
            
            // Case 1: Pixel should be removed (exists in current but not in reference)
            if (currentA >= 64 && savedA < 64) {
              // Draw a circle pattern to mark pixels for removal
              const centerX = x * SCALE_FACTOR + Math.floor(SCALE_FACTOR / 2);
              const centerY = y * SCALE_FACTOR + Math.floor(SCALE_FACTOR / 2);
              const radius = Math.floor(SCALE_FACTOR / 3); // Circle radius
              
              // Draw circle outline
              for (let cy = -radius; cy <= radius; cy++) {
                for (let cx = -radius; cx <= radius; cx++) {
                  const distance = Math.sqrt(cx * cx + cy * cy);
                  const circleX = centerX + cx;
                  const circleY = centerY + cy;
                  
                  if (circleX >= 0 && circleX < SCALED_SIZE && circleY >= 0 && circleY < SCALED_SIZE) {
                    const circleIndex = (circleY * SCALED_SIZE + circleX) * 4;
                    
                    // Draw circle outline (not filled)
                    if (distance >= radius - 0.5 && distance <= radius + 0.5) {
                      pixels[circleIndex] = 255;      // Red
                      pixels[circleIndex + 1] = 0;    // No green  
                      pixels[circleIndex + 2] = 0;    // No blue
                      pixels[circleIndex + 3] = 255;  // Full opacity for outline
                    }
                  }
                }
              }
            }
            // Case 2: Pixel should be added (exists in reference but missing from current)
            else if (savedA >= 64 && currentA < 64) {
              // Show the reference color that should be added
              pixels[scaledIndex] = savedR;       // Show saved R (what should be added)
              pixels[scaledIndex + 1] = savedG;   // Show saved G (what should be added)
              pixels[scaledIndex + 2] = savedB;   // Show saved B (what should be added)
              pixels[scaledIndex + 3] = 255;      // Full opacity
            }
            // Case 3: Pixel should be changed (different colors, both visible)
            else if (savedA >= 64 && currentA >= 64 && (currentR !== savedR || currentG !== savedG || currentB !== savedB)) {
              // Show the reference color (what should be there) instead of current color
              pixels[scaledIndex] = savedR;       // Show saved R (what should be)
              pixels[scaledIndex + 1] = savedG;   // Show saved G (what should be)
              pixels[scaledIndex + 2] = savedB;   // Show saved B (what should be)
              pixels[scaledIndex + 3] = 255;      // Full opacity
            }
          }
        }
      }      // Apply modifications
      ctx.putImageData(currentImageData, 0, 0);
      
      // Convert back to blob
      return await processCanvas.convertToBlob({ type: 'image/png' });
      
    } catch (error) {
      console.error('Error processing tile:', error);
      return null;
    }
  };

  // Initialize UI
  const initUI = async () => {
    if (document.body) {
      document.body.appendChild(panel.element);
      panel.updateDetectedList();
      panel.updateTileList();
      panel.updateTileCounter(detectedTiles.size, savedTiles.size);
      
      // Load saved tiles
      await loadTilesFromStorage(panel);
      
      console.log('🎯 WPlace Tile Tracker initialized');
    } else {
      setTimeout(initUI, 100);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    initUI();
  }

  console.log('🎯 WPlace Tile Tracker script loaded');

})();
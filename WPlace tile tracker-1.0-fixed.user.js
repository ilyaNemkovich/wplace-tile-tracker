// ==UserScript==
// @name         WPlace Tile Tracker
// @namespace    https://github.com/ilyaNemkovich/wplace-tile-tracker
// @version      1.2.1
// @description  Advanced tile monitoring with customizable batch size - control how many pixels to paint per request (1-1000, default 10). Single-batch mode for stable operation.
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
 * WPlace Tile Tracker v1.2.1
 * 
 * FEATURES:
 * ✅ Blue Marble-style tile interception and overlay rendering
 * ✅ Real-time difference detection with visual indicators
 * ✅ Multiple area selection per tile with precision zoom editing
 * ✅ Persistent storage across browser sessions with chunked base64 encoding
 * ✅ Interactive tile editor with pan and zoom controls
 * ✅ Intelligent multi-color batch painting (all colors on same tile in one request)
 * ✅ Customizable batch size (1-1000 pixels per request)
 * ✅ Automatic pixel restoration with API authentication
 * 
 * USAGE:
 * 1. Click "Start Detect" to discover tiles while browsing
 * 2. Save interesting tiles as references by clicking the save button
 * 3. Use the ✏️ edit button to select specific areas of interest
 * 4. Zoom and pan in the editor for pixel-perfect area selection
 * 5. The script automatically highlights differences in your selected areas
 * 6. Adjust batch size (default 10) for your needs
 * 7. Click "Paint Batch" button (enters waiting mode)
 * 8. Paint ONE pixel manually → batch sends automatically
 * 9. Repeat: Click button → Paint 1 pixel → Batch sends (one manual paint per batch)
 * 
 * CONTROLS:
 * - Detect Mode: Browse map to find tiles → Save as references
 * - Edit Mode: Select multiple rectangular areas per tile
 * - Pan Mode: Move around zoomed images (toggle with Pan button)
 * - Zoom: Mouse wheel or +/- buttons for precision editing
 * - Batch Size: Adjust pixels per request (1-1000, default 10)
 * - Paint Batch: Click → enters waiting mode → paint 1 pixel → batch auto-sends
 * 
 * VISUAL INDICATORS:
 * - Red circles: Pixels that should be removed (eraser)
 * - Colored pixels: Missing pixels or color changes that need fixing
 * - Multiple colored rectangles: Different areas within same tile
 * 
 * Created by: ilyaNemkovich
 * Repository: https://github.com/ilyaNemkovich/wplace-tile-tracker
 */

(function(){
  'use strict';

  const style = document.createElement('style');
  style.textContent = `
    #tile-tracker-panel {
      position: fixed;
      left: 10px;
      top: 10px;
      z-index: 999999;
      width: 280px;
      background: rgba(0,0,0,0.85);
      color: #fff;
      font-size: 12px;
      padding: 10px;
      border-radius: 6px;
      font-family: monospace;
      border: 1px solid rgba(255,255,255,0.2);
    }
    .tt-header {
      margin-bottom: 10px;
      text-align: center;
      font-weight: bold;
      font-size: 14px;
      color: #4CAF50;
    }
    .tt-section {
      margin-bottom: 10px;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 4px;
      padding: 5px;
    }
    .tt-section-header {
      font-weight: bold;
      margin-bottom: 5px;
      color: #FFD700;
    }
    .tt-list {
      max-height: 150px;
      overflow: auto;
    }
    .tt-tile-list {
      max-height: 300px;
      overflow: auto;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 4px;
      padding: 5px;
    }
    .tt-btn {
      padding: 6px 8px;
      font-size: 11px;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-family: monospace;
    }
    .tt-btn-primary { background: #4CAF50; }
    .tt-btn-danger { background: #f44336; }
    .tt-btn-purple { background: #9C27B0; }
    .tt-btn-blue { background: #2196F3; }
    .tt-btn-small {
      width: 18px;
      height: 18px;
      padding: 0;
      font-size: 10px;
    }
    .tt-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .tt-tile-item {
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 2px;
      border-radius: 3px;
    }
    .tt-tile-item.enabled {
      background: rgba(76,175,80,0.2);
    }
    .tt-tile-item.disabled {
      background: rgba(255,255,255,0.1);
    }
    .tt-tile-info {
      flex: 1;
      font-size: 10px;
    }
    .tt-detected-item {
      margin-bottom: 2px;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 2px;
      background: rgba(255,215,0,0.2);
      border-radius: 2px;
      cursor: pointer;
      font-size: 9px;
    }
    .tt-input {
      padding: 4px 6px;
      font-size: 11px;
      border: 1px solid rgba(255,255,255,0.3);
      border-radius: 4px;
      background: rgba(0,0,0,0.3);
      color: white;
      font-family: monospace;
    }
  `;
  document.head.appendChild(style);

  const TILE_SIZE = 1000;
  const SCALE_FACTOR = 3;

  let detectedTiles = new Map();
  let savedTiles = new Map();
  let isDetectMode = false;
  let pixelDifferences = new Map();
  let capturedFingerprint = null;
  let capturedPawtectToken = null;
  let capturedHeaders = null;
  let isWaitingForAuth = false;

  const arrayBufferToBase64 = (buffer) => {
    const bytes = new Uint8Array(buffer);
    const len = bytes.length;
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < len; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
  };

  const saveTilesToStorage = async () => {
    try {
      const tilesToSave = {};
      for (const [tileKey, tileData] of savedTiles.entries()) {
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
      localStorage.setItem('wplace-saved-tiles', JSON.stringify(tilesToSave));
      if (!localStorage.getItem('wplace-saved-tiles')) {
        console.error('Save failed');
        alert('Failed to save tiles!');
      }
    } catch (error) {
      console.error('Failed to save tiles:', error);
      alert(error.name === 'QuotaExceededError' ? 'Storage quota exceeded!' : 'Failed to save tiles: ' + error.message);
      throw error;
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
            const binaryString = atob(tileData.imageData);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            imageBlob = new Blob([bytes], { type: 'image/png' });
          } else {
            const response = await fetch(`https://backend.wplace.live/s0/tiles/${tileData.x}/${tileData.y}.png`);
            if (response.ok) imageBlob = await response.blob();
          }
          if (imageBlob) {
            let selectedAreas = tileData.selectedAreas || [];
            if (tileData.selectedArea && selectedAreas.length === 0) {
              selectedAreas = [tileData.selectedArea];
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
      }
    } catch (error) {
      console.error('Failed to load tiles from storage:', error);
    }
  };

  const createButton = (text, className = 'tt-btn-primary', options = {}) => {
    const btn = document.createElement('button');
    btn.textContent = text;
    btn.className = `tt-btn ${className}`;
    Object.assign(btn, options);
    return btn;
  };

  const isInSelectedAreas = (x, y, areas) => {
    if (!areas || areas.length === 0) return true;
    return areas.some(area => x >= area.x1 && x < area.x2 && y >= area.y1 && y < area.y2);
  };

  const panel = (() => {
    const p = document.createElement('div');
    p.id = 'tile-tracker-panel';

    const header = document.createElement('div');
    header.className = 'tt-header';
    header.textContent = 'Tile Tracker';
    p.appendChild(header);

    const detectedSection = document.createElement('div');
    detectedSection.className = 'tt-section';
    detectedSection.style.display = 'none'; // Hidden by default
    
    const detectedHeader = document.createElement('div');
    detectedHeader.className = 'tt-section-header';
    detectedHeader.textContent = 'Detected:';
    detectedSection.appendChild(detectedHeader);

    const detectedList = document.createElement('div');
    detectedList.id = 'detected-list';
    detectedList.className = 'tt-list';
    detectedSection.appendChild(detectedList);
    p.appendChild(detectedSection);

    const controls = document.createElement('div');
    controls.style.marginBottom = '10px';
    controls.style.display = 'flex';
    controls.style.gap = '5px';
    controls.style.flexWrap = 'wrap';

    const detectBtn = createButton('Start Detect', 'tt-btn-primary', { 
      id: 'detect-btn',
      style: { width: '100%' }
    });

    const autoSelectBtn = createButton('Paint (0)', 'tt-btn-purple', {
      id: 'auto-select-btn',
      disabled: true,
      style: { width: '100%' }
    });

    const batchSizeContainer = document.createElement('div');
    batchSizeContainer.style.display = 'flex';
    batchSizeContainer.style.alignItems = 'center';
    batchSizeContainer.style.gap = '8px';
    batchSizeContainer.style.marginTop = '8px';
    batchSizeContainer.style.width = '100%';

    const batchSizeLabel = document.createElement('label');
    batchSizeLabel.textContent = 'Batch size:';
    batchSizeLabel.style.fontSize = '11px';
    batchSizeLabel.style.color = 'rgba(255,255,255,0.9)';
    batchSizeLabel.style.whiteSpace = 'nowrap';

    const batchSizeInput = document.createElement('input');
    batchSizeInput.type = 'number';
    batchSizeInput.id = 'batch-size-input';
    batchSizeInput.value = '10';
    batchSizeInput.min = '1';
    batchSizeInput.max = '1000';
    batchSizeInput.className = 'tt-input';
    batchSizeInput.style.width = '80px';
    batchSizeInput.style.textAlign = 'center';

    batchSizeInput.addEventListener('input', (e) => {
      let value = parseInt(e.target.value);
      if (isNaN(value) || value < 1) {
        e.target.value = '1';
      } else if (value > 1000) {
        e.target.value = '1000';
      }
    });

    batchSizeInput.addEventListener('blur', (e) => {
      if (!e.target.value) {
        e.target.value = '10'; // Reset to default if empty
      }
    });

    const batchSizeHelp = document.createElement('span');
    batchSizeHelp.textContent = 'pixels/batch';
    batchSizeHelp.style.fontSize = '10px';
    batchSizeHelp.style.color = 'rgba(255,255,255,0.6)';
    batchSizeHelp.style.whiteSpace = 'nowrap';

    batchSizeContainer.appendChild(batchSizeLabel);
    batchSizeContainer.appendChild(batchSizeInput);
    batchSizeContainer.appendChild(batchSizeHelp);

    controls.appendChild(detectBtn);
    controls.appendChild(autoSelectBtn);
    controls.appendChild(batchSizeContainer);
    p.appendChild(controls);

    const tileListContainer = document.createElement('div');
    tileListContainer.className = 'tt-tile-list';

    const tileListHeader = document.createElement('div');
    tileListHeader.className = 'tt-section-header';
    tileListHeader.style.color = '#4CAF50';
    tileListHeader.textContent = 'Saved:';
    tileListContainer.appendChild(tileListHeader);

    const tileList = document.createElement('div');
    tileList.id = 'tile-list';
    tileListContainer.appendChild(tileList);

    p.appendChild(tileListContainer);

    return {
      element: p,
      detectBtn: detectBtn,
      autoSelectBtn: autoSelectBtn,
      batchSizeInput: batchSizeInput,
      tileList: tileList,
      detectedList: detectedList,
      detectedSection: detectedSection,
      updateAutoSelectBtn: (count) => {
        if (isWaitingForAuth) return;
        autoSelectBtn.textContent = `Paint (${count})`;
        autoSelectBtn.disabled = count === 0;
      },
      updateDetectedList: () => {
        detectedList.innerHTML = '';
        
        if (!isDetectMode) {
          detectedSection.style.display = 'none';
          return;
        }
        
        detectedSection.style.display = 'block';
        
        if (detectedTiles.size === 0) {
          const emptyMsg = document.createElement('div');
          emptyMsg.style.color = '#999';
          emptyMsg.style.fontStyle = 'italic';
          emptyMsg.style.fontSize = '10px';
          emptyMsg.textContent = 'Browse to detect';
          detectedList.appendChild(emptyMsg);
          return;
        }

        detectedTiles.forEach((tileData, tileKey) => {
          if (savedTiles.has(tileKey)) return;
          
          const tileItem = document.createElement('div');
          tileItem.className = 'tt-detected-item';

          const tileInfo = document.createElement('span');
          tileInfo.style.flex = '1';
          tileInfo.textContent = `Tile (${tileData.x}, ${tileData.y})`;

          const saveBtn = createButton('💾', 'tt-btn-primary tt-btn-small', {
            title: 'Save'
          });
          
          const saveThisTile = async () => {
            savedTiles.set(tileKey, {
              x: tileData.x,
              y: tileData.y,
              savedImageBlob: tileData.imageBlob,
              enabled: true,
              savedAt: Date.now(),
              selectedAreas: []
            });
            
            panel.updateDetectedList();
            panel.updateTileList();
            
            try {
              await saveTilesToStorage();
            } catch (error) {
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
          emptyMsg.textContent = 'No saved tiles';
          tileList.appendChild(emptyMsg);
          return;
        }

        savedTiles.forEach((tileData, tileKey) => {
          const tileItem = document.createElement('div');
          tileItem.className = `tt-tile-item ${tileData.enabled ? 'enabled' : 'disabled'}`;

          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.checked = tileData.enabled;
          checkbox.style.cursor = 'pointer';
          checkbox.addEventListener('change', async () => {
            tileData.enabled = checkbox.checked;
            panel.updateTileList();
            await saveTilesToStorage();
          });

          const tileInfo = document.createElement('span');
          tileInfo.className = 'tt-tile-info';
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

          const editBtn = createButton('✏️', 'tt-btn-blue tt-btn-small', {
            title: 'Edit areas'
          });
          editBtn.addEventListener('click', () => openTileEditor(tileKey, tileData));

          const removeBtn = createButton('✕', 'tt-btn-danger tt-btn-small');
          removeBtn.addEventListener('click', async () => {
            savedTiles.delete(tileKey);
            panel.updateTileList();
            panel.updateDetectedList();
            await saveTilesToStorage();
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

  const loadImage = (blob) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };
      img.src = url;
    });
  };

  const openTileEditor = async (tileKey, tileData) => {
    if (!tileData.selectedAreas) tileData.selectedAreas = [];
    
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
    instructions.textContent = 'Drag to select | Pan to move | Scroll to zoom';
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
    panModeBtn.textContent = 'Pan';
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
        panModeBtn.textContent = 'Pan ON';
      } else {
        canvasContainer.style.cursor = 'crosshair';
        panModeBtn.style.backgroundColor = '#ddd';
        panModeBtn.style.color = 'black';
        panModeBtn.textContent = 'Pan';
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
    areasHeader.textContent = 'Selected Areas:';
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
        emptyMsg.textContent = 'No areas selected';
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
        deleteBtn.textContent = 'Delete';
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
    
    panel.detectBtn.textContent = isDetectMode ? 'Stop Detect' : 'Start Detect';
    panel.detectBtn.className = `tt-btn ${isDetectMode ? 'tt-btn-danger' : 'tt-btn-primary'}`;
    panel.detectBtn.style.width = '100%';
    
    detectedTiles.clear();
    panel.updateDetectedList();
  });

  // Auto-select functionality - ONE batch per manual paint
  panel.autoSelectBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (pixelDifferences.size === 0) {
      return;
    }
    
    // Enter waiting mode for auth tokens
    isWaitingForAuth = true;
    panel.autoSelectBtn.disabled = true;
    panel.autoSelectBtn.textContent = '⏳ Waiting...';
  });

  const sendSingleBatch = async () => {
    // Group ALL remaining pixels by tile (across all colors)
    const pixelsByTile = new Map();
    
    pixelDifferences.forEach((pixels, colorId) => {
      pixels.forEach(pixel => {
        const tileX = Math.floor(pixel.x / TILE_SIZE);
        const tileY = Math.floor(pixel.y / TILE_SIZE);
        const tileKey = `${tileX},${tileY}`;
        
        if (!pixelsByTile.has(tileKey)) {
          pixelsByTile.set(tileKey, { tileX, tileY, pixelsByColor: new Map() });
        }
        
        const tileData = pixelsByTile.get(tileKey);
        if (!tileData.pixelsByColor.has(colorId)) {
          tileData.pixelsByColor.set(colorId, []);
        }
        tileData.pixelsByColor.get(colorId).push(pixel);
      });
    });
    
    if (pixelsByTile.size === 0) {
      panel.autoSelectBtn.textContent = `Paint (0)`;
      panel.autoSelectBtn.disabled = true;
      return;
    }
    
    // Get the first tile to process
    const firstTile = Array.from(pixelsByTile.values())[0];
    let totalPixelsInBatch = Array.from(firstTile.pixelsByColor.values())
      .reduce((sum, pixels) => sum + pixels.length, 0);
    
    // Get batch size from user input (default 10)
    const batchSizeValue = parseInt(panel.batchSizeInput.value) || 10;
    const MAX_PIXELS_PER_BATCH = Math.max(1, Math.min(1000, batchSizeValue));
    let limitedPixelsByColor = new Map();
    let pixelCount = 0;
    
    if (totalPixelsInBatch > MAX_PIXELS_PER_BATCH) {
      // Take pixels from each color until we reach the limit
      for (const [colorId, pixels] of firstTile.pixelsByColor.entries()) {
        const remainingSpace = MAX_PIXELS_PER_BATCH - pixelCount;
        if (remainingSpace <= 0) break;
        
        const pixelsToTake = Math.min(pixels.length, remainingSpace);
        limitedPixelsByColor.set(colorId, pixels.slice(0, pixelsToTake));
        pixelCount += pixelsToTake;
      }
      
      totalPixelsInBatch = pixelCount;
    } else {
      limitedPixelsByColor = firstTile.pixelsByColor;
    }
    
    // Paint the batch
    const result = await paintTileBatch(firstTile.tileX, firstTile.tileY, limitedPixelsByColor);
    
    if (result.success) {
      // Remove only the pixels that were actually painted from pixelDifferences
      limitedPixelsByColor.forEach((paintedPixels, colorId) => {
        const remainingPixels = pixelDifferences.get(colorId) || [];
        
        // Create a Set of painted pixel coordinates for fast lookup
        const paintedCoords = new Set(paintedPixels.map(p => `${p.x},${p.y}`));
        
        // Keep only pixels that were NOT painted
        const newPixels = remainingPixels.filter(p => !paintedCoords.has(`${p.x},${p.y}`));
        
        if (newPixels.length > 0) {
          pixelDifferences.set(colorId, newPixels);
        } else {
          pixelDifferences.delete(colorId);
        }
      });
      
      // Clear auth tokens after successful batch (require fresh paint for next batch)
      capturedFingerprint = null;
      capturedPawtectToken = null;
      capturedHeaders = null;
      isWaitingForAuth = false;
      
      const remaining = getTotalDifferences();
      panel.updateAutoSelectBtn(remaining);
      panel.autoSelectBtn.disabled = remaining === 0;
      
    } else {
      // Failed to paint - clear auth tokens and waiting mode
      capturedFingerprint = null;
      capturedPawtectToken = null;
      capturedHeaders = null;
      isWaitingForAuth = false;
      
      // Re-enable button on failure
      const remaining = getTotalDifferences();
      panel.updateAutoSelectBtn(remaining);
      panel.autoSelectBtn.disabled = false;
    }
  };

  // Helper to get total differences
  const getTotalDifferences = () => {
    let total = 0;
    pixelDifferences.forEach(pixels => total += pixels.length);
    return total;
  };

  const paintTileBatch = async (tileX, tileY, pixelsByColor) => {
    try {
      // Check if we have the required tokens (fp and pawtect-token)
      if (!capturedFingerprint || !capturedPawtectToken) {
        return { success: false, painted: 0, error: 'auth', message: 'Missing auth tokens' };
      }
      
      // Build arrays of colors and coordinates
      const colors = [];
      const coords = [];
      
      pixelsByColor.forEach((pixels, colorId) => {
        pixels.forEach(pixel => {
          const pixelX = pixel.x % TILE_SIZE;
          const pixelY = pixel.y % TILE_SIZE;
          colors.push(colorId);
          coords.push(pixelX, pixelY); // Flatten: [x1, y1, x2, y2, ...]
        });
      });
      
      // Prepare the payload (WPlace only uses fp, not t)
      const payload = {
        colors: colors,
        coords: coords,
        fp: capturedFingerprint
      };
      
      // Prepare headers - use the captured headers as a base
      const headers = {
        'Content-Type': 'text/plain;charset=UTF-8',
        'Origin': 'https://wplace.live',
        'Referer': 'https://wplace.live/',
        'x-pawtect-token': capturedPawtectToken,
      };
      
      // Add the x-pawtect-variant if we captured it
      if (capturedHeaders && capturedHeaders['x-pawtect-variant']) {
        headers['x-pawtect-variant'] = capturedHeaders['x-pawtect-variant'];
      }
      
      // Make the API request
      const response = await fetch(`https://backend.wplace.live/s0/pixel/${tileX}/${tileY}`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload),
        credentials: 'include' // Include cookies
      });
      
      if (response.ok) {
        const result = await response.json();
        return { success: true, painted: result.painted || totalPixels };
      } else {
        try {
          const errorData = await response.json();
          
          // Check response status
          if (response.status === 403) {
            return { success: false, painted: 0, error: 'auth', message: 'Auth tokens invalid or expired' };
          }
          
          return { success: false, painted: 0, error: 'server', message: `Server error: ${errorData.error || response.statusText}` };
        } catch (e) {
          const errorText = await response.text();
          return { success: false, painted: 0, error: 'unknown', message: `HTTP ${response.status}: ${errorText.substring(0, 100)}` };
        }
      }
      
    } catch (error) {
      return { success: false, painted: 0, error: 'network', message: error.message };
    }
  };

  // Tile URL detection
  const isTileUrl = url => {
    return typeof url === 'string' && url.includes('/s0/tiles/') && url.endsWith('.png');
  };

  // Tile handling function
  const handleTileResponse = async (url, responseBlob) => {
    try {
      const urlMatch = url.match(/\/s0\/tiles\/(\d+)\/(\d+)\.png/);
      if (!urlMatch) return;
      
      const [, tileX, tileY] = urlMatch.map(Number);
      const tileKey = `${tileX},${tileY}`;
      
      // Only update detected tiles when detect mode is enabled
      if (isDetectMode) {
        const existing = detectedTiles.get(tileKey);
        detectedTiles.set(tileKey, {
          x: tileX,
          y: tileY,
          imageBlob: responseBlob,
          lastSeen: Date.now(),
          enabled: existing?.enabled ?? true,
          totalSeen: (existing?.totalSeen || 0) + 1
        });
      }
      
      // Check if this tile has changes compared to saved version
      const savedTile = savedTiles.get(tileKey);
      if (savedTile?.savedImageBlob) {
        const hasChanges = await compareTileImages(responseBlob, savedTile.savedImageBlob);
        // Tile comparison complete
      }
      
      // Update UI only if detect mode is enabled
      if (isDetectMode) {
        panel.updateDetectedList();
        panel.updateTileCounter(detectedTiles.size, savedTiles.size);
      }
      panel.updateTileList();
      
    } catch (error) {
      // Silent error - tile processing failed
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

  // Combined fetch interception - handles both tile overlay AND token capture
  const origFetch = window.fetch;
  window.fetch = async function(input, init) {
    const url = (typeof input === 'string') ? input : (input && input.url) || '';
    
    // Capture tokens from pixel paint requests BEFORE sending
    if (typeof url === 'string' && url.includes('/s0/pixel/')) {
      try {
        // Capture headers (pawtect-token)
        if (init?.headers) {
          capturedHeaders = {...init.headers};
          if (init.headers['x-pawtect-token']) {
            capturedPawtectToken = init.headers['x-pawtect-token'];
          }
        }
        
        // Capture body tokens (fingerprint)
        if (init?.body) {
          try {
            const payload = JSON.parse(init.body);
            if (payload.fp) {
              capturedFingerprint = payload.fp;
            }
          } catch (e) {
            console.error('Failed to parse body:', e);
          }
        }
        
        // Check if we should auto-send batch (after capturing all tokens)
        // WPlace uses fp (fingerprint) and x-pawtect-token for authentication
        const shouldSendBatch = isWaitingForAuth && !!capturedFingerprint && !!capturedPawtectToken;
        
        if (shouldSendBatch) {
          isWaitingForAuth = false;
          panel.autoSelectBtn.textContent = '⏳ Processing...';
        }
        
        // Let the manual paint request complete first
        const response = await origFetch.apply(this, arguments);
        
        // After manual paint completes, send the batch
        if (shouldSendBatch) {
          setTimeout(async () => {
            await sendSingleBatch();
          }, 500);
        }
        
        return response;
      } catch (e) {
        console.error('Error capturing tokens:', e);
      }
    }
    
    const response = await origFetch.apply(this, arguments);
    
    // Handle tile interception for overlay
    if (isTileUrl(url)) {
      const clonedResponse = response.clone();
      const originalBlob = await clonedResponse.blob();
      await handleTileResponse(url, originalBlob);
      
      const urlMatch = url.match(/\/s0\/tiles\/(\d+)\/(\d+)\.png/);
      if (urlMatch) {
        const [, tileX, tileY] = urlMatch.map(Number);
        const modifiedBlob = await processTileForOverlay(originalBlob, tileX, tileY);
        if (modifiedBlob) {
          panel.updateAutoSelectBtn(getTotalDifferences());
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

  // WPlace color palette (from the HTML color buttons)
  const COLOR_PALETTE = {
    0: { r: 0, g: 0, b: 0, a: 0, name: 'Transparent' }, // Eraser
    1: { r: 0, g: 0, b: 0, a: 255, name: 'Black' },
    2: { r: 60, g: 60, b: 60, a: 255, name: 'Dark Gray' },
    3: { r: 120, g: 120, b: 120, a: 255, name: 'Gray' },
    4: { r: 210, g: 210, b: 210, a: 255, name: 'Light Gray' },
    5: { r: 255, g: 255, b: 255, a: 255, name: 'White' },
    6: { r: 96, g: 0, b: 24, a: 255, name: 'Deep Red' },
    7: { r: 237, g: 28, b: 36, a: 255, name: 'Red' },
    8: { r: 255, g: 127, b: 39, a: 255, name: 'Orange' },
    9: { r: 246, g: 170, b: 9, a: 255, name: 'Gold' },
    10: { r: 249, g: 221, b: 59, a: 255, name: 'Yellow' },
    11: { r: 255, g: 250, b: 188, a: 255, name: 'Light Yellow' },
    12: { r: 14, g: 185, b: 104, a: 255, name: 'Dark Green' },
    13: { r: 19, g: 230, b: 123, a: 255, name: 'Green' },
    14: { r: 135, g: 255, b: 94, a: 255, name: 'Light Green' },
    15: { r: 12, g: 129, b: 110, a: 255, name: 'Dark Teal' },
    16: { r: 16, g: 174, b: 166, a: 255, name: 'Teal' },
    17: { r: 19, g: 225, b: 190, a: 255, name: 'Light Teal' },
    18: { r: 40, g: 80, b: 158, a: 255, name: 'Dark Blue' },
    19: { r: 64, g: 147, b: 228, a: 255, name: 'Blue' },
    20: { r: 96, g: 247, b: 242, a: 255, name: 'Cyan' },
    21: { r: 107, g: 80, b: 246, a: 255, name: 'Indigo' },
    22: { r: 153, g: 177, b: 251, a: 255, name: 'Light Indigo' },
    23: { r: 120, g: 12, b: 153, a: 255, name: 'Dark Purple' },
    24: { r: 170, g: 56, b: 185, a: 255, name: 'Purple' },
    25: { r: 224, g: 159, b: 249, a: 255, name: 'Light Purple' },
    26: { r: 203, g: 0, b: 122, a: 255, name: 'Dark Pink' },
    27: { r: 236, g: 31, b: 128, a: 255, name: 'Pink' },
    28: { r: 243, g: 141, b: 169, a: 255, name: 'Light Pink' },
    29: { r: 104, g: 70, b: 52, a: 255, name: 'Dark Brown' },
    30: { r: 149, g: 104, b: 42, a: 255, name: 'Brown' },
    31: { r: 248, g: 178, b: 119, a: 255, name: 'Beige' },
    32: { r: 170, g: 170, b: 170, a: 255, name: 'Medium Gray' },
    33: { r: 165, g: 14, b: 30, a: 255, name: 'Dark Red' },
    34: { r: 250, g: 128, b: 114, a: 255, name: 'Light Red' },
    35: { r: 228, g: 92, b: 26, a: 255, name: 'Dark Orange' },
    36: { r: 214, g: 181, b: 148, a: 255, name: 'Light Tan' },
    37: { r: 156, g: 132, b: 49, a: 255, name: 'Dark Goldenrod' },
    38: { r: 197, g: 173, b: 49, a: 255, name: 'Goldenrod' },
    39: { r: 232, g: 212, b: 95, a: 255, name: 'Light Goldenrod' },
    40: { r: 74, g: 107, b: 58, a: 255, name: 'Dark Olive' },
    41: { r: 90, g: 148, b: 74, a: 255, name: 'Olive' },
    42: { r: 132, g: 197, b: 115, a: 255, name: 'Light Olive' },
    43: { r: 15, g: 121, b: 159, a: 255, name: 'Dark Cyan' },
    44: { r: 187, g: 250, b: 242, a: 255, name: 'Light Cyan' },
    45: { r: 125, g: 199, b: 255, a: 255, name: 'Light Blue' },
    46: { r: 77, g: 49, b: 184, a: 255, name: 'Dark Indigo' },
    47: { r: 74, g: 66, b: 132, a: 255, name: 'Dark Slate Blue' },
    48: { r: 122, g: 113, b: 196, a: 255, name: 'Slate Blue' },
    49: { r: 181, g: 174, b: 241, a: 255, name: 'Light Slate Blue' },
    50: { r: 219, g: 164, b: 99, a: 255, name: 'Light Brown' },
    51: { r: 209, g: 128, b: 81, a: 255, name: 'Dark Beige' },
    52: { r: 255, g: 197, b: 165, a: 255, name: 'Light Beige' },
    53: { r: 155, g: 82, b: 73, a: 255, name: 'Dark Peach' },
    54: { r: 209, g: 128, b: 120, a: 255, name: 'Peach' },
    55: { r: 250, g: 182, b: 164, a: 255, name: 'Light Peach' },
    56: { r: 123, g: 99, b: 82, a: 255, name: 'Dark Tan' },
    57: { r: 156, g: 132, b: 107, a: 255, name: 'Tan' },
    58: { r: 51, g: 57, b: 65, a: 255, name: 'Dark Slate' },
    59: { r: 109, g: 117, b: 141, a: 255, name: 'Slate' },
    60: { r: 179, g: 185, b: 209, a: 255, name: 'Light Slate' },
    61: { r: 109, g: 100, b: 63, a: 255, name: 'Dark Stone' },
    62: { r: 148, g: 140, b: 107, a: 255, name: 'Stone' },
    63: { r: 205, g: 197, b: 158, a: 255, name: 'Light Stone' }
  };
  
  // Build efficient color lookup map (O(1) instead of O(n) lookup)
  const colorLookupMap = new Map();
  Object.entries(COLOR_PALETTE).forEach(([id, color]) => {
    if (color.a === 255) {
      colorLookupMap.set(`${color.r},${color.g},${color.b}`, parseInt(id));
    }
  });
  
  // Find color ID by RGB values - now O(1) instead of O(64)
  const findColorIdByRGB = (r, g, b) => colorLookupMap.get(`${r},${g},${b}`) || null;
  
  const clearDifferencesForTile = (tileX, tileY) => {
    const tileKey = `${tileX},${tileY}`;
    pixelDifferences.forEach((pixels, colorId) => {
      const filtered = pixels.filter(p => `${p.tileX},${p.tileY}` !== tileKey);
      if (filtered.length > 0) {
        pixelDifferences.set(colorId, filtered);
      } else {
        pixelDifferences.delete(colorId);
      }
    });
  };
  
  // Process tile for overlay rendering (Blue Marble Gt method equivalent)
  const processTileForOverlay = async (originalBlob, tileX, tileY) => {
    const tileKey = `${tileX},${tileY}`;
    const savedTile = savedTiles.get(tileKey);
    
    // Clear old differences for this tile
    clearDifferencesForTile(tileX, tileY);
    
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
            
            // Calculate absolute pixel coordinates
            const absX = tileX * TILE_SIZE + x;
            const absY = tileY * TILE_SIZE + y;
            
            // Case 1: Pixel should be removed (exists in current but not in reference)
            if (currentA >= 64 && savedA < 64) {
              // Store for auto-select (color 0 = eraser/transparent)
              if (!pixelDifferences.has(0)) {
                pixelDifferences.set(0, []);
                console.log('🎨 Started tracking differences for eraser (removing pixels)');
              }
              pixelDifferences.get(0).push({ x: absX, y: absY, tileX, tileY });
              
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
              // Find color ID for this RGB
              const colorId = findColorIdByRGB(savedR, savedG, savedB);
              if (colorId !== null) {
                if (!pixelDifferences.has(colorId)) {
                  pixelDifferences.set(colorId, []);
                  console.log(`🎨 Started tracking differences for color ${colorId} (${COLOR_PALETTE[colorId]?.name})`);
                }
                pixelDifferences.get(colorId).push({ x: absX, y: absY, tileX, tileY });
              }
              
              // Show the reference color that should be added
              pixels[scaledIndex] = savedR;       // Show saved R (what should be added)
              pixels[scaledIndex + 1] = savedG;   // Show saved G (what should be added)
              pixels[scaledIndex + 2] = savedB;   // Show saved B (what should be added)
              pixels[scaledIndex + 3] = 255;      // Full opacity
            }
            // Case 3: Pixel should be changed (different colors, both visible)
            else if (savedA >= 64 && currentA >= 64 && (currentR !== savedR || currentG !== savedG || currentB !== savedB)) {
              // Find color ID for this RGB
              const colorId = findColorIdByRGB(savedR, savedG, savedB);
              if (colorId !== null) {
                if (!pixelDifferences.has(colorId)) {
                  pixelDifferences.set(colorId, []);
                  console.log(`🎨 Started tracking differences for color ${colorId} (${COLOR_PALETTE[colorId]?.name})`);
                }
                pixelDifferences.get(colorId).push({ x: absX, y: absY, tileX, tileY });
              }
              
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
      
      // Load saved tiles
      await loadTilesFromStorage(panel);
    } else {
      setTimeout(initUI, 100);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    initUI();
  }

  console.log('🎯 WPlace Tile Tracker v1.2.1');
})();
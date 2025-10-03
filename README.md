# WPlace Tile Tracker

Advanced tile monitoring and difference detection userscript for WPlace.live with Blue Marble-style overlay rendering, multi-area selection, and zoom editing capabilities.

## 🎯 Features

- **🔍 Real-time Tile Detection**: Automatically detects tiles as you browse the map
- **💾 Reference Tile Storage**: Save tiles as references with persistent localStorage
- **📐 Multi-area Selection**: Select multiple rectangular areas per tile for focused monitoring
- **🔧 Advanced Editor**: Zoom up to 400% with pan controls for pixel-perfect area selection
- **🎨 Visual Difference Overlay**: Blue Marble-style rendering shows exactly what needs to be fixed
- **⚡ Performance Optimized**: Only monitors selected areas instead of entire tiles

## 🚀 Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Click the raw script link: [Install WPlace Tile Tracker](https://github.com/ilyaNemkovich/wplace-tile-tracker/raw/main/WPlace%20tile%20tracker-1.0-fixed.user.js)
3. Click "Install" in Tampermonkey
4. Visit [WPlace.live](https://wplace.live) and the script will activate automatically

## 📖 How to Use

### Basic Workflow
1. **Start Detection**: Click "Start Detect" button and browse the map
2. **Save References**: Click the 💾 button on tiles you want to monitor  
3. **Edit Areas**: Use the ✏️ button to select specific rectangular areas
4. **Monitor Changes**: The script automatically highlights differences in your areas

### Tile Editor Controls
- **🔍+ / 🔍-**: Zoom in/out for precision (25% to 400%)
- **✋ Pan**: Toggle between area selection and image panning modes
- **Mouse Wheel**: Quick zoom in/out
- **Drag Selection**: Create rectangular areas when Pan mode is OFF
- **Drag Movement**: Move around zoomed image when Pan mode is ON

### Visual Indicators
- **Red Circles**: Pixels that should be removed (exist now but not in reference)
- **Colored Pixels**: Missing pixels or wrong colors that need to be added/fixed
- **📐×n**: Shows number of selected areas per tile in the UI
- **Color-coded Rectangles**: Each area gets a different color (blue, green, orange, etc.)

## 🛠️ Technical Details

- **Tile Interception**: Hooks into WPlace's tile loading using fetch API interception
- **Blue Marble Integration**: Uses same 3x scaling and OffscreenCanvas processing as Blue Marble
- **Storage**: Base64-encoded tile images stored in localStorage for offline reference
- **Performance**: Only processes pixels within selected rectangular areas
- **Compatibility**: Works alongside other WPlace userscripts

## 📝 Version History

### v1.0.0 (Current)
- ✅ Initial release with full feature set
- ✅ Multi-area selection with zoom editor
- ✅ Pan mode for navigating zoomed images
- ✅ Fixed-size editor window
- ✅ Blue Marble-style difference detection
- ✅ Persistent storage and area management

## 🤝 Contributing

Issues and pull requests are welcome! Please check the [issues page](https://github.com/ilyaNemkovich/wplace-tile-tracker/issues) for current bugs or feature requests.

## 📄 License

MIT License - see repository for details

## 🙏 Acknowledgments

- Inspired by Blue Marble's tile interception methodology
- Built for the WPlace.live collaborative pixel art community
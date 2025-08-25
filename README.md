# Shift Handover App

## Project Overview
- **Name**: Shift Handover Web Application
- **Goal**: Professional shift handover management for logistics operations
- **Features**: Multi-field sections, server sync, professional print reports, view-only sharing

## URLs
- **Production**: Deploy to your preferred platform (Netlify, Cloudflare Pages, etc.)
- **GitHub**: Ready for version control integration

## Data Architecture
- **Data Models**: 
  - Shift metadata (date, shift type, location, supervisors, notes)
  - Dynamic sections with multiple field types (textarea, text, checkbox, checklist, dropdown, table)
  - Server sync with conflict detection and autosave
- **Storage Services**: 
  - Local: localStorage for draft persistence
  - Server: Optional Cloudflare D1 database for multi-user sync
- **Data Flow**: 
  - Real-time local saving → Optional server sync → Professional report generation

## Features

### ✅ Currently Implemented
- **Multi-field sections**: 6 field types (textarea, text input, checkbox, checklist, dropdown, table)
- **Professional UI**: Compact, commercial-grade interface with proper spacing and typography
- **Real-time autosave**: Local persistence with sync indicators
- **Server synchronization**: Save/load handovers with conflict detection
- **Professional print reports**: Formatted A4 reports with headers, signatures, and proper styling
- **Quick Add templates**: Pre-configured section templates for common handover items
- **Search functionality**: Real-time search across all section content
- **View-only sharing**: Share read-only links for incoming supervisors
- **Recent handovers**: Server-backed list of recent saves
- **Export/Import**: JSON export for archival and backup

### 📋 Field Types Available
1. **Text Area**: Multi-line narrative text (incidents, notes)
2. **Text Input**: Single-line fields (equipment IDs, counts)
3. **Checkbox**: Yes/no questions (safety checks, confirmations)
4. **Checklist**: Dynamic task lists with add/remove items
5. **Dropdown**: Selectable options (status, conditions)
6. **Table**: Structured data with custom headers and rows

### 🖨️ Professional Print System
- **Report Generation**: Creates formatted A4 reports in new window
- **Professional Layout**: Headers, summary boxes, signature lines, footers
- **Field-Specific Rendering**: Each field type renders appropriately in print
- **Preview Mode**: See report before printing
- **PDF Export**: Use browser "Save as PDF" for digital archiving

## User Guide

### Basic Usage
1. **Fill Shift Meta**: Enter date, shift, location, supervisor details
2. **Add Sections**: Choose field type from dropdown, then "Add Section" or use Quick Add
3. **Edit Content**: Click into any field to edit; changes save automatically
4. **Reorder Sections**: Use up/down arrows on each section
5. **Save to Server**: Click "Save to Server" for team access (requires D1 setup)
6. **Print Report**: Use "Preview" to see format, then "Print Report" for professional output

### Advanced Features
- **Search**: Type in search box to filter sections by content
- **Share**: Copy share link for view-only access (`?id=XYZ&view=1`)
- **Recent**: Click "Recent" in sidebar to see and load previous handovers
- **Templates**: Use Quick Add dropdown for common section types
- **Conflict Handling**: App auto-resolves server conflicts by loading latest version

## Deployment

### Static Hosting (Recommended)
**Perfect for Netlify, Vercel, GitHub Pages**
1. Upload the `dist/` folder contents to your hosting platform
2. Ensure `_worker.js` is served properly
3. Configure redirects if needed for SPA routing

### Cloudflare Pages (Full Features)
**For server sync and D1 database**
1. Create Cloudflare Pages project
2. Set up D1 database: `wrangler d1 create webapp-production`
3. Update `wrangler.jsonc` with database ID
4. Deploy: `wrangler pages deploy dist`

### Local Development
```bash
npm install
npm run build
npm run dev  # or use PM2 with ecosystem.config.cjs
```

## Technical Stack
- **Framework**: Hono (TypeScript) for backend API
- **Frontend**: Vanilla JavaScript with modern DOM APIs
- **Styling**: Custom CSS with professional theme
- **Database**: Cloudflare D1 (SQLite-compatible)
- **Build**: Vite with Cloudflare Pages plugin
- **Icons**: Font Awesome via CDN
- **Typography**: Inter font via Google Fonts

## Configuration Files
- `wrangler.jsonc`: Cloudflare configuration
- `vite.config.ts`: Build configuration
- `ecosystem.config.cjs`: PM2 process management
- `package.json`: Dependencies and scripts

## API Endpoints
- `GET /api/hello`: Health check
- `GET /api/handovers/:id`: Load handover by ID
- `POST /api/handovers/:id`: Save/update handover
- `GET /api/recent-handovers`: List recent handovers

## Browser Support
- Modern browsers with ES6+ support
- Print functionality requires modern browser print APIs
- localStorage required for offline functionality

## License
Open source - customize for your organization's needs.

## Deployment Status
- **Platform**: Ready for static hosting or Cloudflare Pages
- **Status**: ✅ Production Ready
- **Last Updated**: 2025-01-XX
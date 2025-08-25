# Deployment Guide

## Quick Deploy to Netlify

### Option 1: Drag & Drop (Fastest)
1. Extract the ZIP file
2. Run `npm install && npm run build` 
3. Drag the `dist/` folder to Netlify's deploy area
4. Your app is live!

### Option 2: Git Integration
1. Push code to GitHub/GitLab
2. Connect repository to Netlify
3. Build settings:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Node version**: 18.x
4. Deploy automatically on each commit

## Features Available

### ✅ Works on All Platforms
- ✅ Professional UI and UX
- ✅ Multi-field sections (6 field types)
- ✅ Real-time autosave (localStorage)
- ✅ Professional print reports
- ✅ Search and filtering
- ✅ Export/Import JSON
- ✅ View-only sharing (local mode)

### 🔧 Requires Cloudflare Pages
- Server sync (save/load from database)
- Recent handovers list
- Multi-user collaboration
- Conflict detection

## Platform-Specific Notes

### Netlify
- Supports Cloudflare Workers via `_worker.js`
- API routes work via `/_worker.js` 
- All features should work including D1 database
- Uses `netlify.toml` configuration

### Vercel
- Similar to Netlify
- May need Edge Functions for full compatibility
- Static features work perfectly

### GitHub Pages / Static Hosting
- All local features work
- Server sync features disabled (no API backend)
- Perfect for single-user scenarios

## Environment Setup

### Local Development
```bash
npm install
npm run build
npm run dev
```

### Production Build
```bash
npm run build
# Upload dist/ folder contents
```

## Configuration

### For Static Hosting Only
No additional configuration needed - app works with localStorage only.

### For Full Features (with Database)
1. Set up Cloudflare account
2. Create D1 database: `wrangler d1 create webapp-production`
3. Update `wrangler.jsonc` with database ID
4. Deploy to Cloudflare Pages

## Troubleshooting

### Build Issues
- Ensure Node.js 18+ is installed
- Run `npm install` before building
- Check build output in `dist/` folder

### API Not Working
- Check `_worker.js` is being served correctly
- Verify redirects are configured (see `_redirects` file)
- Local features still work without API

### Print Issues
- Modern browser required
- Allow popups for print preview
- Use browser's built-in print dialog
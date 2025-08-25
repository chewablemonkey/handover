import { Hono } from 'hono'
import { renderer } from './renderer'

// Bindings type for D1
type Bindings = { DB: D1Database }

const app = new Hono<{ Bindings: Bindings }>()

app.use(renderer)

app.get('/api/hello', (c) => c.json({ message: 'Hello from Shift Handover App' }))

async function ensureSchema(db: D1Database) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS handovers (
      id TEXT PRIMARY KEY,
      date TEXT,
      shift TEXT,
      location TEXT,
      supervisor TEXT,
      incomingSupervisor TEXT,
      payload TEXT NOT NULL,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now')),
      updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_handovers_date ON handovers(date);
    CREATE INDEX IF NOT EXISTS idx_handovers_shift ON handovers(shift);
    CREATE INDEX IF NOT EXISTS idx_handovers_supervisor ON handovers(supervisor);
  `).run()
}

// Save to server (create/update by id) with simple conflict detection via updated_at
app.post('/api/handovers/:id', async (c) => {
  const id = c.req.param('id')
  const payload = await c.req.json()
  const ifUpdatedAt = c.req.header('x-if-updated-at') || ''
  const { date, shift, location, supervisor, incomingSupervisor } = payload.meta || {}

  await ensureSchema(c.env.DB)

  const existing = await c.env.DB.prepare('SELECT updated_at FROM handovers WHERE id = ?').bind(id).first<{ updated_at: string }>()
  if (existing && ifUpdatedAt && existing.updated_at !== ifUpdatedAt) {
    return c.json({ ok: false, conflict: true, id, updated_at: existing.updated_at }, 409)
  }

  const update = await c.env.DB.prepare(
    `UPDATE handovers
     SET date = ?, shift = ?, location = ?, supervisor = ?, incomingSupervisor = ?, payload = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%S','now')
     WHERE id = ?`
  ).bind(date || null, shift || null, location || null, supervisor || null, incomingSupervisor || null, JSON.stringify(payload), id).run()

  if ((update.meta?.changes ?? 0) === 0) {
    await c.env.DB.prepare(
      `INSERT INTO handovers (id, date, shift, location, supervisor, incomingSupervisor, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, date || null, shift || null, location || null, supervisor || null, incomingSupervisor || null, JSON.stringify(payload)).run()
  }

  const row = await c.env.DB.prepare('SELECT updated_at FROM handovers WHERE id = ?').bind(id).first<{ updated_at: string }>()
  return c.json({ ok: true, id, updated_at: row?.updated_at })
})

// Load from server by id
app.get('/api/handovers/:id', async (c) => {
  const id = c.req.param('id')
  await ensureSchema(c.env.DB)
  const row = await c.env.DB.prepare('SELECT payload, updated_at FROM handovers WHERE id = ?').bind(id).first<{ payload: string, updated_at: string }>()
  if (!row) return c.notFound()
  const data = JSON.parse(row.payload)
  data.serverUpdatedAt = row.updated_at
  return c.json(data)
})

app.get('/', (c) => {
  const url = new URL(c.req.url)
  const loadId = url.searchParams.get('id')
  const view = url.searchParams.get('view') || url.searchParams.get('mode')
  const mode = view === '1' || view === 'true' || view === 'view' ? 'view' : ''
  return c.render(
    <>
      <div class="app">
        <aside class="sidebar no-print">
          <div class="brand">
            <img src="/static/favicon.svg" width="24" height="24" alt="" />
            <div class="title">Shift Handover</div>
          </div>
          <nav class="nav">
            <div class="section">Workspace</div>
            <a href="#"><i class="fa fa-pen"></i><span>Editor</span></a>
            <a href="#" id="recentToggle"><i class="fa fa-clock"></i><span>Recent</span></a>
            <div id="recentList" class="badge" style="margin:6px 10px"></div>
            <a href="#"><i class="fa fa-folder"></i><span>Templates</span></a>
            <div class="section">Actions</div>
            <a id="saveServerBtn" href="#"><i class="fa fa-cloud-upload-alt"></i><span>Save to Server</span></a>
            <a id="loadServerBtn" href="#"><i class="fa fa-cloud-download-alt"></i><span>Load from Server</span></a>
            <a id="exportBtn" href="#"><i class="fa fa-file-export"></i><span>Export JSON</span></a>
            <a id="previewBtn" href="#"><i class="fa fa-eye"></i><span>Preview Report</span></a>
            <a id="printBtn" href="#"><i class="fa fa-print"></i><span>Print Report</span></a>
          </nav>
          <div class="badge" style="padding:8px 10px" id="serverIdBadge"></div>
        </aside>

        <main class="main">
          <div class="topbar no-print">
            <div class="controls">
              <button id="addSection" class="btn primary"><i class="fa fa-plus"></i> Add Section</button>
              <select id="sectionType" class="btn" style="min-width:120px">
                <option value="textarea">Text Area</option>
                <option value="text">Text Input</option>
                <option value="checkbox">Checkbox</option>
                <option value="checklist">Checklist</option>
                <option value="dropdown">Dropdown</option>
                <option value="table">Table</option>
              </select>
              <select id="quickTemplate" class="btn" style="min-width:160px">
                <option value="">Quick Add…</option>
                <option>Safety & Incidents</option>
                <option>Operational Status</option>
                <option>Staffing & Attendance</option>
                <option>Inbound</option>
                <option>Outbound</option>
                <option>Maintenance</option>
                <option>Customer Issues</option>
                <option>KPIs</option>
              </select>
              <button id="quickAddBtn" class="btn"><i class="fa fa-bolt"></i> Add</button>
              <input id="searchBox" class="btn" placeholder="Search sections..." style="min-width:220px" />
              <input id="importFile" type="file" accept="application/json" class="no-print" style="display:none" />
              <div class="spacer"></div>
              <span id="syncChip" class="badge">All changes saved</span>
              <button id="previewBtn" class="btn"><i class="fa fa-eye"></i> Preview</button>
              <button id="shareLinkBtn" class="btn"><i class="fa fa-link"></i> Share Link</button>
              <button id="copyIdBtn" class="btn"><i class="fa fa-copy"></i> Copy ID</button>
              <button id="clearBtn" class="btn ghost"><i class="fa fa-trash"></i></button>
            </div>
          </div>

          <div class="kpi no-print">
            <div class="tile">
              <div class="label">Date</div>
              <input id="meta-date" type="date" class="input" />
            </div>
            <div class="tile">
              <div class="label">Shift</div>
              <select id="meta-shift" class="input"><option>Day</option><option>Late</option><option>Night</option></select>
            </div>
            <div class="tile">
              <div class="label">Location</div>
              <input id="meta-location" type="text" class="input" placeholder="e.g., Exeter DC" />
            </div>
            <div class="tile">
              <div class="label">Supervisor</div>
              <input id="meta-supervisor" type="text" class="input" placeholder="Your name" />
            </div>
            <div class="tile">
              <div class="label">Incoming Supervisor</div>
              <input id="meta-incoming" type="text" class="input" placeholder="Next shift lead" />
            </div>
          </div>

          <div class="card">
            <h2>Overview Notes</h2>
            <textarea id="meta-notes" class="input" placeholder="High-level summary, KPIs, issues..."></textarea>
            <div id="unsyncedBanner" style="display:none;margin-top:16px">Unsynced changes — Save to Server</div>
            <div class="badge" id="saveStatus" style="margin-top:12px"></div>
          </div>

          <div class="section-card" style="margin-top:12px">
            <div class="section-toolbar no-print">
              <h2 class="section-title">Sections</h2>
            </div>
            <div id="sections" class="space-y-3"></div>
          </div>
        </main>
      </div>

      <div id="toastContainer" class="no-print" style="position:fixed;right:16px;bottom:16px;display:flex;flex-direction:column;gap:8px;z-index:50"></div>

      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" />
      <link rel="stylesheet" href="/static/styles.css" />
      <link rel="stylesheet" href="/static/print.css" media="print" />
      <script dangerouslySetInnerHTML={{ __html: `window.__LOAD_ID__ = ${JSON.stringify({ id: loadId ?? '', mode })}` }}></script>
      <script src="/static/app.js" defer></script>
    </>
  )
})

export default app

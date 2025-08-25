// Shift Handover App - Client-side logic
// Data model stored in localStorage under 'handoverDraft'

(function () {
  const STORAGE_KEY = 'handoverDraft';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function uid() {
    return Math.random().toString(36).slice(2, 9);
  }

  function toast(msg, type = 'info') {
    const wrap = document.createElement('div');
    wrap.className = `toast ${type}`;
    wrap.textContent = msg;
    const container = document.getElementById('toastContainer');
    container?.appendChild(wrap);
    setTimeout(() => wrap.remove(), 3000);
  }

  async function saveToServer() {
    try {
      const id = state.serverId || uid();
      const headers = { 'Content-Type': 'application/json' };
      if (state.serverUpdatedAt) headers['x-if-updated-at'] = state.serverUpdatedAt;
      const res = await fetch(`/api/handovers/${id}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(state)
      });
      if (res.status === 409) {
        const info = await res.json();
        toast('Conflict: data changed on server. Reloading…', 'error');
        const loadRes = await fetch(`/api/handovers/${id}`);
        if (loadRes.ok) {
          const data = await loadRes.json();
          state = data;
          state.serverId = id;
          markSynced();
          saveState();
          renderAll();
        }
        return;
      }
      if (!res.ok) throw new Error('Failed to save');
      const data = await res.json();
      state.serverId = data.id;
      state.serverUpdatedAt = data.updated_at || null;
      markSynced();
      saveState();
      renderSaveStatus();
      toast('Saved to server ✔', 'success');
    } catch (e) {
      toast('Save failed. ' + e.message, 'error');
    }
  }

  async function loadFromServer() {
    const id = prompt('Enter server ID to load:');
    if (!id) return;
    try {
      const res = await fetch(`/api/handovers/${id}`);
      if (res.status === 404) { toast('Not found', 'error'); return; }
      if (!res.ok) throw new Error('Failed to load');
      const data = await res.json();
      state = data;
      state.serverId = id;
      markSynced();
      saveState();
      renderAll();
      toast('Loaded handover ' + id, 'success');
    } catch (e) {
      toast('Load failed. ' + e.message, 'error');
    }
  }

  function todayISO() {
    const d = new Date();
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  let state = loadState() || defaultState();

  function defaultState() {
    return {
      meta: {
        date: todayISO(),
        shift: 'Day',
        location: '',
        supervisor: '',
        incomingSupervisor: '',
        notes: ''
      },
      sections: [
        { id: uid(), title: 'Safety & Incidents', type: 'textarea', content: '' },
        { id: uid(), title: 'Operational Status', type: 'textarea', content: '' },
        { id: uid(), title: 'Staffing & Attendance', type: 'textarea', content: '' }
      ],
      lastSavedAt: null
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn('Failed to parse saved draft', e);
      return null;
    }
  }

  function markUnsynced() {
    state.unsynced = true;
  }

  function markSynced() {
    state.unsynced = false;
  }

  function saveState() {
    state.lastSavedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderSaveStatus();
  }

  function clearState() {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    renderAll();
  }

  function renderSaveStatus() {
    const el = $('#saveStatus');
    if (el) el.textContent = state.lastSavedAt
      ? `Saved ${new Date(state.lastSavedAt).toLocaleString()}`
      : 'Not saved yet';

    const badge = $('#serverIdBadge');
    if (badge) badge.textContent = state.serverId ? `ID: ${state.serverId}` : '';

    const banner = $('#unsyncedBanner');
    if (banner) banner.style.display = state.unsynced ? '' : 'none';

    const syncChip = $('#syncChip');
    if (syncChip) {
      syncChip.textContent = state.unsynced ? 'Unsynced' : 'All changes saved';
      syncChip.className = state.unsynced ? 'badge unsynced' : 'badge';
    }
  }

  function renderMeta() {
    const dateEl = $('#meta-date');
    if (dateEl) dateEl.value = state.meta.date || '';
    
    const shiftEl = $('#meta-shift');
    if (shiftEl) shiftEl.value = state.meta.shift || 'Day';
    
    const locationEl = $('#meta-location');
    if (locationEl) locationEl.value = state.meta.location || '';
    
    const supervisorEl = $('#meta-supervisor');
    if (supervisorEl) supervisorEl.value = state.meta.supervisor || '';
    
    const incomingEl = $('#meta-incoming');
    if (incomingEl) incomingEl.value = state.meta.incomingSupervisor || '';
    
    const notesEl = $('#meta-notes');
    if (notesEl) notesEl.value = state.meta.notes || '';
  }

  function renderSections() {
    const container = $('#sections');
    const query = ($('#searchBox')?.value || '').toLowerCase();
    container.innerHTML = '';

    const list = query
      ? state.sections.filter(s => {
          const searchText = (s.title||'') + ' ' + (typeof s.content === 'string' ? s.content : JSON.stringify(s.content));
          return searchText.toLowerCase().includes(query);
        })
      : state.sections;

    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'badge';
      empty.textContent = 'No sections. Use Quick Add to start.';
      container.appendChild(empty);
      return;
    }

    list.forEach((section, index) => {
      const card = document.createElement('div');
      card.className = 'section-card';

      // Header row with title, type selector and actions
      const header = document.createElement('div');
      header.className = 'section-toolbar';

      const title = document.createElement('input');
      title.type = 'text';
      title.value = section.title;
      title.placeholder = 'Section title';
      title.className = 'input section-title';
      title.addEventListener('input', () => {
        section.title = title.value;
        markUnsynced();
        saveState();
      });

      const typeSelect = document.createElement('select');
      typeSelect.className = 'btn';
      typeSelect.style.minWidth = '120px';
      typeSelect.innerHTML = `
        <option value="textarea">Text Area</option>
        <option value="text">Text Input</option>
        <option value="checkbox">Checkbox</option>
        <option value="checklist">Checklist</option>
        <option value="dropdown">Dropdown</option>
        <option value="table">Table</option>
      `;
      typeSelect.value = section.type || 'textarea';
      typeSelect.addEventListener('change', () => {
        const oldType = section.type;
        section.type = typeSelect.value;
        // Convert content based on type change
        if (oldType !== section.type) {
          if (section.type === 'checklist') {
            section.content = typeof section.content === 'string' ? 
              section.content.split('\n').filter(l => l.trim()).map(l => ({ text: l.trim(), checked: false })) : [];
          } else if (section.type === 'table') {
            section.content = { headers: ['Item', 'Status'], rows: [] };
          } else if (section.type === 'dropdown') {
            section.content = { options: ['Option 1', 'Option 2'], selected: '' };
          } else if (section.type === 'checkbox') {
            section.content = { checked: false, label: typeof section.content === 'string' ? section.content : '' };
          } else {
            section.content = typeof section.content === 'object' ? JSON.stringify(section.content, null, 2) : section.content || '';
          }
        }
        markUnsynced();
        saveState();
        renderSections();
      });

      const actions = document.createElement('div');
      actions.className = 'controls';

      const upBtn = button('', 'fa-arrow-up', () => moveSection(index, -1));
      const downBtn = button('', 'fa-arrow-down', () => moveSection(index, 1));
      const delBtn = button('', 'fa-trash', () => deleteSection(section.id));

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(delBtn);

      header.appendChild(title);
      header.appendChild(typeSelect);
      header.appendChild(actions);

      // Ensure backward compatibility
      if (!section.type) section.type = 'textarea';
      
      // Content area based on type
      const contentArea = createContentArea(section, () => {
        markUnsynced();
        saveState();
      });

      card.appendChild(header);
      card.appendChild(contentArea);
      container.appendChild(card);
    });
  }

  function button(label, icon, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.innerHTML = icon
      ? `<i class="fa ${icon}"></i>${label ? '<span>' + label + '</span>' : ''}`
      : label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function createContentArea(section, onChange) {
    const container = document.createElement('div');
    
    switch (section.type) {
      case 'text':
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.className = 'input';
        textInput.value = section.content || '';
        textInput.placeholder = 'Enter text...';
        textInput.addEventListener('input', () => {
          section.content = textInput.value;
          onChange();
        });
        container.appendChild(textInput);
        break;

      case 'checkbox':
        const content = section.content || { checked: false, label: '' };
        const checkboxWrapper = document.createElement('div');
        checkboxWrapper.className = 'checkbox-wrapper';
        checkboxWrapper.style.display = 'flex';
        checkboxWrapper.style.alignItems = 'center';
        checkboxWrapper.style.gap = '8px';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = content.checked || false;
        checkbox.addEventListener('change', () => {
          section.content.checked = checkbox.checked;
          onChange();
        });
        
        const labelInput = document.createElement('input');
        labelInput.type = 'text';
        labelInput.className = 'input';
        labelInput.value = content.label || '';
        labelInput.placeholder = 'Checkbox label...';
        labelInput.addEventListener('input', () => {
          section.content.label = labelInput.value;
          onChange();
        });
        
        checkboxWrapper.appendChild(checkbox);
        checkboxWrapper.appendChild(labelInput);
        container.appendChild(checkboxWrapper);
        break;

      case 'checklist':
        const checklist = section.content || [];
        const checklistDiv = document.createElement('div');
        checklistDiv.className = 'checklist-container';
        
        const renderChecklist = () => {
          checklistDiv.innerHTML = '';
          checklist.forEach((item, idx) => {
            const itemDiv = document.createElement('div');
            itemDiv.style.display = 'flex';
            itemDiv.style.alignItems = 'center';
            itemDiv.style.gap = '8px';
            itemDiv.style.marginBottom = '6px';
            
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = item.checked || false;
            cb.addEventListener('change', () => {
              checklist[idx].checked = cb.checked;
              onChange();
            });
            
            const textInp = document.createElement('input');
            textInp.type = 'text';
            textInp.className = 'input';
            textInp.value = item.text || '';
            textInp.addEventListener('input', () => {
              checklist[idx].text = textInp.value;
              onChange();
            });
            
            const delBtn = button('', 'fa-times', () => {
              checklist.splice(idx, 1);
              onChange();
              renderChecklist();
            });
            delBtn.style.marginLeft = 'auto';
            
            itemDiv.appendChild(cb);
            itemDiv.appendChild(textInp);
            itemDiv.appendChild(delBtn);
            checklistDiv.appendChild(itemDiv);
          });
          
          const addBtn = button('Add Item', 'fa-plus', () => {
            checklist.push({ text: '', checked: false });
            onChange();
            renderChecklist();
          });
          addBtn.style.marginTop = '8px';
          checklistDiv.appendChild(addBtn);
        };
        renderChecklist();
        container.appendChild(checklistDiv);
        break;

      case 'dropdown':
        const dropdownData = section.content || { options: ['Option 1'], selected: '' };
        const dropdownDiv = document.createElement('div');
        
        const select = document.createElement('select');
        select.className = 'input';
        select.addEventListener('change', () => {
          dropdownData.selected = select.value;
          onChange();
        });
        
        const optionsDiv = document.createElement('div');
        optionsDiv.style.marginTop = '12px';
        
        const renderDropdown = () => {
          select.innerHTML = '<option value="">Select...</option>';
          dropdownData.options.forEach(opt => {
            const option = document.createElement('option');
            option.value = opt;
            option.textContent = opt;
            select.appendChild(option);
          });
          select.value = dropdownData.selected || '';
          
          optionsDiv.innerHTML = '<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">Options:</div>';
          dropdownData.options.forEach((opt, idx) => {
            const optDiv = document.createElement('div');
            optDiv.style.display = 'flex';
            optDiv.style.gap = '8px';
            optDiv.style.marginBottom = '4px';
            
            const optInput = document.createElement('input');
            optInput.type = 'text';
            optInput.className = 'input';
            optInput.value = opt;
            optInput.addEventListener('input', () => {
              dropdownData.options[idx] = optInput.value;
              onChange();
              renderDropdown();
            });
            
            const delBtn = button('', 'fa-times', () => {
              dropdownData.options.splice(idx, 1);
              onChange();
              renderDropdown();
            });
            
            optDiv.appendChild(optInput);
            optDiv.appendChild(delBtn);
            optionsDiv.appendChild(optDiv);
          });
          
          const addOptBtn = button('Add Option', 'fa-plus', () => {
            dropdownData.options.push('New Option');
            onChange();
            renderDropdown();
          });
          optionsDiv.appendChild(addOptBtn);
        };
        renderDropdown();
        
        dropdownDiv.appendChild(select);
        dropdownDiv.appendChild(optionsDiv);
        container.appendChild(dropdownDiv);
        break;

      case 'table':
        const tableData = section.content || { headers: ['Item', 'Status'], rows: [] };
        const tableDiv = document.createElement('div');
        
        const renderTable = () => {
          tableDiv.innerHTML = '';
          
          // Headers
          const headersDiv = document.createElement('div');
          headersDiv.style.display = 'grid';
          headersDiv.style.gridTemplateColumns = `repeat(${tableData.headers.length}, 1fr) auto`;
          headersDiv.style.gap = '8px';
          headersDiv.style.marginBottom = '8px';
          
          tableData.headers.forEach((header, idx) => {
            const headerInput = document.createElement('input');
            headerInput.type = 'text';
            headerInput.className = 'input';
            headerInput.value = header;
            headerInput.placeholder = 'Header';
            headerInput.addEventListener('input', () => {
              tableData.headers[idx] = headerInput.value;
              onChange();
            });
            headersDiv.appendChild(headerInput);
          });
          
          const addColBtn = button('', 'fa-plus', () => {
            tableData.headers.push('New Column');
            tableData.rows.forEach(row => row.push(''));
            onChange();
            renderTable();
          });
          headersDiv.appendChild(addColBtn);
          tableDiv.appendChild(headersDiv);
          
          // Rows
          tableData.rows.forEach((row, rowIdx) => {
            const rowDiv = document.createElement('div');
            rowDiv.style.display = 'grid';
            rowDiv.style.gridTemplateColumns = `repeat(${tableData.headers.length}, 1fr) auto`;
            rowDiv.style.gap = '8px';
            rowDiv.style.marginBottom = '4px';
            
            row.forEach((cell, cellIdx) => {
              const cellInput = document.createElement('input');
              cellInput.type = 'text';
              cellInput.className = 'input';
              cellInput.value = cell;
              cellInput.addEventListener('input', () => {
                tableData.rows[rowIdx][cellIdx] = cellInput.value;
                onChange();
              });
              rowDiv.appendChild(cellInput);
            });
            
            const delRowBtn = button('', 'fa-times', () => {
              tableData.rows.splice(rowIdx, 1);
              onChange();
              renderTable();
            });
            rowDiv.appendChild(delRowBtn);
            tableDiv.appendChild(rowDiv);
          });
          
          // Add row button
          const addRowBtn = button('Add Row', 'fa-plus', () => {
            tableData.rows.push(new Array(tableData.headers.length).fill(''));
            onChange();
            renderTable();
          });
          addRowBtn.style.marginTop = '8px';
          tableDiv.appendChild(addRowBtn);
        };
        renderTable();
        container.appendChild(tableDiv);
        break;

      default: // textarea
        const textarea = document.createElement('textarea');
        textarea.value = typeof section.content === 'string' ? section.content : '';
        textarea.placeholder = 'Details, bullet points, notes...';
        textarea.className = 'section-textarea';
        textarea.addEventListener('input', () => {
          section.content = textarea.value;
          onChange();
        });
        container.appendChild(textarea);
        break;
    }
    
    return container;
  }

  function addSection(type = 'textarea') {
    const section = { 
      id: uid(), 
      title: 'New Section', 
      type: type,
      content: type === 'checklist' ? [] : type === 'table' ? { headers: ['Item', 'Status'], rows: [] } : type === 'dropdown' ? { options: ['Option 1', 'Option 2'], selected: '' } : ''
    };
    state.sections.push(section);
    markUnsynced();
    saveState();
    renderSections();
  }

  function deleteSection(id) {
    if (!confirm('Delete this section?')) return;
    state.sections = state.sections.filter((s) => s.id !== id);
    markUnsynced();
    saveState();
    renderSections();
  }

  function moveSection(index, delta) {
    const newIndex = index + delta;
    if (newIndex < 0 || newIndex >= state.sections.length) return;
    const [item] = state.sections.splice(index, 1);
    state.sections.splice(newIndex, 0, item);
    markUnsynced();
    saveState();
    renderSections();
  }

  function generatePrintReport() {
    // Create print-optimized HTML structure
    const printContent = document.createElement('div');
    printContent.className = 'print-report';
    
    // Header
    const header = document.createElement('div');
    header.className = 'print-header';
    header.innerHTML = `
      <h1>Shift Handover Report</h1>
      <div class="meta-line"><strong>Date:</strong> ${state.meta.date || 'Not specified'}</div>
      <div class="meta-line"><strong>Shift:</strong> ${state.meta.shift || 'Not specified'} | <strong>Location:</strong> ${state.meta.location || 'Not specified'}</div>
      <div class="meta-line"><strong>Outgoing Supervisor:</strong> ${state.meta.supervisor || 'Not specified'} | <strong>Incoming Supervisor:</strong> ${state.meta.incomingSupervisor || 'Not specified'}</div>
    `;
    
    // Summary box with key info
    const summary = document.createElement('div');
    summary.className = 'print-summary';
    summary.innerHTML = `
      <h2>Shift Summary</h2>
      <div class="print-summary-grid">
        <div class="print-summary-row">
          <div class="print-summary-cell print-summary-label">Date</div>
          <div class="print-summary-cell print-summary-value">${state.meta.date || '___________'}</div>
          <div class="print-summary-cell print-summary-label">Shift</div>
          <div class="print-summary-cell print-summary-value">${state.meta.shift || '___________'}</div>
        </div>
        <div class="print-summary-row">
          <div class="print-summary-cell print-summary-label">Location</div>
          <div class="print-summary-cell print-summary-value">${state.meta.location || '___________'}</div>
          <div class="print-summary-cell print-summary-label">Report Time</div>
          <div class="print-summary-cell print-summary-value">${new Date().toLocaleString()}</div>
        </div>
      </div>
    `;
    
    // Overview notes
    if (state.meta.notes) {
      const overview = document.createElement('div');
      overview.className = 'print-overview';
      overview.innerHTML = `
        <h2>Overview Notes</h2>
        <div class="print-overview-content">${state.meta.notes}</div>
      `;
      printContent.appendChild(overview);
    }
    
    // Sections
    state.sections.forEach(section => {
      if (!section.title && !section.content) return; // Skip empty sections
      
      const sectionDiv = document.createElement('div');
      sectionDiv.className = 'print-section';
      
      const titleDiv = document.createElement('div');
      titleDiv.className = 'print-section-title';
      titleDiv.textContent = section.title || 'Untitled Section';
      
      const contentDiv = document.createElement('div');
      contentDiv.className = 'print-section-content';
      
      // Render content based on type
      switch (section.type) {
        case 'text':
          contentDiv.innerHTML = `<div class="print-text">${section.content || ''}</div>`;
          break;
          
        case 'checkbox':
          const content = section.content || {};
          contentDiv.innerHTML = `
            <div class="print-checkbox-wrapper">
              <span class="print-checkbox ${content.checked ? 'checked' : ''}"></span>
              <span class="print-checkbox-label">${content.label || 'Checkbox'}</span>
            </div>
          `;
          break;
          
        case 'checklist':
          const checklist = section.content || [];
          const checklistHtml = checklist.map(item => `
            <div class="print-checklist-item">
              <span class="print-checkbox ${item.checked ? 'checked' : ''}"></span>
              <span class="print-checkbox-label">${item.text || ''}</span>
            </div>
          `).join('');
          contentDiv.innerHTML = `<div class="print-checklist">${checklistHtml}</div>`;
          break;
          
        case 'dropdown':
          const dropdownData = section.content || {};
          contentDiv.innerHTML = `
            <div>Selected: <span class="print-dropdown">${dropdownData.selected || 'None selected'}</span></div>
            <div style="margin-top:6pt;font-size:10pt;color:#666;">Options: ${(dropdownData.options || []).join(', ')}</div>
          `;
          break;
          
        case 'table':
          const tableData = section.content || {};
          if (tableData.headers && tableData.rows) {
            let tableHtml = '<table class="print-table"><thead><tr>';
            tableData.headers.forEach(header => {
              tableHtml += `<th>${header || ''}</th>`;
            });
            tableHtml += '</tr></thead><tbody>';
            tableData.rows.forEach(row => {
              tableHtml += '<tr>';
              row.forEach(cell => {
                tableHtml += `<td>${cell || ''}</td>`;
              });
              tableHtml += '</tr>';
            });
            tableHtml += '</tbody></table>';
            contentDiv.innerHTML = tableHtml;
          }
          break;
          
        default: // textarea
          contentDiv.innerHTML = `<div class="print-textarea">${section.content || ''}</div>`;
          break;
      }
      
      sectionDiv.appendChild(titleDiv);
      sectionDiv.appendChild(contentDiv);
      printContent.appendChild(sectionDiv);
    });
    
    // Signatures section
    const signatures = document.createElement('div');
    signatures.className = 'print-signatures';
    signatures.innerHTML = `
      <h3>Signatures</h3>
      <div class="print-signature-grid">
        <div class="print-signature-row">
          <div class="print-signature-cell">
            <div class="print-signature-line"></div>
            <div class="print-signature-label">Outgoing Supervisor: ${state.meta.supervisor || ''}</div>
          </div>
          <div class="print-signature-cell">
            <div class="print-signature-line"></div>
            <div class="print-signature-label">Incoming Supervisor: ${state.meta.incomingSupervisor || ''}</div>
          </div>
        </div>
        <div class="print-signature-row">
          <div class="print-signature-cell">
            <div class="print-signature-line"></div>
            <div class="print-signature-label">Date: ___________</div>
          </div>
          <div class="print-signature-cell">
            <div class="print-signature-line"></div>
            <div class="print-signature-label">Date: ___________</div>
          </div>
        </div>
      </div>
    `;
    
    // Footer
    const footer = document.createElement('div');
    footer.className = 'print-footer';
    footer.innerHTML = `
      Generated on ${new Date().toLocaleString()} | 
      Report ID: ${state.serverId || 'Local Draft'} | 
      Confidential - For Internal Use Only
    `;
    
    printContent.appendChild(header);
    printContent.appendChild(summary);
    printContent.appendChild(signatures);
    printContent.appendChild(footer);
    
    return printContent;
  }

  function onPrint() {
    // Create a new window for the print report
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    const printContent = generatePrintReport();
    
    // Set up the print document
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${state.meta.date || 'Shift'} - ${state.meta.shift || ''} Handover Report</title>
          <link rel="stylesheet" href="/static/print.css">
          <style>
            body { margin: 0; padding: 20px; }
          </style>
        </head>
        <body>
          ${printContent.outerHTML}
        </body>
      </html>
    `);
    
    printWindow.document.close();
    
    // Wait for styles to load then print
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    };
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `handover_${state.meta.date}_${state.meta.shift}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result.toString());
        if (!data.meta || !Array.isArray(data.sections)) throw new Error('Invalid handover file');
        state = data;
        saveState();
        renderAll();
      } catch (e) {
        alert('Failed to import file. Ensure it is a valid handover JSON.');
      }
    };
    reader.readAsText(file);
  }

  function bindEvents() {
    $('#addSection').addEventListener('click', () => {
      const type = $('#sectionType')?.value || 'textarea';
      addSection(type);
    });
    $('#quickAddBtn').addEventListener('click', () => {
      const v = $('#quickTemplate').value;
      const type = $('#sectionType')?.value || 'textarea';
      if (!v) return;
      const section = { id: uid(), title: v, type: type, content: type === 'checklist' ? [] : type === 'table' ? { headers: ['Item', 'Status'], rows: [] } : type === 'dropdown' ? { options: ['Option 1', 'Option 2'], selected: '' } : type === 'checkbox' ? { checked: false, label: '' } : '' };
      state.sections.push(section);
      markUnsynced();
      saveState();
      renderSections();
      $('#quickTemplate').value = '';
    });
    $('#printBtn').addEventListener('click', onPrint);
    $('#previewBtn')?.addEventListener('click', () => {
      const printContent = generatePrintReport();
      const previewWindow = window.open('', '_blank', 'width=800,height=800,scrollbars=yes');
      previewWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Preview - ${state.meta.date || 'Shift'} Handover Report</title>
            <link rel="stylesheet" href="/static/print.css">
            <style>
              body { 
                margin: 20px; 
                padding: 20px; 
                background: white; 
                box-shadow: 0 0 10px rgba(0,0,0,0.1);
              }
              .preview-header {
                background: #f0f0f0;
                padding: 10px;
                margin: -20px -20px 20px -20px;
                border-bottom: 1px solid #ccc;
                font-family: Arial, sans-serif;
                font-size: 14px;
              }
            </style>
          </head>
          <body>
            <div class="preview-header">
              📄 Print Preview - Click your browser's print button to print this report
            </div>
            ${printContent.outerHTML}
          </body>
        </html>
      `);
      previewWindow.document.close();
    });
    $('#clearBtn').addEventListener('click', () => {
      if (confirm('Clear current draft? This cannot be undone.')) clearState();
    });
    $('#exportBtn').addEventListener('click', exportJSON);
    $('#searchBox')?.addEventListener('input', () => renderSections());

    // Theme toggle (dark/light)
    $('#themeToggleBtn')?.addEventListener('click', () => {
      const root = document.documentElement;
      const dark = root.dataset.theme !== 'light';
      if (dark) {
        root.dataset.theme = 'light';
        document.body.style.background = '#f8fafc';
      } else {
        root.dataset.theme = 'dark';
        document.body.style.background = '';
      }
    });
    $('#importFile')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) importJSON(file);
      e.target.value = '';
    });
    $('#saveServerBtn')?.addEventListener('click', saveToServer);
    $('#loadServerBtn')?.addEventListener('click', loadFromServer);
    $('#recentToggle')?.addEventListener('click', async () => {
      const box = $('#recentList');
      if (!box) return;
      if (box.dataset.open === '1') { box.dataset.open = '0'; box.innerHTML = ''; return; }
      try {
        const res = await fetch('/api/recent-handovers?limit=12');
        const list = res.ok ? await res.json() : [];
        box.dataset.open = '1';
        if (!list.length) { box.innerHTML = '<div>No recent</div>'; return; }
        box.innerHTML = list.map(x => `<div style="padding:6px 0"><a href="/?id=${x.id}" style="color:inherit;text-decoration:none"><strong>${x.date || '—'}</strong> · ${x.shift || ''} · ${x.location || ''}<br/><span style="color:#9aa4b2">${x.supervisor || ''}</span></a></div>`).join('');
      } catch { box.innerHTML = '<div>Error loading</div>'; }
    });
    $('#copyIdBtn')?.addEventListener('click', async () => {
      if (!state.serverId) { toast('No server ID yet'); return; }
      await navigator.clipboard.writeText(state.serverId);
      toast('Copied server ID');
    });
    $('#shareLinkBtn').addEventListener('click', async () => {
      if (!state.serverId) { toast('Save to server first'); return; }
      const url = `${location.origin}/?id=${encodeURIComponent(state.serverId)}`;
      await navigator.clipboard.writeText(url);
      toast('Copied share link');
    });

    // Meta input bindings
    $('#meta-date').addEventListener('change', (e) => {
      state.meta.date = e.target.value; markUnsynced(); saveState();
    });
    $('#meta-shift').addEventListener('change', (e) => {
      state.meta.shift = e.target.value; markUnsynced(); saveState();
    });
    $('#meta-location').addEventListener('input', (e) => {
      state.meta.location = e.target.value; markUnsynced(); saveState();
    });
    $('#meta-supervisor').addEventListener('input', (e) => {
      state.meta.supervisor = e.target.value; markUnsynced(); saveState();
    });
    $('#meta-incoming').addEventListener('input', (e) => {
      state.meta.incomingSupervisor = e.target.value; markUnsynced(); saveState();
    });
    $('#meta-notes').addEventListener('input', (e) => {
      state.meta.notes = e.target.value; markUnsynced(); saveState();
    });
  }

  function renderAll() {
    renderMeta();
    renderSections();
    renderSaveStatus();
  }

  // Initialize when DOM ready
  document.addEventListener('DOMContentLoaded', async () => {
    // Auto-load from server if id provided in URL
    const loadId = window.__LOAD_ID__?.id;
    const viewMode = window.__LOAD_ID__?.mode === 'view';
    if (loadId) {
      try {
        const res = await fetch(`/api/handovers/${loadId}`);
        if (res.ok) {
          const data = await res.json();
          state = data;
          state.serverId = loadId;
          markSynced();
          saveState();
        }
      } catch {}
    }

    renderAll();
    bindEvents();

    if (viewMode) {
      // Disable editing in view-only mode
      $$('.btn, input, textarea, select').forEach((el) => {
        if (el.id === 'loadServerBtn' || el.id === 'shareLinkBtn' || el.id === 'copyIdBtn' || el.id === 'printBtn') return;
        el.disabled = true;
      });
      toast('View-only mode', 'info');
    }

    // Auto-save to server every 60s when unsynced and we have a serverId
    setInterval(() => {
      if (state.unsynced) saveToServer();
    }, 60000);
  });
})();

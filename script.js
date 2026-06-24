(() => {
  'use strict';

  const STORAGE_KEY = 'expense_tracker_v1';

  const currencySelect = document.getElementById('currency');
  const clearAllBtn = document.getElementById('clearAll');

  const typeFilter = document.getElementById('typeFilter');
  const categoryFilter = document.getElementById('categoryFilter');
  const searchInput = document.getElementById('search');

  const balanceValue = document.getElementById('balanceValue');
  const incomeValue = document.getElementById('incomeValue');
  const expenseValue = document.getElementById('expenseValue');
  const txCount = document.getElementById('txCount');
  const monthValue = document.getElementById('monthValue');

  const txForm = document.getElementById('txForm');
  const txIdEl = document.getElementById('txId');
  const amountEl = document.getElementById('amount');
  const txTypeEl = document.getElementById('txType');
  const categoryEl = document.getElementById('category');
  const dateEl = document.getElementById('date');
  const notesEl = document.getElementById('notes');

  const submitBtn = document.getElementById('submitBtn');
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  const editModeLabel = document.getElementById('editModeLabel');

  const txBody = document.getElementById('txBody');
  const emptyState = document.getElementById('emptyState');

  const confirmModal = document.getElementById('confirmModal');
  const confirmYes = document.getElementById('confirmYes');
  const confirmBody = document.getElementById('confirmBody');
  const confirmTitle = document.getElementById('confirmTitle');

  const todayPill = document.getElementById('todayPill');

  const state = {
    currency: 'INR',
    transactions: [],
    pendingDeleteId: null
  };

  const currencyOptions = [
    { code: 'INR', symbol: '₹', label: 'INR (₹)', locale: 'en-IN' },
    { code: 'USD', symbol: '$', label: 'USD ($)', locale: 'en-US' },
    { code: 'EUR', symbol: '€', label: 'EUR (€)', locale: 'de-DE' },
    { code: 'GBP', symbol: '£', label: 'GBP (£)', locale: 'en-GB' },
    { code: 'JPY', symbol: '¥', label: 'JPY (¥)', locale: 'ja-JP' },
    { code: 'CAD', symbol: '$', label: 'CAD ($)', locale: 'en-CA' },
    { code: 'AUD', symbol: '$', label: 'AUD ($)', locale: 'en-AU' },
    { code: 'SGD', symbol: '$', label: 'SGD ($)', locale: 'en-SG' },
    { code: 'AED', symbol: 'د.إ', label: 'AED (د.إ)', locale: 'ar-AE' },
    { code: 'BRL', symbol: 'R$', label: 'BRL (R$)', locale: 'pt-BR' }
  ];

  function uid() {
    return Math.random().toString(16).slice(2) + Date.now().toString(16);
  }

  function getTodayISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.currency) state.currency = parsed.currency;
        if (Array.isArray(parsed.transactions)) state.transactions = parsed.transactions;
      }
    } catch (_) {
      // ignore
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      currency: state.currency,
      transactions: state.transactions
    }));
  }

  function currencyMeta(code) {
    return currencyOptions.find((c) => c.code === code) || currencyOptions[0];
  }

  function formatMoney(value) {
    const meta = currencyMeta(state.currency);
    try {
      return new Intl.NumberFormat(meta.locale, {
        style: 'currency',
        currency: meta.code,
        maximumFractionDigits: 2
      }).format(value);
    } catch (_) {
      // Fallback to simple format
      return `${meta.symbol}${value.toFixed(2)}`;
    }
  }

  function normalizeCategory(s) {
    return String(s || '').trim();
  }

  function getFilteredTransactions() {
    const typeVal = typeFilter.value;
    const categoryVal = categoryFilter.value;
    const q = String(searchInput.value || '').trim().toLowerCase();

    let list = state.transactions;

    if (typeVal !== 'all') {
      list = list.filter((t) => t.type === typeVal);
    }

    if (categoryVal !== 'all') {
      list = list.filter((t) => t.category === categoryVal);
    }

    if (q) {
      list = list.filter((t) => {
        const hay = `${t.category} ${t.notes || ''}`.toLowerCase();
        return hay.includes(q);
      });
    }

    // newest first
    list = list.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);

    return list;
  }

  function computeTotals(list) {
    let income = 0;
    let expense = 0;
    for (const t of list) {
      const amt = Number(t.amount) || 0;
      if (t.type === 'income') income += amt;
      else expense += amt;
    }
    return { income, expense, balance: income - expense };
  }

  function renderCategoryOptions() {
    const categories = Array.from(new Set(state.transactions.map((t) => t.category).filter(Boolean)));
    categories.sort((a, b) => a.localeCompare(b));

    const prev = categoryFilter.value;
    categoryFilter.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'All';
    categoryFilter.appendChild(allOpt);

    for (const c of categories) {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      categoryFilter.appendChild(opt);
    }

    // restore selection if possible
    if (categories.includes(prev)) categoryFilter.value = prev;
  }

  function renderSummary() {
    // Summary based on filters? Premium feel: keep it based on ALL transactions (not filtered)
    const totals = computeTotals(state.transactions);

    balanceValue.textContent = formatMoney(totals.balance);
    incomeValue.textContent = formatMoney(totals.income);
    expenseValue.textContent = formatMoney(totals.expense);
    txCount.textContent = String(state.transactions.length);

    const now = new Date();
    const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthList = state.transactions.filter((t) => (t.date || '').startsWith(monthStr));
    const monthTotals = computeTotals(monthList);
    monthValue.textContent = formatMoney(monthTotals.income - monthTotals.expense);
  }

  function renderTransactions() {
    const list = getFilteredTransactions();
    txBody.innerHTML = '';

    if (list.length === 0) {
      emptyState.style.display = 'block';
    } else {
      emptyState.style.display = 'none';
    }

    const typeLabel = (t) => t === 'income' ? 'Income' : 'Expense';

    for (const t of list) {
      const tr = document.createElement('tr');

      const type = t.type === 'income' ? 'income' : 'expense';
      const signedAmount = type === 'income' ? t.amount : -Number(t.amount);

      tr.innerHTML = `
        <td>${escapeHtml(t.date || '')}</td>
        <td><span class="type-pill type-pill--${type}">${typeLabel(t.type)}</span></td>
        <td>${escapeHtml(t.category || '')}</td>
        <td>${escapeHtml(t.notes || '')}</td>
        <td class="t-right">${formatMoney(signedAmount)}</td>
        <td class="t-right">
          <div class="row-actions">
            <button class="action-btn action-btn--edit" data-action="edit" data-id="${t.id}" aria-label="Edit">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 20h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
            <button class="action-btn action-btn--del" data-action="del" data-id="${t.id}" aria-label="Delete">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M3 6h18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M8 6V4h8v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M6 6l1 16h10l1-16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M10 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M14 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
        </td>
      `;
      txBody.appendChild(tr);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function setEditMode(isEditing) {
    if (isEditing) {
      submitBtn.textContent = 'Save';
      cancelEditBtn.style.display = 'inline-flex';
      editModeLabel.style.display = 'inline';
      editModeLabel.textContent = 'Editing';
    } else {
      submitBtn.textContent = 'Add';
      cancelEditBtn.style.display = 'none';
      editModeLabel.style.display = 'none';
      editModeLabel.textContent = '';
    }
  }

  function resetForm() {
    txForm.reset();
    txIdEl.value = '';
    txTypeEl.value = 'expense';
    dateEl.value = getTodayISO();
    notesEl.value = '';
  }

  function startEdit(tx) {
    txIdEl.value = tx.id;
    amountEl.value = tx.amount;
    txTypeEl.value = tx.type;
    categoryEl.value = tx.category;
    dateEl.value = tx.date;
    notesEl.value = tx.notes || '';

    setEditMode(true);
    amountEl.focus();

    document.getElementById('formTitle').textContent = 'Edit Transaction';
  }

  function endEdit() {
    resetForm();
    setEditMode(false);
    document.getElementById('formTitle').textContent = 'Add Transaction';
  }

  function openConfirm({ title, body, onConfirm, importMode }) {
    confirmTitle.textContent = title;
    confirmBody.textContent = body;
    confirmModal.dataset.onConfirm = 'true';

    // store callback in memory
    confirmModal._onConfirm = onConfirm;
    confirmModal.setAttribute('data-open', 'true');

    // Show/hide Replace All button for import mode
    const confirmReplace = document.getElementById('confirmReplace');
    if (importMode) {
      confirmReplace.style.display = 'inline-flex';
      confirmYes.textContent = 'Merge';
    } else {
      confirmReplace.style.display = 'none';
      confirmYes.textContent = 'Confirm';
    }
  }

  function closeConfirm() {
    confirmModal.removeAttribute('data-open');
    confirmModal._onConfirm = null;
  }

  function handleDelete(id) {
    const tx = state.transactions.find((t) => t.id === id);
    openConfirm({
      title: 'Delete transaction',
      body: tx ? `Delete ${tx.type === 'income' ? 'income' : 'expense'} for ${tx.category}?` : 'Delete this transaction?',
      onConfirm: () => {
        state.transactions = state.transactions.filter((t) => t.id !== id);
        saveState();
        renderCategoryOptions();
        renderSummary();
        renderTransactions();
        closeConfirm();
      }
    });
  }

  function sortCategoriesUnique() {
    renderCategoryOptions();
  }

  // Events
  currencySelect.addEventListener('change', () => {
    state.currency = currencySelect.value;
    saveState();
    renderSummary();
    renderTransactions();
  });

  clearAllBtn.addEventListener('click', () => {
    openConfirm({
      title: 'Clear all data',
      body: 'This will remove all transactions stored in your browser.',
      onConfirm: () => {
        state.transactions = [];
        saveState();
        renderCategoryOptions();
        renderSummary();
        renderTransactions();
        endEdit();
        closeConfirm();
      }
    });
  });

  typeFilter.addEventListener('change', () => renderTransactions());
  categoryFilter.addEventListener('change', () => renderTransactions());
  searchInput.addEventListener('input', () => renderTransactions());

  cancelEditBtn.addEventListener('click', () => endEdit());

  txForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const amount = Number(amountEl.value);
    const txType = txTypeEl.value;
    const category = normalizeCategory(categoryEl.value);
    const date = dateEl.value;
    const notes = String(notesEl.value || '').trim();

    if (!Number.isFinite(amount) || amount <= 0) return;
    if (!category) return;

    if (txIdEl.value) {
      const id = txIdEl.value;
      const idx = state.transactions.findIndex((t) => t.id === id);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          amount,
          type: txType,
          category,
          date,
          notes,
          updatedAt: Date.now()
        };
      }
    } else {
      state.transactions.push({
        id: uid(),
        amount,
        type: txType,
        category,
        date,
        notes,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }

    saveState();
    sortCategoriesUnique();
    renderSummary();
    renderTransactions();
    endEdit();
  });

  txBody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!id) return;

    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) return;

    if (action === 'edit') {
      startEdit(tx);
    } else if (action === 'del') {
      handleDelete(id);
    }
  });

  confirmModal.addEventListener('click', (e) => {
    const target = e.target;
    const closeEl = target && target.closest && target.closest('[data-close="true"]');
    if (closeEl) {
      closeConfirm();
    }
  });

  confirmYes.addEventListener('click', () => {
    const cb = confirmModal._onConfirm;
    if (typeof cb === 'function') cb();
  });

  const confirmReplace = document.getElementById('confirmReplace');
  confirmReplace.addEventListener('click', () => {
    const importedTransactions = confirmModal._importedTransactions;
    if (importedTransactions) {
      // Replace all
      state.transactions = importedTransactions;
      saveState();
      renderCategoryOptions();
      renderSummary();
      renderTransactions();
      closeConfirm();
      alert(`Successfully imported ${importedTransactions.length} transactions (replaced all data)!`);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeConfirm();
  });

  function initCurrencyDropdown() {
    currencySelect.innerHTML = '';
    for (const c of currencyOptions) {
      const opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.label;
      currencySelect.appendChild(opt);
    }
    if (currencyOptions.some((c) => c.code === state.currency)) {
      currencySelect.value = state.currency;
    } else {
      state.currency = 'INR';
      currencySelect.value = 'INR';
    }
  }

  // Export/Import functionality
  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const fileInput = document.getElementById('fileInput');

  if (!exportBtn) console.error('exportBtn not found');
  if (!importBtn) console.error('importBtn not found');
  if (!fileInput) console.error('fileInput not found');

  function exportToExcel() {
    if (state.transactions.length === 0) {
      alert('No transactions to export!');
      return;
    }

    try {
      // Check if XLSX library is loaded
      if (typeof XLSX !== 'undefined') {
        // Use XLSX if available
        const data = [
          ['Date', 'Type', 'Category', 'Notes', 'Amount']
        ];

        for (const t of state.transactions) {
          data.push([
            t.date || '',
            t.type || '',
            t.category || '',
            t.notes || '',
            t.amount || 0
          ]);
        }

        const ws = XLSX.utils.aoa_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Transactions');

        ws['!cols'] = [
          { wch: 12 },
          { wch: 10 },
          { wch: 15 },
          { wch: 20 },
          { wch: 12 }
        ];

        const fileName = `expense_tracker_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, fileName);
      } else {
        // Fallback to CSV export
        exportToCSV();
      }
    } catch (error) {
      console.error('Export error:', error);
      // If XLSX fails, fallback to CSV
      exportToCSV();
    }
  }

  function exportToCSV() {
    // CSV export as fallback
    const headers = ['Date', 'Type', 'Category', 'Notes', 'Amount'];
    const rows = [];

    for (const t of state.transactions) {
      rows.push([
        t.date || '',
        t.type || '',
        t.category || '',
        t.notes || '',
        t.amount || 0
      ]);
    }

    // Convert to CSV format
    const csvContent = [
      headers.map(h => `"${h}"`).join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `expense_tracker_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    alert('Transactions exported as CSV file!');
  }

  function importFromExcel(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (rows.length < 2) {
          alert('Excel file is empty or invalid!');
          return;
        }

        // Parse imported data
        const importedTransactions = [];
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.length === 0) continue;

          const date = row[0];
          const type = row[1];
          const category = row[2];
          const notes = row[3];
          const amount = row[4];

          // Validate required fields
          if (!date || !type || !category || !amount) continue;

          // Validate type
          if (type !== 'income' && type !== 'expense') continue;

          // Validate amount is a number
          const parsedAmount = Number(amount);
          if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) continue;

          importedTransactions.push({
            id: uid(),
            date: String(date),
            type: String(type),
            category: normalizeCategory(category),
            notes: String(notes || '').trim(),
            amount: parsedAmount,
            createdAt: Date.now(),
            updatedAt: Date.now()
          });
        }

        if (importedTransactions.length === 0) {
          alert('No valid transactions found in Excel file!');
          return;
        }

        // Store imported transactions temporarily for the modal
        confirmModal._importedTransactions = importedTransactions;

        // Show import options modal
        openConfirm({
          title: 'Import Transactions',
          body: `Found ${importedTransactions.length} transactions. Merge with existing or replace all?`,
          onConfirm: () => {
            // Merge
            state.transactions = [...state.transactions, ...importedTransactions];
            saveState();
            renderCategoryOptions();
            renderSummary();
            renderTransactions();
            closeConfirm();
            alert(`Successfully imported ${importedTransactions.length} transactions!`);
          },
          importMode: true
        });
      } catch (error) {
        console.error('Error importing file:', error);
        alert('Error reading Excel file: ' + error.message);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  exportBtn.addEventListener('click', () => {
    console.log('Export button clicked');
    exportToExcel();
  });

  importBtn.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      importFromExcel(file);
      // Reset file input
      fileInput.value = '';
    }
  });

  // ========== Google Drive Backup Integration ==========
  const GOOGLE_CLIENT_ID = '1091941513129-37720elfvcqpbmhn8109d83ghossr31e.apps.googleusercontent.com'; // Replace with your Client ID
  const SCOPES = 'https://www.googleapis.com/auth/drive.file';
  const BACKUP_FILENAME = 'ExpenseTracker_Backup.xlsx';

  const DRIVE_CONFIG_KEY = 'expense_tracker_drive_config';

  const settingsBtn = document.getElementById('settingsBtn');
  const settingsModal = document.getElementById('settingsModal');
  const driveBtn = document.getElementById('driveBtn');
  const driveConnectBtn = document.getElementById('driveConnectBtn');
  const driveBackupBtn = document.getElementById('driveBackupBtn');
  const backupFrequency = document.getElementById('backupFrequency');
  const driveStatusText = document.getElementById('driveStatusText');
  const driveLastBackup = document.getElementById('driveLastBackup');
  const autoBackupStatus = document.getElementById('autoBackupStatus');

  let tokenClient = null;
  let accessToken = null;
  let driveSignedIn = false;

  function updateDriveStatusMessage(message) {
    if (driveStatusText) {
      driveStatusText.textContent = message;
    }
  }

  function hasValidPageOrigin() {
    const protocol = window.location.protocol;
    const valid = protocol === 'http:' || protocol === 'https:';
    if (!valid) {
      updateDriveStatusMessage('Google Drive requires HTTP/HTTPS origin. Please serve the app from localhost or a web server.');
      if (driveBtn) {
        driveBtn.disabled = true;
        driveBtn.title = 'Drive backup works only when served over HTTP/HTTPS';
      }
      console.warn('Invalid origin for Google OAuth:', protocol);
      return false;
    }
    if (driveBtn) {
      driveBtn.disabled = false;
      driveBtn.title = '';
    }
    return true;
  }

  function initGoogleDrive() {
    if (!hasValidPageOrigin()) {
      return;
    }

    if (typeof google === 'undefined' || !google.accounts || !google.accounts.oauth2) {
      updateDriveStatusMessage('Google Identity Services not loaded yet. Retrying...');
      setTimeout(initGoogleDrive, 500);
      return;
    }

    if (tokenClient) {
      return;
    }

    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPES,
      callback: (response) => {
        if (response.error) {
          console.error('Token client error:', response);
          updateDriveStatusMessage('Google authentication error.');
          alert(`Google Drive auth failed: ${response.error}`);
          return;
        }
        accessToken = response.access_token;
        driveSignedIn = true;
        updateDriveUI();
        loadDriveConfig();
        checkAndPerformScheduledBackup();
      }
    });

    updateDriveStatusMessage('Google Drive is ready. Click Connect to authenticate.');
  }

  function requestDriveAccess() {
    if (!tokenClient) {
      initGoogleDrive();
      alert('Google Drive is loading. Please wait a moment and try again.');
      return;
    }
    tokenClient.requestAccessToken({ prompt: 'consent' });
  }

  function loadDriveConfig() {
    try {
      const config = localStorage.getItem(DRIVE_CONFIG_KEY);
      if (config) {
        const parsed = JSON.parse(config);
        if (parsed.backupFrequency) {
          backupFrequency.value = parsed.backupFrequency;
        }
      }
    } catch (e) {
      console.error('Error loading drive config:', e);
    }
  }

  function saveDriveConfig() {
    try {
      const config = {
        backupFrequency: backupFrequency.value,
        lastBackupTime: Date.now()
      };
      localStorage.setItem(DRIVE_CONFIG_KEY, JSON.stringify(config));
    } catch (e) {
      console.error('Error saving drive config:', e);
    }
  }

  function updateDriveUI() {
    if (driveSignedIn && accessToken) {
      driveBtn.textContent = '✓ Drive Synced';
      driveBtn.style.background = 'rgba(46, 229, 157, 0.2)';
      driveStatusText.textContent = '✓ Connected to Google Drive';
      driveConnectBtn.textContent = 'Disconnect';
      driveBackupBtn.style.display = 'inline-flex';
      loadBackupInfo();
      updateAutoBackupStatus();
    } else {
      driveBtn.textContent = 'Drive Sync';
      driveBtn.style.background = '';
      driveStatusText.textContent = 'Not connected';
      driveConnectBtn.textContent = 'Connect to Drive';
      driveBackupBtn.style.display = 'none';
      driveLastBackup.textContent = '';
    }
  }

  function loadBackupInfo() {
    try {
      const config = JSON.parse(localStorage.getItem(DRIVE_CONFIG_KEY) || '{}');
      if (config.lastBackupTime) {
        const date = new Date(config.lastBackupTime);
        driveLastBackup.textContent = `Last backup: ${date.toLocaleString()}`;
      }
    } catch (e) {
      console.error('Error loading backup info:', e);
    }
  }

  function updateAutoBackupStatus() {
    const freq = backupFrequency.value;
    autoBackupStatus.textContent = `✓ Auto backup enabled - every ${freq} day(s)`;
  }

  driveBtn.addEventListener('click', () => {
    if (!driveSignedIn) {
      requestDriveAccess();
    } else {
      accessToken = null;
      driveSignedIn = false;
      updateDriveUI();
    }
  });

  settingsBtn.addEventListener('click', () => {
    settingsModal.setAttribute('data-open', 'true');
  });

  settingsModal.addEventListener('click', (e) => {
    const closeEl = e.target && e.target.closest && e.target.closest('[data-close="true"]');
    if (closeEl) {
      settingsModal.removeAttribute('data-open');
    }
  });

  driveConnectBtn.addEventListener('click', () => {
    if (!driveSignedIn) {
      requestDriveAccess();
      return;
    }
    accessToken = null;
    driveSignedIn = false;
    updateDriveUI();
    settingsModal.removeAttribute('data-open');
  });

  driveBackupBtn.addEventListener('click', () => {
    performBackup();
  });

  backupFrequency.addEventListener('change', () => {
    saveDriveConfig();
    updateAutoBackupStatus();
    resetBackupSchedule();
  });

  async function driveFetch(url, options = {}) {
    if (!accessToken) {
      throw new Error('No access token');
    }
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      ...options.headers
    };
    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Drive request failed (${response.status}): ${text}`);
    }
    return response;
  }

  async function findBackupFileId() {
    const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`);
    const url = `https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&pageSize=1&fields=files(id,name)`;
    const response = await driveFetch(url);
    const data = await response.json();
    return data.files && data.files[0] ? data.files[0].id : null;
  }

  function buildBackupWorkbook() {
    const data = [
      ['Date', 'Type', 'Category', 'Notes', 'Amount']
    ];

    for (const t of state.transactions) {
      data.push([
        t.date || '',
        t.type || '',
        t.category || '',
        t.notes || '',
        t.amount || 0
      ]);
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'Transactions');

    const metaSheet = XLSX.utils.aoa_to_sheet([
      ['key', 'value'],
      ['currency', state.currency],
      ['timestamp', new Date().toISOString()]
    ]);
    XLSX.utils.book_append_sheet(wb, metaSheet, 'Metadata');

    return wb;
  }

  function serializeWorkbook(wb) {
    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  }

  async function createBackupFile(buffer) {
    const metadata = { name: BACKUP_FILENAME, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const parts = [];
    parts.push(delimiter);
    parts.push('Content-Type: application/json; charset=UTF-8\r\n\r\n');
    parts.push(JSON.stringify(metadata));
    parts.push(delimiter);
    parts.push('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n');
    parts.push(new Uint8Array(buffer));
    parts.push(closeDelimiter);

    const multipartBody = new Blob(parts);

    const url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
    const response = await driveFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    });
    return response.json();
  }

  async function updateBackupFile(fileId, buffer) {
    const url = `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`;
    await driveFetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      },
      body: buffer
    });
  }

  async function performBackup() {
    if (!driveSignedIn || !accessToken) {
      alert('Please connect to Google Drive first.');
      return;
    }

    try {
      driveBackupBtn.textContent = 'Backing up...';
      driveBackupBtn.disabled = true;

      const workbook = buildBackupWorkbook();
      const fileContent = serializeWorkbook(workbook);

      const fileId = await findBackupFileId();
      if (fileId) {
        await updateBackupFile(fileId, fileContent);
      } else {
        await createBackupFile(fileContent);
      }

      saveDriveConfig();
      loadBackupInfo();

      driveBackupBtn.textContent = 'Backup Now';
      driveBackupBtn.disabled = false;
      alert('✓ Backup completed successfully!');
    } catch (error) {
      console.error('Backup error:', error);
      driveBackupBtn.textContent = 'Backup Now';
      driveBackupBtn.disabled = false;
      alert('Error backing up: ' + error.message);
    }
  }

  async function performRestore() {
    if (!driveSignedIn || !accessToken) {
      alert('Please connect to Google Drive first.');
      return;
    }

    try {
      const fileId = await findBackupFileId();
      if (!fileId) {
        alert('No backup found on Google Drive.');
        return;
      }

      const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
      const response = await driveFetch(url);
      const arrayBuffer = await response.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      if (rows.length < 2) {
        alert('Backup file is empty or invalid.');
        return;
      }

      const importedTransactions = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const date = row[0];
        const type = row[1];
        const category = row[2];
        const notes = row[3];
        const amount = row[4];

        if (!date || !type || !category || !amount) continue;
        if (type !== 'income' && type !== 'expense') continue;
        const parsedAmount = Number(amount);
        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) continue;

        importedTransactions.push({
          id: uid(),
          date: String(date),
          type: String(type),
          category: normalizeCategory(category),
          notes: String(notes || '').trim(),
          amount: parsedAmount,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }

      openConfirm({
        title: 'Restore from Backup',
        body: `Found backup with ${importedTransactions.length} transactions. Replace existing data?`,
        onConfirm: () => {
          state.transactions = importedTransactions;
          saveState();
          renderCategoryOptions();
          renderSummary();
          renderTransactions();
          closeConfirm();
          alert('✓ Data restored successfully!');
        },
        importMode: false
      });
    } catch (error) {
      console.error('Restore error:', error);
      alert('Error restoring backup: ' + error.message);
    }
  }

  function checkAndPerformScheduledBackup() {
    if (!driveSignedIn || !accessToken) {
      return;
    }

    try {
      const config = JSON.parse(localStorage.getItem(DRIVE_CONFIG_KEY) || '{}');
      const lastBackupTime = config.lastBackupTime || 0;
      const backupIntervalDays = parseInt(config.backupFrequency || 3, 10) * 24 * 60 * 60 * 1000;
      const now = Date.now();

      if (now - lastBackupTime >= backupIntervalDays) {
        performBackup();
      }
    } catch (e) {
      console.error('Error checking backup schedule:', e);
    }
  }

  function resetBackupSchedule() {
    setInterval(() => {
      checkAndPerformScheduledBackup();
    }, 60 * 60 * 1000);
  }

  initGoogleDrive();

  function init() {
    // defaults
    dateEl.value = getTodayISO();
    todayPill.textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });

    loadState();
    initCurrencyDropdown();

    // Type-pill styles injected via CSS class expectations
    // ensure css for type pills exists by adding minimal inline style if not.
    // (we keep styling in CSS to look consistent)

    renderCategoryOptions();
    renderSummary();
    renderTransactions();

    setEditMode(false);
  }

  // Inject type-pill CSS since we didn't define it in style.css (safe minimal)
  // but prefer to have it in CSS. We'll add via JS only if missing.
  if (!document.getElementById('type-pill-style')) {
    const style = document.createElement('style');
    style.id = 'type-pill-style';
    style.textContent = `
      .type-pill{display:inline-flex; align-items:center; gap:8px; padding:7px 10px; border-radius:999px; border:1px solid rgba(255,255,255,.14); font-weight:900; font-size:12px; background:rgba(0,0,0,.14)}
      .type-pill--income{color:#2ee59d; border-color:rgba(46,229,157,.35); background:rgba(46,229,157,.08)}
      .type-pill--expense{color:#ff4d6d; border-color:rgba(255,77,109,.35); background:rgba(255,77,109,.08)}
    `;
    document.head.appendChild(style);
  }

  init();
})();


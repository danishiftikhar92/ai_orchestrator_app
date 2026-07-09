const SESSION_KEY = 'orchestrator_session_id';
const THEME_KEY = 'orchestrator_theme';

const messagesEl = document.getElementById('messages');
const form = document.getElementById('chat-form');
const tenantForm = document.getElementById('tenant-form');
const tenantModal = document.getElementById('tenant-modal');
const tenantOpenBtn = document.getElementById('tenant-open-btn');
const tenantModalCloseBtn = document.getElementById('tenant-modal-close-btn');
const tenantCancelBtn = document.getElementById('tenant-cancel-btn');
const tenantFullNameInput = document.getElementById('tenant-full-name');
const input = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const stopBtn = document.getElementById('stop-btn');
const newChatBtn = document.getElementById('new-chat-btn');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const configInfo = document.getElementById('config-info');
const tenantFormError = document.getElementById('tenant-form-error');
const tenantSubmitBtn = document.getElementById('tenant-submit-btn');

let sessionId = localStorage.getItem(SESSION_KEY);
let isLoading = false;
let activeRequestId = null;
let activeReader = null;
let stopRequested = false;

function getTheme() {
  return document.documentElement.getAttribute('data-theme') || 'dark';
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  themeToggleBtn.setAttribute(
    'aria-label',
    theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
  );
}

function toggleTheme() {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

setTheme(getTheme());

function getSessionId() {
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, sessionId);
  }
  return sessionId;
}

function clearSession() {
  sessionId = null;
  localStorage.removeItem(SESSION_KEY);
  messagesEl.innerHTML =
    '<div class="empty-state">Start a new conversation</div>';
}

function ensureMessagesVisible() {
  const empty = messagesEl.querySelector('.empty-state');
  if (empty) {
    empty.remove();
  }
}

function appendMessage(role, text, meta) {
  ensureMessagesVisible();

  const el = document.createElement('div');
  el.className = `message ${role}`;
  el.textContent = text;

  if (meta) {
    const metaEl = document.createElement('span');
    metaEl.className = 'message-meta';
    metaEl.textContent = meta;
    el.appendChild(metaEl);
  }

  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return el;
}

function appendToolIndicator(text) {
  ensureMessagesVisible();
  const el = document.createElement('div');
  el.className = 'tool-indicator';
  el.textContent = text;
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return el;
}

function setMessageText(element, text, meta) {
  element.textContent = text;
  if (meta) {
    const metaEl = document.createElement('span');
    metaEl.className = 'message-meta';
    metaEl.textContent = meta;
    element.appendChild(metaEl);
  }
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function setLoading(loading) {
  isLoading = loading;
  sendBtn.disabled = loading;
  input.disabled = loading;
  stopBtn.hidden = !loading;
  if (tenantSubmitBtn) {
    tenantSubmitBtn.disabled = loading;
  }
}

function showTenantFormError(message) {
  tenantFormError.textContent = message;
  tenantFormError.hidden = !message;
}

function clearTenantFormError() {
  showTenantFormError('');
}

function isTenantModalOpen() {
  return tenantModal && !tenantModal.hidden;
}

function openTenantModal() {
  if (!tenantModal) return;
  tenantModal.hidden = false;
  tenantModal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  clearTenantFormError();
  tenantFullNameInput?.focus();
}

function closeTenantModal() {
  if (!tenantModal) return;
  tenantModal.hidden = true;
  tenantModal.classList.remove('is-open');
  document.body.style.overflow = '';
  clearTenantFormError();
  input.focus();
}

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildTenantApplication() {
  const fullName = document.getElementById('tenant-full-name').value.trim();
  const employer = document.getElementById('tenant-employer').value.trim();
  const age = toNumber(document.getElementById('tenant-age').value);
  const monthlyIncome = toNumber(
    document.getElementById('tenant-monthly-income').value,
  );
  const requestedRent = toNumber(
    document.getElementById('tenant-requested-rent').value,
  );
  const employmentStatus = document.getElementById(
    'tenant-employment-status',
  ).value;
  const jobTenureMonths = toNumber(
    document.getElementById('tenant-job-tenure-months').value,
  );
  const householdSize = toNumber(
    document.getElementById('tenant-household-size').value,
  );
  const creditScore = toNumber(
    document.getElementById('tenant-credit-score').value,
  );
  const priorEvictions = toNumber(
    document.getElementById('tenant-prior-evictions').value,
  );
  const landlordReferencesCount = toNumber(
    document.getElementById('tenant-landlord-references-count').value,
  );

  if (!fullName) {
    return { error: 'Full name is required.' };
  }

  if (age === null || age < 18 || age > 120) {
    return { error: 'Age must be between 18 and 120.' };
  }

  if (monthlyIncome === null || monthlyIncome < 0) {
    return { error: 'Monthly income must be a valid number.' };
  }

  if (requestedRent === null || requestedRent < 0) {
    return { error: 'Requested rent must be a valid number.' };
  }

  if (jobTenureMonths === null || jobTenureMonths < 0) {
    return { error: 'Job tenure must be zero or more months.' };
  }

  if (householdSize === null || householdSize < 1) {
    return { error: 'Household size must be at least 1.' };
  }

  if (creditScore === null || creditScore < 300 || creditScore > 850) {
    return { error: 'Credit score must be between 300 and 850.' };
  }

  if (priorEvictions === null || priorEvictions < 0) {
    return { error: 'Prior evictions must be zero or more.' };
  }

  if (
    landlordReferencesCount === null ||
    landlordReferencesCount < 0
  ) {
    return { error: 'Landlord references must be zero or more.' };
  }

  return {
    application: {
      fullName,
      age,
      monthlyIncome,
      employmentStatus,
      employer: employer || undefined,
      jobTenureMonths,
      requestedRent,
      householdSize,
      pets: document.getElementById('tenant-pets').checked,
      smoking: document.getElementById('tenant-smoking').checked,
      creditScore,
      priorEvictions,
      criminalRecord: document.getElementById('tenant-criminal-record').checked,
      landlordReferencesCount,
    },
  };
}

async function loadConfig() {
  try {
    const res = await fetch('/orchestrator/config');
    if (!res.ok) throw new Error('Failed to load config');
    const data = await res.json();
    const backend = data.backend ? ` (${data.backend})` : '';
    configInfo.textContent = `Provider: ${data.provider}${backend} · Model: ${data.model} · Agent: ${data.defaultAgentId}`;
  } catch {
    configInfo.textContent = 'Provider: unknown';
  }
}

function parseSseFrames(buffer) {
  const frames = [];
  const chunks = buffer.split('\n\n');
  const remainder = chunks.pop() || '';

  for (const chunk of chunks) {
    const lines = chunk.split('\n');
    let event = 'message';
    const dataLines = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    frames.push({
      event,
      data: dataLines.join('\n'),
    });
  }

  return { frames, remainder };
}

async function cancelActiveRun(assistantEl) {
  stopRequested = true;

  if (activeRequestId) {
    await fetch('/orchestrator/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId: activeRequestId }),
    }).catch(() => {});
  }

  if (activeReader) {
    await activeReader.cancel().catch(() => {});
  }

  assistantEl.classList.remove('streaming');
  setMessageText(
    assistantEl,
    assistantEl.textContent || 'Cancelled',
    'Cancelled',
  );
}

async function sendMessageFallback(query, assistantEl, loadingEl, metadata) {
  const res = await fetch('/orchestrator/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, sessionId: getSessionId(), metadata }),
  });

  loadingEl.remove();

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = Array.isArray(err.message)
      ? err.message.join(', ')
      : err.message || `Request failed (${res.status})`;
    assistantEl.remove();
    appendMessage('error', msg);
    return;
  }

  const data = await res.json();
  sessionId = data.sessionId;
  localStorage.setItem(SESSION_KEY, sessionId);
  assistantEl.classList.remove('streaming');
  setMessageText(
    assistantEl,
    data.answer,
    `${data.provider} · ${data.latencyMs}ms`,
  );
}

async function sendMessage(query, metadata) {
  setLoading(true);
  stopRequested = false;
  const loadingEl = appendMessage('loading', 'Thinking...');
  const assistantEl = appendMessage('assistant', '');
  assistantEl.classList.add('streaming');
  let firstEventSeen = false;
  let cancelled = false;

  try {
    const response = await fetch('/orchestrator/run/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ query, sessionId: getSessionId(), metadata }),
    });

    if (!response.ok || !response.body) {
      await sendMessageFallback(query, assistantEl, loadingEl, metadata);
      return;
    }

    const reader = response.body.getReader();
    activeReader = reader;
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let streamFinished = false;

    while (!streamFinished && !stopRequested) {
      let done;
      let value;

      try {
        ({ done, value } = await reader.read());
      } catch (readError) {
        if (
          stopRequested ||
          (readError instanceof Error && readError.name === 'AbortError')
        ) {
          cancelled = true;
          break;
        }
        throw readError;
      }

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const { frames, remainder } = parseSseFrames(buffer);
      buffer = remainder;

      for (const frame of frames) {
        if (!firstEventSeen) {
          loadingEl.remove();
          firstEventSeen = true;
        }

        const payload = frame.data ? JSON.parse(frame.data) : {};

        if (frame.event === 'meta') {
          if (payload.sessionId) {
            sessionId = payload.sessionId;
            localStorage.setItem(SESSION_KEY, sessionId);
          }
          if (payload.requestId) {
            activeRequestId = payload.requestId;
          }
          continue;
        }

        if (frame.event === 'token') {
          fullText += payload.content || '';
          assistantEl.textContent = fullText;
          messagesEl.scrollTop = messagesEl.scrollHeight;
          continue;
        }

        if (frame.event === 'tool_start') {
          appendToolIndicator(
            `Using ${payload.toolName}${payload.workflowStep ? ` (${payload.workflowStep})` : ''}...`,
          );
          continue;
        }

        if (frame.event === 'tool_end') {
          appendToolIndicator(`Finished ${payload.toolName}.`);
          continue;
        }

        if (frame.event === 'done') {
          assistantEl.classList.remove('streaming');
          const backend = payload.backend ? `/${payload.backend}` : '';
          setMessageText(
            assistantEl,
            fullText,
            `${payload.provider}${backend} · ${payload.latencyMs}ms`,
          );
          await loadConfig();
          streamFinished = true;
          break;
        }

        if (frame.event === 'cancelled') {
          cancelled = true;
          if (!stopRequested) {
            assistantEl.classList.remove('streaming');
            setMessageText(
              assistantEl,
              fullText || 'Cancelled',
              'Cancelled',
            );
          }
          streamFinished = true;
          break;
        }

        if (frame.event === 'error') {
          assistantEl.remove();
          appendMessage('error', payload.message || 'Streaming failed');
          streamFinished = true;
          break;
        }
      }
    }

    if (!firstEventSeen) {
      loadingEl.remove();
    }

    if (stopRequested && !cancelled) {
      cancelled = true;
    }

    if (!cancelled && !streamFinished) {
      assistantEl.classList.remove('streaming');
    }
  } catch (err) {
    if (
      stopRequested ||
      (err instanceof Error && err.name === 'AbortError')
    ) {
      cancelled = true;
      assistantEl.classList.remove('streaming');
      if (!assistantEl.textContent) {
        setMessageText(assistantEl, 'Cancelled', 'Cancelled');
      }
    } else {
      assistantEl.remove();
      loadingEl.remove();
      appendMessage(
        'error',
        err instanceof Error ? err.message : 'Network error',
      );
    }
  } finally {
    activeReader = null;
    activeRequestId = null;
    stopRequested = false;
    setLoading(false);
    input.focus();
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const query = input.value.trim();
  if (!query || isLoading) return;

  appendMessage('user', query);
  input.value = '';
  input.style.height = 'auto';
  sendMessage(query);
});

tenantForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (isLoading) return;

  clearTenantFormError();
  const result = buildTenantApplication();
  if (result.error) {
    showTenantFormError(result.error);
    return;
  }

  const { application } = result;
  appendMessage('user', `Screen tenant: ${application.fullName}`);
  closeTenantModal();
  sendMessage('screen this tenant application', { application });
});

tenantForm.addEventListener('reset', () => {
  clearTenantFormError();
});

tenantOpenBtn?.addEventListener('click', openTenantModal);
tenantModalCloseBtn?.addEventListener('click', closeTenantModal);
tenantCancelBtn?.addEventListener('click', closeTenantModal);

tenantModal?.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.hasAttribute('data-tenant-modal-close')) {
    closeTenantModal();
  }
});

tenantModal?.querySelector('.tenant-modal-dialog')?.addEventListener('click', (e) => {
  e.stopPropagation();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isTenantModalOpen()) {
    closeTenantModal();
  }
});

input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = `${input.scrollHeight}px`;
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});

newChatBtn.addEventListener('click', clearSession);
themeToggleBtn.addEventListener('click', toggleTheme);
stopBtn.addEventListener('click', async () => {
  const activeAssistant = messagesEl.querySelector('.message.assistant.streaming');
  if (activeAssistant) {
    await cancelActiveRun(activeAssistant);
  }
});

if (!messagesEl.children.length) {
  messagesEl.innerHTML =
    '<div class="empty-state">Start a new conversation</div>';
}

loadConfig();
input.focus();

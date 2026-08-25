const articleEl = document.getElementById('article');
const sentsEl = document.getElementById('sents');
const emptyEl = document.getElementById('empty');
const inputEl = document.getElementById('input');
const wlineEl = document.getElementById('wline');
const countEl = document.getElementById('count');
const themeBtn = document.getElementById('themeBtn');
const themePop = document.getElementById('themePop');
const composerEl = document.getElementById('composer');
const sendBtn = document.getElementById('sendBtn');
const saveBtn = document.getElementById('saveBtn');
const historyBtn = document.getElementById('historyBtn');
const newBtn = document.getElementById('newBtn');
const aiToggleEl = document.getElementById('aiToggle');
const aiPopEl = document.getElementById('aiPop');
const aiSwitchEl = document.getElementById('aiSwitch');
const aiLevelsEl = document.getElementById('aiLevels');
const emptySubEl = document.getElementById('emptySub');
const toastEl = document.getElementById('toast');
const sentCountEl = document.getElementById('sentCount');
const docDateEl = document.getElementById('docDate');
const docTitleEl = document.getElementById('docTitle');
const historyBack = document.getElementById('historyBack');
const detailBack = document.getElementById('detailBack');
const editAgainBtn = document.getElementById('editAgainBtn');
const copyDetailBtn = document.getElementById('copyDetailBtn');
const historyListEl = document.getElementById('historyList');
const historyEmptyEl = document.getElementById('historyEmpty');
const detailH1El = document.getElementById('detailH1');
const detailMetaEl = document.getElementById('detailMeta');
const detailBodyEl = document.getElementById('detailBody');
const detailTopTitleEl = document.getElementById('detailTopTitle');

let sents = [];
let uid = 0;
let aiOn = true;
let aiLevel = 'balanced';
try {
  const savedLevel = localStorage.getItem('inspire_ai_level');
  if (['conservative', 'balanced', 'free'].includes(savedLevel)) aiLevel = savedLevel;
} catch (err) {}
let editingId = null;
let currentDetailId = null;
let newArmed = false;

const now = new Date();
docDateEl.textContent = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;

/* ---------- 整篇字数 ---------- */
function docLength() {
  let n = 0;
  for (const s of sents) n += [...(s.adopted ? s.polish : s.original)].length;
  n += [...(aiOn ? inputEl.value : wlineEl.textContent)].length;
  return n;
}
function updateCount() {
  countEl.textContent = `${docLength()}`;
}
function positionCount() {
  const app = composerEl.offsetParent;
  let top;
  if (aiOn && !composerEl.classList.contains('hidden')) {
    top = composerEl.offsetTop;
  } else {
    top = wlineEl.offsetTop - articleEl.scrollTop;
  }
  countEl.style.bottom = Math.max(16, app.clientHeight - top + 8) + 'px';
}
updateCount();
positionCount();

/* ---------- 工具 ---------- */
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function span(cls) {
  const s = document.createElement('span');
  s.className = cls;
  return s;
}
function toast(msg) {
  toastEl.innerHTML = msg;
  toastEl.classList.add('show');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 2200);
}
function scrollBottom() {
  articleEl.scrollTo({ top: articleEl.scrollHeight, behavior: 'smooth' });
}
function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 150) + 'px';
  positionCount();
}
function readList() {
  try { return JSON.parse(localStorage.getItem('inspire_articles') || '[]'); } catch (err) { return []; }
}
function writeList(list) {
  localStorage.setItem('inspire_articles', JSON.stringify(list));
}
function fmtDate(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/* ---------- 草稿自动保存 ---------- */
const DRAFT_KEY = 'inspire_draft';
function readDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (err) { return null; }
}
function writeDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      title: docTitleEl.textContent.trim() || '今日灵感',
      aiOn,
      composing: aiOn ? inputEl.value : wlineEl.textContent,
      sents: sents.map(s => ({ original: s.original, polish: s.polish, adopted: s.adopted }))
    }));
  } catch (err) {}
}
let draftT = null;
function scheduleDraft() {
  clearTimeout(draftT);
  draftT = setTimeout(writeDraft, 400);
}
function clearDraft() {
  clearTimeout(draftT);
  try { localStorage.removeItem(DRAFT_KEY); } catch (err) {}
}

/* ---------- 视图切换 ---------- */
function switchView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('view-' + name);
  target.classList.add('active');
  if (name !== 'editor') target.querySelector('.article').scrollTop = 0;
}

/* ---------- 历史列表 ---------- */
function renderHistory() {
  const list = readList();
  historyListEl.innerHTML = '';
  if (list.length === 0) {
    historyEmptyEl.style.display = '';
    historyEmptyEl.classList.remove('gone');
  } else {
    historyEmptyEl.style.display = 'none';
  }
  list.slice().reverse().forEach(rec => {
    const first = rec.blocks[0] ? rec.blocks[0].text : '';
    const card = document.createElement('div');
    card.className = 'hist-card';
    card.dataset.id = rec.id;
    card.innerHTML =
      `<div class="hist-main">` +
      `<div class="hist-title">${escapeHtml(rec.title)}</div>` +
      `<div class="hist-meta">${fmtDate(rec.created)} · ${rec.count} 段</div>` +
      `<div class="hist-preview">${escapeHtml(first)}</div>` +
      `</div>` +
      `<button class="hist-del" title="删除">×</button>`;
    historyListEl.appendChild(card);
  });
}

function openDetail(id) {
  const rec = readList().find(r => r.id === id);
  if (!rec) { renderHistory(); switchView('history'); return; }
  currentDetailId = id;
  detailTopTitleEl.textContent = rec.title;
  detailH1El.textContent = rec.title;
  detailMetaEl.textContent = `${fmtDate(rec.created)} · ${rec.count} 段`;
  detailBodyEl.innerHTML = rec.blocks.map(b => `<p class="detail-p">${escapeHtml(b.text)}</p>`).join('');
  switchView('detail');
}

function delRecord(id) {
  let list = readList();
  list = list.filter(r => r.id !== id);
  writeList(list);
  if (editingId === id) editingId = null;
  renderHistory();
  toast('已删除');
}

function resetDraft() {
  sents = [];
  uid = 0;
  sentCountEl.textContent = 0;
  sentsEl.innerHTML = '';
  docTitleEl.textContent = '今日灵感';
  inputEl.value = '';
  wlineEl.textContent = '';
  autoGrow(inputEl);
  emptyEl.classList.remove('gone');
  emptyEl.style.display = '';
  articleEl.scrollTop = 0;
  updateCount();
}

/* ---------- AI 润色 ----------
   接入说明：向任一 OpenAI 兼容接口（DeepSeek / 通义千问 / 火山方舟等）申请 key 后，
   在 AI 弹层「接口密钥」里粘贴保存（只存在本机浏览器），即自动切换为真实 AI 润色；
   留空则使用下面的演示润色（本地规则），体验保持不变。 */
const AI = {
  endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',  // 火山方舟接口地址
  model: 'deepseek-v4-flash-ga-260731'
};

function aiSystemPrompt() {
  const rules = {
    conservative: '尽量保持原句的字词和语序，只做轻微调整，使表达更通顺、更书面即可，不要大幅改写。',
    balanced: '在保持原意的前提下，适度润色，让表达更书面、更有文采。',
    free: '可以大胆改写，重新组织语序与用词，追求更有文采的表达，只要保持原意即可。'
  };
  return '你是一位中文写作润色助手。把用户的一句话改写成更书面、更有文采的表达。' + rules[aiLevel] + '只输出润色后的句子本身，不要解释，不要前后缀。';
}

async function polishText(text) {
  if (!getAiKey() || !AI.endpoint || !AI.model) return mockPolish(text);
  try {
    const res = await fetch(AI.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getAiKey() },
      body: JSON.stringify({
        model: AI.model || 'default',
        thinking: { type: 'disabled' },
        messages: [
          { role: 'system', content: aiSystemPrompt() },
          { role: 'user', content: text }
        ],
        temperature: 0.7
      })
    });
    if (!res.ok) throw new Error();
    const data = await res.json();
    const out = ((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '').trim();
    return out || mockPolish(text);
  } catch (err) {
    toast('AI 润色暂不可用，已用演示润色');
    return mockPolish(text);
  }
}

/* 演示润色：规则模拟，让任意输入产出一版更书面、明显不同的文字（真实 AI 未配置时的兜底） */
const POLISH_DICT = [
  ['今天', '今日'], ['现在', '此刻'], ['但是', '然而'], ['因为', '因'],
  ['所以', '故'], ['然后', '而后'], ['真的', '着实'], ['很多', '许多'],
  ['非常', '甚为'], ['觉得', '感觉'], ['有点', '略有些'], ['突然', '骤然'],
  ['明白', '想通'], ['喜欢', '钟意'], ['想要', '渴望'], ['一直', '始终']
];
const POLISH_LEADS = ['仔细想来，', '更确切地说，', '换一种说法，', '于当下而言，'];
const TIME_OPEN = /^(今日|此刻|那时|昨夜|今晚|清晨|黄昏|如今|眼下)/;

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function mockPolish(t) {
  let s = t.trim();
  let substantive = false;

  for (const [a, b] of POLISH_DICT) {
    if (s.includes(a)) {
      s = s.split(a).join(b);
      substantive = true;
      break;
    }
  }

  if (TIME_OPEN.test(s) && !/^.{2}，/.test(s)) {
    s = s.slice(0, 2) + '，' + s.slice(2);
    substantive = true;
  }

  if (!substantive) {
    s = POLISH_LEADS[hashStr(s) % POLISH_LEADS.length] + s;
  }

  if (!/[。！？!?；;…]$/.test(s)) s += '。';
  return s;
}

/* ---------- 发送 ---------- */
function addSent(raw) {
  if (sents.length === 0) {
    emptyEl.classList.add('gone');
    setTimeout(() => { emptyEl.style.display = 'none'; }, 400);
  }
  const sent = { id: ++uid, original: raw, polish: '', adopted: false };
  sents.push(sent);
  sentCountEl.textContent = sents.length;
  renderSent(sent);
  scrollBottom();
  if (aiOn) polishSent(sent);
  updateCount();
  scheduleDraft();
}

function send() {
  const raw = inputEl.value.trim();
  if (!raw) {
    composerEl.classList.remove('shake');
    void composerEl.offsetWidth;
    composerEl.classList.add('shake');
    inputEl.focus();
    return;
  }
  inputEl.value = '';
  autoGrow(inputEl);
  addSent(raw);
}

function renderSent(sent, showPolish = aiOn) {
  const el = document.createElement('div');
  el.className = 'sent';
  el.id = 'sent-' + sent.id;
  let html = `<div class="text">${escapeHtml(sent.original)}</div>`;
  if (showPolish) {
    html +=
      `<div class="polish" id="polish-${sent.id}">` +
      `<div class="plabel"><span class="caret"></span>AI 润色版</div>` +
      `<div class="ptext"><span class="shimmer"></span></div>` +
      `<div class="actions">` +
      `<button class="pbtn pbtn-use" data-a="use">采用润色</button>` +
      `<button class="pbtn pbtn-keep" data-a="keep">保留原文</button>` +
      `</div></div>`;
  }
  el.innerHTML = html;
  sentsEl.appendChild(el);
}

async function polishSent(sent) {
  const polishEl = document.getElementById('polish-' + sent.id);
  if (!polishEl) return;
  const ptext = polishEl.querySelector('.ptext');
  const real = !!(getAiKey() && AI.endpoint);
  ptext.innerHTML = '';
  ptext.appendChild(span('shimmer'));
  const text = await polishText(sent.original);
  if (!text) return;
  sent.polish = text;
  if (!document.getElementById('polish-' + sent.id)) return;
  animatePolish(sent, real ? 200 : 950);
}

/* AI 润色：先“思考”，再逐字浮现 */
function animatePolish(sent, delay = 950) {
  const polishEl = document.getElementById('polish-' + sent.id);
  if (!polishEl) return;
  const ptext = polishEl.querySelector('.ptext');

  setTimeout(() => {
    ptext.innerHTML = '';
    let i = 0;
    const timer = setInterval(() => {
      i++;
      ptext.textContent = sent.polish.slice(0, i);
      ptext.appendChild(span('cursor'));
      scrollBottom();
      if (i >= sent.polish.length) {
        clearInterval(timer);
        polishEl.querySelector('.caret')?.remove();
        polishEl.querySelector('.cursor')?.remove();
        polishEl.classList.add('ready');
      }
    }, 36);
  }, 950);
}

/* ---------- 采用 / 保留 ---------- */
sentsEl.addEventListener('click', e => {
  const btn = e.target.closest('.pbtn');
  if (btn) {
    const polishEl = btn.closest('.polish');
    const sentEl = polishEl.closest('.sent');
    const id = Number(sentEl.id.replace('sent-', ''));
    const sent = sents.find(s => s.id === id);
    if (!sent) return;

    const textEl = sentEl.querySelector('.text');
    polishEl.querySelectorAll('.pbtn').forEach(b => b.disabled = true);

    if (btn.dataset.a === 'use') {
      if (!sent.polish) { collapse(polishEl); return; }
      sent.adopted = true;
      textEl.style.opacity = 0;
      setTimeout(() => {
        textEl.textContent = sent.polish;
        textEl.style.opacity = 1;
        collapse(polishEl);
      }, 280);
    } else {
      collapse(polishEl);
    }
    updateCount();
    scheduleDraft();
    return;
  }

  const textEl = e.target.closest('.sent .text');
  if (textEl && !textEl.isContentEditable) {
    const sentEl = textEl.closest('.sent');
    const id = Number(sentEl.id.replace('sent-', ''));
    const sent = sents.find(s => s.id === id);
    if (sent) startEdit(sentEl, sent);
  }
});

function collapse(el) {
  el.classList.add('collapsing');
  setTimeout(() => el.remove(), 420);
}

/* ---------- 句子点击编辑 ---------- */
function startEdit(sentEl, sent) {
  const textEl = sentEl.querySelector('.text');
  if (textEl.isContentEditable) return;
  textEl.contentEditable = 'true';
  textEl.focus();
  sentEl._editing = true;
}

function commitEdit(sentEl, sent, cancel) {
  const textEl = sentEl.querySelector('.text');
  if (!sentEl._editing) return;
  sentEl._editing = false;
  textEl.contentEditable = 'false';
  const val = textEl.textContent.trim();
  if (cancel || !val || val === sent.original) {
    textEl.textContent = sent.original;
    return;
  }
  sent.original = val;
  sent.adopted = false;
  sent.polish = mockPolish(val);
  textEl.textContent = sent.original;
  updateCount();
  scheduleDraft();
}

sentsEl.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== 'Escape') return;
  const textEl = e.target.closest('.sent .text');
  if (!textEl || !textEl.isContentEditable) return;
  const sentEl = textEl.closest('.sent');
  const id = Number(sentEl.id.replace('sent-', ''));
  const sent = sents.find(s => s.id === id);
  if (!sent) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    commitEdit(sentEl, sent, false);
    textEl.blur();
  } else {
    commitEdit(sentEl, sent, true);
    textEl.blur();
  }
});

sentsEl.addEventListener('focusout', e => {
  const textEl = e.target.closest('.sent .text');
  if (!textEl || !textEl.isContentEditable) return;
  const sentEl = textEl.closest('.sent');
  const id = Number(sentEl.id.replace('sent-', ''));
  const sent = sents.find(s => s.id === id);
  if (sent) commitEdit(sentEl, sent, false);
});

/* ---------- 保存 ---------- */
saveBtn.addEventListener('click', () => {
  if (sents.length === 0) {
    toast('还没有可保存的灵感');
    return;
  }
  const title = docTitleEl.textContent.trim() || '未命名';
  const blocks = sents.map(s => ({
    original: s.original,
    text: s.adopted ? s.polish : s.original,
    usedPolish: s.adopted
  }));
  let list = readList();
  const isUpdate = editingId && list.some(r => r.id === editingId);
  if (isUpdate) {
    list = list.map(r => r.id === editingId
      ? { ...r, title, count: sents.length, blocks, updatedAt: Date.now() }
      : r);
  } else {
    list.push({ id: 'a' + Date.now(), title, created: Date.now(), count: sents.length, blocks });
  }
  writeList(list);
  editingId = null;
  resetDraft();
  clearDraft();

  saveBtn.textContent = '已保存';
  setTimeout(() => { saveBtn.textContent = '保存'; }, 1600);
  toast(isUpdate ? '已更新 · 已开始新草稿 <span class="ok">✓</span>' : '已保存 · 已开始新草稿 <span class="ok">✓</span>');
});

function applyModeUI() {
  aiSwitchEl.setAttribute('aria-checked', String(aiOn));
  emptySubEl.textContent = aiOn ? 'AI 实时润色 · 可选用，可忽略' : '纯净记录 · 不显示润色';
  emptyEl.querySelector('.big').innerHTML = aiOn ? '在下方写下<b>第一个灵感</b>' : '点击纸面写下<b>第一个灵感</b>';
  if (aiOn) {
    composerEl.classList.remove('hidden');
    wlineEl.classList.add('hidden');
  } else {
    composerEl.classList.add('hidden');
    wlineEl.classList.remove('hidden');
  }
  positionCount();
}

function setAiOn(on) {
  aiOn = on;
  aiToggleEl.setAttribute('aria-pressed', String(aiOn));
  if (!aiOn) {
    sentsEl.querySelectorAll('.polish:not(.collapsing)').forEach(collapse);
  }
  if (aiOn) {
    inputEl.value = wlineEl.textContent.trim();
    wlineEl.textContent = '';
  } else {
    wlineEl.textContent = inputEl.value.trim();
    inputEl.value = '';
  }
  applyModeUI();
  autoGrow(inputEl);
  updateCount();
  scheduleDraft();
}

aiToggleEl.addEventListener('click', e => {
  e.stopPropagation();
  if (aiPopEl.hidden) {
    aiPopEl.hidden = false;
    themePop.hidden = true;
  } else {
    aiPopEl.hidden = true;
  }
});
document.addEventListener('click', e => {
  if (!e.target.closest('.ai-pop') && !e.target.closest('.ai-wrap')) aiPopEl.hidden = true;
});
aiSwitchEl.addEventListener('click', () => setAiOn(!aiOn));

aiLevelsEl.addEventListener('click', e => {
  const btn = e.target.closest('.ai-lvl');
  if (!btn) return;
  aiLevel = btn.dataset.level;
  aiLevelsEl.querySelectorAll('.ai-lvl').forEach(b => b.classList.toggle('active', b === btn));
  try { localStorage.setItem('inspire_ai_level', aiLevel); } catch (err) {}
  toast('润色程度已设为「' + btn.textContent + '」');
});

aiLevelsEl.querySelectorAll('.ai-lvl').forEach(b => b.classList.toggle('active', b.dataset.level === aiLevel));

/* ---------- AI 接口密钥（仅存本机浏览器） ---------- */
const AI_KEY_STORE = 'inspire_ai_key';
function getAiKey() {
  try { return localStorage.getItem(AI_KEY_STORE) || ''; } catch (err) { return ''; }
}
function setAiKey(k) {
  try {
    if (k) localStorage.setItem(AI_KEY_STORE, k);
    else localStorage.removeItem(AI_KEY_STORE);
  } catch (err) {}
}
const aiKeyInput = document.getElementById('aiKeyInput');
const aiKeyClear = document.getElementById('aiKeyClear');
const aiKeyRow = document.getElementById('aiKeyRow');
function refreshAiKeyUI() {
  const has = !!getAiKey();
  aiKeyRow.hidden = has;
  aiKeyInput.value = getAiKey();
  aiKeyClear.hidden = !aiKeyInput.value;
}
aiKeyInput.addEventListener('input', () => { aiKeyClear.hidden = !aiKeyInput.value; });
aiKeyInput.addEventListener('change', () => {
  setAiKey(aiKeyInput.value.trim());
  refreshAiKeyUI();
  toast(getAiKey() ? '已保存接口密钥 ✓' : '已清除接口密钥');
});
aiKeyInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); aiKeyInput.blur(); }
});
aiKeyClear.addEventListener('click', () => {
  setAiKey('');
  refreshAiKeyUI();
  aiKeyInput.focus();
  toast('已清除接口密钥');
});
refreshAiKeyUI();

newBtn.addEventListener('click', () => {
  if (sents.length === 0) {
    toast('已是一篇空草稿');
    return;
  }
  if (newArmed) {
    editingId = null;
    resetDraft();
    clearDraft();
    newArmed = false;
    toast('已新建一篇草稿');
    return;
  }
  newArmed = true;
  toast('当前有未保存内容，再点一次「新建」将丢弃');
  clearTimeout(newBtn._t);
  newBtn._t = setTimeout(() => { newArmed = false; }, 2600);
});

historyBtn.addEventListener('click', () => { renderHistory(); switchView('history'); });
historyBack.addEventListener('click', () => switchView('editor'));
detailBack.addEventListener('click', () => { renderHistory(); switchView('history'); });
editAgainBtn.addEventListener('click', continueEditing);

function copyText(text) {
  const done = () => toast('已复制全文 ✓');
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); }
    catch (err) { toast('复制失败，请手动选择'); }
    document.body.removeChild(ta);
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
}

copyDetailBtn.addEventListener('click', () => {
  const rec = readList().find(r => r.id === currentDetailId);
  if (!rec) return;
  copyText([rec.title, ...rec.blocks.map(b => b.text)].join('\n'));
});

historyListEl.addEventListener('click', e => {
  const del = e.target.closest('.hist-del');
  if (del) {
    const card = del.closest('.hist-card');
    if (del.classList.contains('confirm')) {
      delRecord(card.dataset.id);
    } else {
      del.classList.add('confirm');
      del.textContent = '确认删除';
      clearTimeout(del._t);
      del._t = setTimeout(() => {
        del.classList.remove('confirm');
        del.textContent = '×';
      }, 2600);
    }
    return;
  }
  const card = e.target.closest('.hist-card');
  if (card) openDetail(card.dataset.id);
});

function continueEditing() {
  if (!currentDetailId) { switchView('history'); return; }
  const rec = readList().find(r => r.id === currentDetailId);
  if (!rec) { renderHistory(); switchView('history'); return; }

  editingId = rec.id;
  docTitleEl.textContent = rec.title;
  sents = rec.blocks.map(b => ({
    id: ++uid,
    original: b.text,
    polish: mockPolish(b.text),
    adopted: false
  }));
  sentCountEl.textContent = sents.length;
  sentsEl.innerHTML = '';

  if (sents.length) {
    emptyEl.classList.add('gone');
    emptyEl.style.display = 'none';
  } else {
    emptyEl.classList.remove('gone');
    emptyEl.style.display = '';
  }

  sents.forEach(s => renderSent(s, false));
  inputEl.value = '';
  wlineEl.textContent = '';
  autoGrow(inputEl);
  updateCount();
  switchView('editor');
  toast('已载入，可继续编辑');
}

/* ---------- 输入交互 ---------- */
inputEl.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    send();
  }
});
inputEl.addEventListener('input', () => { autoGrow(inputEl); updateCount(); scheduleDraft(); });
sendBtn.addEventListener('click', send);
wlineEl.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const raw = wlineEl.textContent.trim();
    if (!raw) return;
    wlineEl.textContent = '';
    addSent(raw);
    wlineEl.focus();
  }
});
wlineEl.addEventListener('input', () => { updateCount(); scheduleDraft(); positionCount(); });
articleEl.addEventListener('scroll', () => { if (!aiOn) positionCount(); });
articleEl.addEventListener('click', e => {
  if (aiOn) return;
  if (e.target.closest('.doc-title, .sents, .wline')) return;
  wlineEl.focus();
});
emptyEl.addEventListener('click', () => (aiOn ? inputEl : wlineEl).focus());
docTitleEl.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    docTitleEl.blur();
  }
});
docTitleEl.addEventListener('input', scheduleDraft);

/* ---------- 主题换肤 ---------- */
function applyTheme(name) {
  if (name === 'paper') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = name;
  try { localStorage.setItem('inspire_theme', name); } catch (err) {}
  themePop.querySelectorAll('.theme-opt').forEach(o => {
    o.classList.toggle('active', o.dataset.theme === name);
  });
}
const savedTheme = localStorage.getItem('inspire_theme');
applyTheme(['paper', 'rose', 'slate', 'night', 'jibai', 'wuhui', 'nuanjian', 'xuanye', 'niqing', 'youzi'].includes(savedTheme) ? savedTheme : 'paper');

themeBtn.addEventListener('click', e => {
  e.stopPropagation();
  if (themePop.hidden) {
    themePop.hidden = false;
    aiPopEl.hidden = true;
  } else {
    themePop.hidden = true;
  }
});
document.addEventListener('click', e => {
  if (!e.target.closest('.theme-pop') && !e.target.closest('#themeBtn')) themePop.hidden = true;
});
themePop.addEventListener('click', e => {
  const opt = e.target.closest('.theme-opt');
  if (!opt) return;
  applyTheme(opt.dataset.theme);
  themePop.hidden = true;
  toast(`已切换为「${opt.querySelector('.tname').textContent}」主题`);
});

/* ---------- 光晕跟随鼠标/手指 ---------- */
function updateGlow(x, y) {
  const el = document.elementFromPoint(x, y);
  const btn = el && el.closest('.send,.btn-solid,.pbtn,.pbtn-use,.btn-ghost,.theme-toggle,.ai-toggle');
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  btn.style.setProperty('--mx', `${((x - r.left) / r.width) * 100}%`);
  btn.style.setProperty('--my', `${((y - r.top) / r.height) * 100}%`);
}
document.addEventListener('mousemove', e => updateGlow(e.clientX, e.clientY));

/* ---------- 蝴蝶跟随鼠标（幽紫主题） ---------- */
const bfEl = document.getElementById('butterfly');
let bfX = null, bfY = null;
let bfMouseX = innerWidth * 0.72, bfMouseY = innerHeight * 0.4;
let bfT = 0;
document.addEventListener('mousemove', e => { bfMouseX = e.clientX; bfMouseY = e.clientY; });
function bfLoop() {
  if (document.documentElement.dataset.theme === 'youzi') {
    if (bfX === null) { bfX = bfMouseX; bfY = bfMouseY; }
    bfT++;
    const tx = bfMouseX + 16, ty = bfMouseY - 26;
    bfX += (tx - bfX) * 0.06;
    bfY += (ty - bfY) * 0.06;
    bfEl.style.left = (bfX + Math.sin(bfT * 0.02) * 1.5) + 'px';
    bfEl.style.top = (bfY + Math.cos(bfT * 0.017) * 1.2) + 'px';
    const d = Math.hypot(bfMouseX - bfX, bfMouseY - bfY);
    bfEl.style.opacity = Math.max(.25, 1 - d / 220).toFixed(2);
    bfEl.classList.toggle('near', d < 100);
  }
  requestAnimationFrame(bfLoop);
}
bfLoop();

/* ---------- 霓青 涟漪 ---------- */
const rippleWrap = document.getElementById('qRipple');
let rippleLast = 0;
function spawnRipple(x, y) {
  if (document.documentElement.dataset.theme !== 'niqing') return;
  const now = performance.now();
  if (now - rippleLast < 240) return;
  rippleLast = now;
  const r = document.createElement('i');
  r.className = 'qr';
  r.style.left = x + 'px';
  r.style.top = y + 'px';
  rippleWrap.appendChild(r);
  r.addEventListener('animationend', () => r.remove());
  requestAnimationFrame(() => requestAnimationFrame(() => r.classList.add('go')));
}
document.addEventListener('mousemove', e => spawnRipple(e.clientX, e.clientY));

/* ---------- 触屏适配 ---------- */
function handleTouch(e) {
  const t = e.touches && e.touches[0];
  if (!t) return;
  const x = t.clientX, y = t.clientY;
  bfMouseX = x; bfMouseY = y;
  spawnRipple(x, y);
  const el = document.elementFromPoint(x, y);
  const btn = el && el.closest('.send,.btn-solid,.pbtn,.pbtn-use,.btn-ghost,.theme-toggle,.ai-toggle');
  if (btn) {
    const r = btn.getBoundingClientRect();
    btn.style.setProperty('--mx', `${((x - r.left) / r.width) * 100}%`);
    btn.style.setProperty('--my', `${((y - r.top) / r.height) * 100}%`);
    btn.classList.add('tglow');
  }
}
function clearTouchGlow() {
  document.querySelectorAll('.tglow').forEach(b => b.classList.remove('tglow'));
}
document.addEventListener('touchstart', handleTouch, { passive: true });
document.addEventListener('touchmove', handleTouch, { passive: true });
document.addEventListener('touchend', clearTouchGlow);
document.addEventListener('touchcancel', clearTouchGlow);

/* ---------- 恢复上次未保存的草稿 ---------- */
function restoreDraft() {
  const d = readDraft();
  if (!d || !Array.isArray(d.sents) || d.sents.length === 0) return;
  aiOn = !!d.aiOn;
  docTitleEl.textContent = d.title || '今日灵感';
  sents = d.sents.map(s => ({
    id: ++uid,
    original: s.original,
    polish: s.polish,
    adopted: !!s.adopted
  }));
  sentCountEl.textContent = sents.length;
  sentsEl.innerHTML = '';
  if (sents.length) {
    emptyEl.classList.add('gone');
    emptyEl.style.display = 'none';
  }
  sents.forEach(s => renderSent(s, false));
  if (aiOn) {
    inputEl.value = d.composing || '';
    wlineEl.textContent = '';
  } else {
    wlineEl.textContent = d.composing || '';
    inputEl.value = '';
  }
  autoGrow(inputEl);
  applyModeUI();
  updateCount();
  toast('已恢复上次未保存的草稿 <span class="ok">✓</span>');
}
restoreDraft();

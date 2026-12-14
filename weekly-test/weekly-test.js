'use strict';

const editions = window.weeklyTestEditions;
const requestedId = new URLSearchParams(location.search).get('edition');
const edition = editions.find(item => item.id === requestedId) ?? editions[0];
const isGsb = edition.format === 'gsb';
const storageKey = `xopc-atlas:weekly-test:${edition.id}`;
const outcomes = { passed: '通过', failed: '未通过', blocked: '做不下去', skipped: '未选做' };
const products = { xopc: 'xopc', workbuddy: 'WorkBuddy' };
const preferences = { good: 'Good · xopc 更好', same: 'Same · 差不多', bad: 'Bad · WorkBuddy 更好', uncompared: '未对比', skipped: '未选做' };
const byId = id => document.getElementById(id);
const form = byId('test-form');
const { environment, version, baselineVersion, feedback } = form.elements;
const receiptPreview = byId('receipt-preview');
const receiptText = byId('receipt-text');
const receiptStatus = byId('receipt-status');

function webUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function shareableFixtureUrl(fixture) {
  const url = new URL(fixture, location.href);
  const hostname = url.hostname.replace(/\.$/, '');
  const loopback = hostname === 'localhost' || hostname.endsWith('.localhost')
    || hostname.startsWith('127.') || hostname === '[::1]' || hostname === '0.0.0.0';
  if (!webUrl(url) || loopback) return '';
  url.username = '';
  url.password = '';
  return url.href;
}

function storageUnavailable() {
  byId('storage-status').textContent = '本浏览器无法自动暂存。请在离开页面前复制或下载回执。';
}

function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    storageUnavailable();
    return {};
  }
}

async function copyText(value) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function renderEdition() {
  document.title = `${edition.label} · 每周测试 · xopc Atlas`;
  byId('edition-meta').textContent = `${edition.label} / ${edition.period}`;
  byId('edition-title').textContent = edition.title;
  byId('edition-description').textContent = edition.description;
  if (isGsb) {
    byId('weekly-tagline').textContent = '同一个任务，用 xopc 和 WorkBuddy 各做一次。用实际结果和操作过程判断哪边更好。';
    byId('setup-instructions').textContent = '尽量用同一台设备和同样的素材。每道题按给出的顺序在两款产品里各开一个新对话，发同样的话。先看结果是否正确，再记下你实际等了多久、追问了什么或在哪一步需要接手。';
    byId('gsb-rules').hidden = false;
    byId('version-label').textContent = 'xopc 版本';
    version.placeholder = baselineVersion.placeholder;
    version.maxLength = baselineVersion.maxLength;
    byId('baseline-field').hidden = false;
    baselineVersion.disabled = false;
    baselineVersion.required = true;
    byId('gsb-tally').hidden = false;
  }

  const select = byId('edition-select');
  select.replaceChildren(...editions.map(item => new Option(`${item.label} · ${item.title}`, item.id)));
  select.value = edition.id;
  select.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('edition', select.value);
    url.hash = '';
    location.assign(url);
  });

  const submissionUrl = webUrl(edition.submissionUrl);
  if (submissionUrl) {
    const link = byId('submission-link');
    link.href = submissionUrl;
    link.hidden = false;
    byId('submission-instructions').textContent = '复制回执，打开结果表单粘贴并提交。';
  }
}

function renderPrompt(label, prompt, { copyLabel = '复制任务', localPreview = false } = {}) {
  const box = byId('prompt-template').content.firstElementChild.cloneNode(true);
  box.querySelector('h3').textContent = label;
  const promptElement = box.querySelector('.task-prompt');
  promptElement.textContent = prompt;
  const copyButton = box.querySelector('.copy-prompt');
  copyButton.textContent = copyLabel;
  const status = box.querySelector('.copy-status');
  if (localPreview) {
    copyButton.disabled = true;
    status.textContent = '请从网站打开本期页面，再复制带活动页链接的任务。';
    return box;
  }
  copyButton.addEventListener('click', async () => {
    const copied = await copyText(prompt);
    if (!copied) {
      const range = document.createRange();
      range.selectNodeContents(promptElement);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    status.textContent = copied ? '已复制，可以粘贴到对话。' : '已选中文字，请手动复制。';
  });
  return box;
}

function renderTask(task, index, saved) {
  const card = byId('task-template').content.firstElementChild.cloneNode(true);
  card.id = `task-${task.id}`;
  const title = card.querySelector('.task-title');
  title.id = `${card.id}-title`;
  title.textContent = task.title;
  card.setAttribute('aria-labelledby', title.id);
  card.querySelector('.task-meta').textContent = `第 ${index + 1} 题 · ${task.capability} · ${task.type}`;

  const setup = card.querySelector('.task-setup');
  setup.textContent = task.setup;
  const fixtureUrl = task.fixture ? shareableFixtureUrl(task.fixture) : '';
  if (task.fixture) {
    const link = document.createElement('a');
    link.setAttribute('href', task.fixture);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '查看活动页';
    setup.append(' ', link);
  }
  const order = index % 2 ? ['workbuddy', 'xopc'] : ['xopc', 'workbuddy'];
  if (isGsb) {
    const instruction = document.createElement('p');
    instruction.className = 'weekly-muted';
    instruction.textContent = `先试 ${products[order[0]]}，再试 ${products[order[1]]}。`;
    setup.after(instruction);
  }

  const prompts = card.querySelector('.task-prompts');
  const message = task.prompt.replace('{url}', fixtureUrl || '（网站上的活动页链接）');
  const localPreview = Boolean(task.fixture && !fixtureUrl);
  if (task.followUp) {
    prompts.append(renderPrompt('先发这句话', message, { copyLabel: '复制第一句', localPreview }));
    prompts.append(renderPrompt('等回复后，在同一个对话发这句话', task.followUp, { copyLabel: '复制第二句', localPreview }));
  } else {
    prompts.append(renderPrompt(isGsb ? '两边都发这句话' : '发给 xopc 的话', message, { localPreview }));
  }

  card.querySelector('.task-checks').replaceChildren(...task.checks.map(check => {
    const item = document.createElement('li');
    item.textContent = check;
    return item;
  }));

  const result = isGsb ? renderGsbResult(task, order, saved) : renderSingleResult(task, saved);
  card.querySelector('.task-result').append(result.element);

  const jump = document.createElement('a');
  jump.href = `#${card.id}`;
  jump.textContent = `${index + 1}. ${task.title}`;
  byId('task-links').append(jump);
  byId(task.optional ? 'optional-tasks' : 'tasks').append(card);
  return { task, jump, read: result.read, update: result.update };
}

function validateEvidence(input, value) {
  input.setCustomValidity(value && !webUrl(value) ? '请填写以 https:// 或 http:// 开头的链接。' : '');
}

function renderSingleResult(task, saved) {
  const element = byId('single-result-template').content.firstElementChild.cloneNode(true);
  element.querySelector('.task-outcome').setAttribute('aria-describedby', `task-${task.id}-title`);
  if (task.optional) {
    const skip = element.querySelector('.task-skip');
    skip.hidden = false;
    skip.querySelector('input').disabled = false;
  }
  const radios = [...element.querySelectorAll('input[type=radio]:enabled')];
  radios[0].required = !task.optional;
  const savedOutcome = saved?.outcome || (task.optional ? 'skipped' : '');
  for (const radio of radios) {
    radio.name = `outcome-${task.id}`;
    radio.checked = radio.value === savedOutcome;
  }
  const details = element.querySelector('.task-details');
  const note = element.querySelector('.task-note');
  const noteLabel = element.querySelector('.task-note-label');
  const evidence = element.querySelector('.task-evidence');
  note.value = saved?.note ?? '';
  evidence.value = saved?.evidence ?? '';

  return {
    element,
    read: () => ({
      outcome: radios.find(radio => radio.checked)?.value ?? '',
      note: note.value.trim(),
      evidence: evidence.value.trim(),
    }),
    update(answer) {
      const needsNote = answer.outcome === 'failed' || answer.outcome === 'blocked';
      const skipped = answer.outcome === 'skipped';
      details.hidden = skipped;
      note.disabled = skipped;
      evidence.disabled = skipped;
      note.required = needsNote;
      noteLabel.textContent = needsNote ? '在哪里卡住？实际发生了什么？（必填）' : '补充说明（选填）';
      note.setCustomValidity(needsNote && !answer.note ? '请简单说明实际发生了什么。' : '');
      validateEvidence(evidence, answer.evidence);
      return Boolean(answer.outcome && !skipped && note.validity.valid && evidence.validity.valid);
    },
  };
}

function gsbResult(answer) {
  if (!answer.active) return 'skipped';
  const results = Object.values(answer.outcomes);
  if (results.some(result => !result)) return '';
  return results.includes('blocked') ? 'uncompared' : answer.preference;
}

function renderGsbResult(task, order, saved) {
  const element = byId('gsb-result-template').content.firstElementChild.cloneNode(true);
  const option = element.querySelector('.gsb-optional');
  const toggle = option.querySelector('input');
  option.hidden = !task.optional;
  toggle.checked = saved?.active ?? false;

  const attempt = element.querySelector('.gsb-attempt');
  const judgment = element.querySelector('.gsb-judgment');
  const note = element.querySelector('.gsb-note');
  const noteLabel = element.querySelector('.gsb-note-label');
  const availability = element.querySelector('.gsb-availability');
  const radios = [...judgment.querySelectorAll('input')];
  for (const radio of radios) {
    radio.name = `gsb-${task.id}`;
    radio.checked = radio.value === saved?.preference;
  }
  note.value = saved?.note ?? '';

  const columns = element.querySelector('.gsb-products');
  const inputs = order.map(key => {
    const box = byId('product-result-template').content.firstElementChild.cloneNode(true);
    box.querySelector('.gsb-product-label').textContent = `${products[key]} 结果`;
    box.querySelector('.gsb-evidence-label').textContent = `${products[key]} 回放链接（选填）`;
    const select = box.querySelector('select');
    const evidence = box.querySelector('input');
    select.value = saved?.outcomes?.[key] ?? '';
    evidence.value = saved?.evidence?.[key] ?? '';
    select.addEventListener('input', () => {
      for (const radio of radios) radio.checked = false;
    });
    columns.append(box);
    return { key, select, evidence };
  });

  return {
    element,
    read: () => ({
      active: !task.optional || toggle.checked,
      outcomes: Object.fromEntries(inputs.map(({ key, select }) => [key, select.value])),
      preference: radios.find(radio => radio.checked)?.value ?? '',
      note: note.value.trim(),
      evidence: Object.fromEntries(inputs.map(({ key, evidence }) => [key, evidence.value.trim()])),
    }),
    update(answer) {
      attempt.disabled = !answer.active;
      attempt.hidden = !answer.active;
      const results = Object.values(answer.outcomes);
      const canCompare = results.every(result => result === 'passed' || result === 'failed');
      const blocked = results.includes('blocked');
      judgment.hidden = !canCompare;
      judgment.disabled = !canCompare;
      availability.hidden = canCompare;
      availability.textContent = blocked ? '这题将记为未对比，请说明无法测试的原因。' : '先记录两边结果，再给出 GSB 判断。';
      noteLabel.textContent = blocked ? '无法测试的实际原因（必填）' : '一句实际差异（必填）';
      note.setCustomValidity(answer.note ? '' : '请写一句实际差异或无法测试的原因。');
      for (const { key, evidence } of inputs) validateEvidence(evidence, answer.evidence[key]);
      return Boolean(answer.active && gsbResult(answer) && note.validity.valid && inputs.every(({ evidence }) => evidence.validity.valid));
    },
  };
}

function renderReview() {
  const container = byId('review-content');
  const paragraph = document.createElement('p');
  paragraph.textContent = edition.review?.summary ?? '复核完成后，这里会更新本期结论、问题和可以回看的证据。';
  container.append(paragraph);
  const entries = edition.review?.entries ?? [];
  if (entries.length) {
    const list = document.createElement('ul');
    for (const entry of entries) {
      const item = document.createElement('li');
      item.textContent = entry.text;
      const href = webUrl(entry.url);
      if (href) {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = entry.label ?? '查看回放';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.append(' ', link);
      }
      list.append(item);
    }
    container.append(list);
  }
}

const draft = loadDraft();
environment.value = draft.environment ?? '';
version.value = draft.version ?? '';
baselineVersion.value = draft.baselineVersion ?? '';
feedback.value = draft.feedback ?? '';
renderEdition();
renderReview();
const taskViews = edition.tasks.map((task, index) => renderTask(task, index, draft.answers?.[task.id]));
const optionalCount = edition.tasks.filter(task => task.optional).length;
const requiredCount = taskViews.length - optionalCount;
byId('optional-section').hidden = optionalCount === 0;

function readResults() {
  return {
    environment: environment.value,
    version: version.value.trim(),
    ...(isGsb ? { baselineVersion: baselineVersion.value.trim() } : {}),
    feedback: feedback.value.trim(),
    answers: Object.fromEntries(taskViews.map(({ task, read }) => [task.id, read()])),
  };
}

function gsbTally(answers) {
  const counts = { good: 0, same: 0, bad: 0, uncompared: 0 };
  for (const answer of answers) {
    const result = gsbResult(answer);
    if (Object.hasOwn(counts, result)) counts[result] += 1;
  }
  const compared = counts.good + counts.same + counts.bad;
  return `Good ${counts.good} · Same ${counts.same} · Bad ${counts.bad} · 已对比 ${compared} · 未对比 ${counts.uncompared}`;
}

function updateProgress(results) {
  let requiredDone = 0;
  let optionalDone = 0;
  const completed = [];
  for (const { task, jump, update } of taskViews) {
    const answer = results.answers[task.id];
    const done = update(answer);
    jump.classList.toggle('recorded', done);
    if (!done) continue;
    completed.push(answer);
    if (task.optional) optionalDone += 1;
    else requiredDone += 1;
  }
  version.setCustomValidity(results.version ? '' : '请填写实测版本，找不到可以填「未知」。');
  if (isGsb) {
    baselineVersion.setCustomValidity(results.baselineVersion ? '' : '请填写 WorkBuddy 版本，找不到可以填「未知」。');
    byId('gsb-tally').textContent = gsbTally(completed);
  }
  byId('progress').max = requiredCount;
  byId('progress').value = requiredDone;
  const requiredText = `必做 ${requiredDone} / ${requiredCount}`;
  const text = optionalCount ? `${requiredText} · 选做 ${optionalDone} / ${optionalCount}` : requiredText;
  if (byId('progress-text').textContent !== text) byId('progress-text').textContent = text;
}

function formatReceipt() {
  const results = readResults();
  const lines = [
    `xopc 每周测试｜${edition.label}｜${edition.title}`,
    `测试期次 ${edition.id} · 测试端 ${results.environment}`,
  ];
  if (isGsb) {
    lines.push(`xopc 版本 ${results.version} · WorkBuddy 版本 ${results.baselineVersion}`);
    lines.push(gsbTally(Object.values(results.answers)));
  } else {
    lines[1] += ` · 实测版本 ${results.version}`;
  }
  for (const [index, task] of edition.tasks.entries()) {
    const answer = results.answers[task.id];
    if (isGsb) {
      const result = gsbResult(answer);
      lines.push('', `${index + 1}. ${task.title}｜${preferences[result]} (${task.id})`);
      if (result === 'skipped') continue;
      for (const [key, product] of Object.entries(products)) {
        const outcome = answer.outcomes[key];
        lines.push(`${product} ${outcome === 'blocked' ? '无法测试' : outcomes[outcome]}`);
        if (answer.evidence[key]) lines.push(`${product} 回放 ${answer.evidence[key]}`);
      }
      lines.push(`实际体验 ${answer.note}`);
      continue;
    }
    lines.push('', `${index + 1}. ${task.title}｜${outcomes[answer.outcome]} (${task.id})`);
    if (answer.outcome === 'skipped') continue;
    if (answer.note) lines.push(`说明 ${answer.note}`);
    if (answer.evidence) lines.push(`证据 ${answer.evidence}`);
  }
  if (results.feedback) lines.push('', `最困惑的一步 ${results.feedback}`);
  return lines.join('\n');
}

form.addEventListener('input', () => {
  const results = readResults();
  updateProgress(results);
  receiptPreview.hidden = true;
  receiptStatus.textContent = '';
  try {
    localStorage.setItem(storageKey, JSON.stringify(results));
  } catch {
    storageUnavailable();
  }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const receipt = formatReceipt();
  receiptText.value = receipt;
  receiptPreview.hidden = false;
  if (await copyText(receipt)) {
    receiptStatus.textContent = '回执已复制，可以粘贴发送。';
  } else {
    receiptText.focus();
    receiptText.select();
    receiptStatus.textContent = '回执已选中，请手动复制，或点击下载回执。';
  }
});

byId('download').addEventListener('click', () => {
  if (!form.reportValidity()) return;
  receiptText.value = formatReceipt();
  receiptPreview.hidden = false;
  const download = document.createElement('a');
  download.href = URL.createObjectURL(new Blob([receiptText.value], { type: 'text/plain;charset=utf-8' }));
  download.download = `xopc-${edition.id}-result.txt`;
  download.click();
  setTimeout(() => URL.revokeObjectURL(download.href), 1000);
  receiptStatus.textContent = '已生成回执文件。';
});

updateProgress(readResults());
byId('weekly-content').hidden = false;
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

const anchors = [...document.querySelectorAll('[data-step-panel]')];
const readHash = () => location.hash.slice(1);
const scenes = [...document.querySelectorAll('[data-scene]')];
const sceneLinks = [...document.querySelectorAll('[data-scene-link]')];
const locations = [...document.querySelectorAll('[data-course-location]')];
if (locations.length) {
  const query = new URLSearchParams(location.search);
  const position = `${query.get('from')}/${query.get('step')}`;
  const active = locations.find(item => item.dataset.courseLocation === position) ?? locations.find(item => item.hasAttribute('data-default-location'));
  for (const item of locations) item.hidden = item !== active;
}

function showPosition() {
  const target = anchors.find(panel => panel.id === readHash());
  const requestedScene = new URLSearchParams(location.search).get('case');
  const scene = target?.closest('[data-scene]') ?? scenes.find(section => section.dataset.scene === requestedScene) ?? scenes[0];
  for (const section of scenes) section.hidden = section !== scene;
  for (const link of sceneLinks) {
    if (link.dataset.sceneLink === scene?.dataset.scene) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const track of document.querySelectorAll('[data-course-track]')) {
    const panels = [...track.querySelectorAll('[data-step-panel]')];
    const active = panels.includes(target) ? target : panels[0];
    for (const panel of panels) panel.hidden = panel !== active;
    for (const link of track.querySelectorAll('[data-step-link]')) {
      if (link.dataset.stepLink === active.id) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    }
  }
  return target;
}

const initial = showPosition();
if (initial) requestAnimationFrame(() => initial.scrollIntoView({ block: 'nearest' }));
window.addEventListener('hashchange', showPosition);
for (const link of document.querySelectorAll('[data-step-link], [data-next-step]')) {
  link.addEventListener('click', (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const hash = link.hash;
    if (location.hash !== hash) history.pushState(null, '', hash);
    showPosition()?.focus({ preventScroll: !link.hasAttribute('data-next-step') });
  });
}

for (const group of document.querySelectorAll('[data-agent-samples]')) {
  const samples = [...group.querySelectorAll('[data-agent-sample]')];
  const controls = group.querySelector('[data-agent-switch]');
  controls.hidden = false;
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', '对照 Agent');
  const buttons = samples.map(sample => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = sample.dataset.agentLabel;
    button.addEventListener('click', () => choose(sample));
    controls.append(button);
    return button;
  });
  function choose(selected) {
    samples.forEach((sample, index) => {
      sample.hidden = sample !== selected;
      buttons[index].setAttribute('aria-pressed', String(sample === selected));
    });
  }
  choose(samples[0]);
}

for (const map of document.querySelectorAll('[data-course-map]')) {
  const radios = [...map.querySelectorAll('input[name="atlas-product"]')];
  const nodes = [...map.querySelectorAll('[data-map-products]')];
  function paint() {
    const value = radios.find(radio => radio.checked)?.value;
    for (const node of nodes) node.classList.toggle('on-path', node.dataset.mapProducts.split(' ').includes(value));
    for (const detail of map.querySelectorAll('[data-product-detail]')) detail.hidden = detail.dataset.productDetail !== value;
  }
  for (const radio of radios) radio.addEventListener('change', paint);
  paint();
}

for (const form of document.querySelectorAll('[data-course-question]')) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const answer = new FormData(form);
    const correct = answer.get('cause') === form.dataset.cause && answer.get('evidence') === form.dataset.evidence;
    const status = form.querySelector('[role="status"]');
    status.textContent = correct ? '判断和证据都匹配。展开解析核对推理过程。' : '原因或证据还需要复核。先看本题提示，再试一次。';
    status.dataset.result = correct ? 'correct' : 'retry';
  });
}

for (const button of document.querySelectorAll('[data-copy-study]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const text = document.getElementById(button.dataset.copyStudy);
    const result = button.parentElement.querySelector('[role="status"]');
    try {
      await navigator.clipboard.writeText(text.value);
      result.textContent = '已复制。可以粘贴到你的 Ada 对话。';
    } catch {
      text.focus();
      text.select();
      result.textContent = '请复制已选中的内容。';
    }
  });
}

const search = document.querySelector('[data-course-search]');
if (search) {
  search.hidden = false;
  const input = search.querySelector('input');
  const entries = [...document.querySelectorAll('[data-module-entry]')];
  const status = search.querySelector('[role="status"]');
  input.addEventListener('input', () => {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    for (const item of entries) {
      const text = `${item.textContent} ${item.dataset.moduleEntry}`.toLowerCase();
      item.hidden = terms.some(term => !text.includes(term));
    }
    status.textContent = terms.length ? `${entries.filter(item => !item.hidden).length} 个匹配模块` : '';
  });
}

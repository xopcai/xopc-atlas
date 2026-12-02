import { createExtensionClient } from '@xopcai/extension-ui-sdk';

const client = createExtensionClient();
const title = document.querySelector('#title');
const save = document.querySelector('#save');
const status = document.querySelector('#status');
const articles = document.querySelector('#articles');
let pending;

function articleItem(record) {
  const item = document.createElement('li');
  item.textContent = record.data.title;
  return item;
}

async function addArticle() {
  const value = title.value.trim();
  if (!value || save.disabled) return;
  title.disabled = save.disabled = true;
  status.textContent = '正在保存…';
  try {
    if (pending?.data.title !== value) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const id = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      pending = { recordId: id, clientMutationId: id, data: { title: value, status: 'todo' } };
    }
    const { record, queuedOffline } = await client.records.upsert('articles', pending);
    articles.prepend(articleItem(record));
    pending = undefined;
    title.value = '';
    status.textContent = queuedOffline ? '已离线保存，等待同步' : '已加入阅读清单';
  } catch {
    status.textContent = '保存结果未确认。重试相同标题会沿用本次操作标识。';
  } finally {
    title.disabled = save.disabled = false;
    title.focus();
  }
}

try {
  await client.whenReady();
  const { records } = await client.records.list('articles', { limit: 20 });
  articles.replaceChildren(...records.map(articleItem));
  save.addEventListener('click', () => void addArticle());
  title.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) void addArticle();
  });
  title.disabled = save.disabled = false;
  status.textContent = '可以加入阅读条目';
} catch {
  status.textContent = '无法读取清单，请在应用工坊或已安装应用中打开，并检查集合与权限。';
}

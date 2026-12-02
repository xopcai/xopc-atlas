if (navigator.clipboard?.writeText) {
  for (const button of document.querySelectorAll('[data-copy-app-code]')) {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const container = button.closest('.app-doc-code');
      const status = container.querySelector('[role="status"]');
      try {
        await navigator.clipboard.writeText(container.querySelector('code').textContent);
        status.textContent = '已复制';
      } catch {
        status.textContent = '可选中上方代码手动复制';
      }
    });
  }
}

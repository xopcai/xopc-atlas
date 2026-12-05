function revealLinkedBlock() {
  const id = location.hash.slice(1);
  const block = document.getElementById(id);
  if (block?.classList.contains('agent-prompt-block')) {
    block.open = true;
    return;
  }
  const group = block?.closest('[data-agent-tool-group]');
  if (group) {
    group.open = true;
    block.scrollIntoView();
  }
}

revealLinkedBlock();
window.addEventListener('hashchange', revealLinkedBlock);

for (const toolset of document.querySelectorAll('[data-agent-toolset]')) {
  const filter = toolset.querySelector('[data-agent-filter]');
  const search = filter.querySelector('input');
  const status = filter.querySelector('[role="status"]');
  const groups = [...toolset.querySelectorAll('[data-agent-tool-group]')].map(group => ({
    group, open: group.open, tools: [...group.querySelectorAll('[data-agent-tool]')].map(tool => ({
      tool, text: tool.textContent.toLowerCase(),
    })),
  }));
  filter.hidden = false;
  search.addEventListener('input', () => {
    const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let total = 0;
    for (const { group, tools, open } of groups) {
      let visible = 0;
      for (const { tool, text } of tools) {
        tool.hidden = !words.every(word => text.includes(word));
        if (!tool.hidden) visible++;
      }
      group.hidden = !visible;
      group.open = words.length > 0 || open;
      total += visible;
    }
    status.textContent = words.length ? `找到 ${total} 个工具` : '';
  });
}

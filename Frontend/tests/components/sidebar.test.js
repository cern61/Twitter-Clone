import { describe, expect, it } from 'vitest';
import { renderSidebar } from '../../src/components/Sidebar.js';

function activeLinks(html) {
  const container = document.createElement('div');
  container.innerHTML = html;
  return [...container.querySelectorAll('.nav-item.active')]
    .map(link => link.getAttribute('href'));
}

describe('renderSidebar', () => {
  it('varsayılan olarak Ana Sayfa aktiftir', () => {
    expect(activeLinks(renderSidebar())).toEqual(['#home']);
  });

  it('verilen sayfayı tek başına aktif yapar', () => {
    expect(activeLinks(renderSidebar('messages'))).toEqual(['#messages']);
  });
});

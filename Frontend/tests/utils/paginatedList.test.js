import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPaginatedList, createStatus } from '../../src/utils/paginatedList.js';

// Sayfa sayfa yüklenen listeler için ortak yardımcı: ilk yükleme, sonraki sayfa, boş liste,
// boş sayfaları atlama, hatalar, eski istekler, çift tıklama ve "daha fazla" butonu.

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const page = (ids, nextCursor = null) => ({ items: ids.map(id => ({ id })), nextCursor });

let container;
let moreButton;
let fetchPage;

function createList(options = {}) {
  return createPaginatedList({
    container,
    moreButton,
    fetchPage,
    renderItems: items => items.forEach(item => {
      const element = document.createElement('div');
      element.className = 'item';
      element.dataset.id = item.id;
      container.appendChild(element);
    }),
    itemSelector: '.item',
    renderEmpty: list => list.appendChild(createStatus('Boş liste')),
    loadingText: 'Yükleniyor listesi...',
    errorPrefix: 'Yüklenemedi',
    moreButtonText: 'Daha Fazla',
    ...options
  });
}

const ids = () => [...container.querySelectorAll('.item')].map(item => item.dataset.id);
const statuses = () => [...container.querySelectorAll('.feed-status')].map(status => status.textContent);

beforeEach(() => {
  document.body.innerHTML = '<section id="list"><p>ilk içerik</p></section><button id="more" hidden>Daha Fazla</button>';
  container = document.querySelector('#list');
  moreButton = document.querySelector('#more');
  fetchPage = vi.fn();
});

describe('createStatus', () => {
  it('feed-status paragrafı oluşturur, metni HTML olarak yorumlamaz', () => {
    const status = createStatus('<b>x</b>');

    expect(status.tagName).toBe('P');
    expect(status.className).toBe('feed-status');
    expect(status.textContent).toBe('<b>x</b>');
    expect(status.children).toHaveLength(0);
  });
});

describe('createPaginatedList: ilk yükleme', () => {
  it('yükleniyor yazısını gösterir, butonu gizleyip kapatır, sonra öğeleri çizer', async () => {
    const request = deferred();
    fetchPage.mockReturnValueOnce(request.promise);
    moreButton.hidden = false;
    const list = createList();

    const loading = list.load();

    expect(fetchPage).toHaveBeenCalledWith(null);
    expect(container.children).toHaveLength(1);
    expect(statuses()).toEqual(['Yükleniyor listesi...']);
    expect(moreButton.hidden).toBe(true);
    expect(moreButton.disabled).toBe(true);
    expect(moreButton.textContent).toBe('Yükleniyor...');

    request.resolve(page(['a', 'b'], 'c1'));
    await loading;

    expect(container.children).toHaveLength(2);
    expect(ids()).toEqual(['a', 'b']);
    expect(moreButton.hidden).toBe(false);
    expect(moreButton.disabled).toBe(false);
    expect(moreButton.textContent).toBe('Daha Fazla');
  });

  it('renderItems ilk yüklemede loadMore=false ve kapsayıcıyla çağrılır', async () => {
    const renderItems = vi.fn();
    fetchPage.mockResolvedValueOnce(page(['a']));

    await createList({ renderItems }).load();

    expect(renderItems).toHaveBeenCalledWith([{ id: 'a' }], { loadMore: false, container });
  });

  it('sonraki sayfa yoksa buton gizli kalır', async () => {
    fetchPage.mockResolvedValueOnce(page(['a']));

    await createList().load();

    expect(moreButton.hidden).toBe(true);
    expect(moreButton.disabled).toBe(false);
  });

  it('liste boşsa renderEmpty çağrılır', async () => {
    fetchPage.mockResolvedValueOnce(page([]));

    await createList().load();

    expect(container.children).toHaveLength(1);
    expect(statuses()).toEqual(['Boş liste']);
  });

  it('renderLoading verilirse yükleniyor görünümünü o çizer', () => {
    fetchPage.mockReturnValueOnce(new Promise(() => {}));

    createList({ renderLoading: target => { target.textContent = 'düz metin'; } }).load();

    expect(container.textContent).toBe('düz metin');
    expect(container.children).toHaveLength(0);
  });

  it('başarılı yüklemeden sonra onLoaded çağrılır, hatada çağrılmaz', async () => {
    const onLoaded = vi.fn(() => expect(ids()).toEqual(['a']));
    const list = createList({ onLoaded });

    fetchPage.mockResolvedValueOnce(page(['a']));
    await list.load();
    expect(onLoaded).toHaveBeenCalledTimes(1);

    fetchPage.mockRejectedValueOnce(new Error('x'));
    await list.load();
    expect(onLoaded).toHaveBeenCalledTimes(1);
  });

  it('buton yoksa da çalışır', async () => {
    moreButton = null;
    fetchPage.mockResolvedValueOnce(page(['a'], 'c1')).mockResolvedValueOnce(page(['b']));
    const list = createList();

    await list.load();
    await list.load(true);

    expect(ids()).toEqual(['a', 'b']);
  });
});

describe('createPaginatedList: sonraki sayfa', () => {
  it('son cursor ile ister ve öğeleri sona ekler', async () => {
    const renderItems = vi.fn(items => items.forEach(item => {
      container.insertAdjacentHTML('beforeend', `<div class="item" data-id="${item.id}"></div>`);
    }));
    fetchPage
      .mockResolvedValueOnce(page(['a'], 'c1'))
      .mockResolvedValueOnce(page(['b'], 'c2'))
      .mockResolvedValueOnce(page(['c']));
    const list = createList({ renderItems });

    await list.load();
    await list.load(true);
    await list.load(true);

    expect(fetchPage.mock.calls).toEqual([[null], ['c1'], ['c2']]);
    expect(ids()).toEqual(['a', 'b', 'c']);
    expect(renderItems).toHaveBeenLastCalledWith([{ id: 'c' }], { loadMore: true, container });
    expect(moreButton.hidden).toBe(true);
  });

  it('sayfa kalmadıysa istek atmaz', async () => {
    fetchPage.mockResolvedValueOnce(page(['a']));
    const list = createList();

    await list.load();
    await list.load(true);

    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('ilk yüklemeden önce sonraki sayfa istenmez', async () => {
    await createList().load(true);

    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('filterItems öğeleri kapsayıcıyla birlikte süzer', async () => {
    const filterItems = vi.fn((items, list) => {
      const existing = new Set([...list.querySelectorAll('.item')].map(item => item.dataset.id));
      return items.filter(item => !existing.has(item.id));
    });
    fetchPage.mockResolvedValueOnce(page(['a', 'b'], 'c1')).mockResolvedValueOnce(page(['b', 'c']));
    const list = createList({ filterItems });

    await list.load();
    await list.load(true);

    expect(filterItems).toHaveBeenLastCalledWith([{ id: 'b' }, { id: 'c' }], container);
    expect(ids()).toEqual(['a', 'b', 'c']);
  });

  it('eklenen sayfada öğe yoksa ve liste boş kaldıysa boş durum gösterilir', async () => {
    fetchPage.mockResolvedValueOnce(page([], 'c1')).mockResolvedValueOnce(page([]));
    const list = createList();

    await list.load();
    expect(statuses()).toEqual(['Boş liste']);

    await list.load(true);
    expect(statuses()).toEqual(['Boş liste']);
  });

  it('listede öğe varken önceki bilgi satırı kaldırılır, boş durum eklenmez', async () => {
    fetchPage.mockResolvedValueOnce(page(['a'], 'c1')).mockResolvedValueOnce(page([]));
    const list = createList();

    await list.load();
    container.appendChild(createStatus('eski hata'));
    await list.load(true);

    expect(ids()).toEqual(['a']);
    expect(statuses()).toEqual([]);
  });
});

describe('createPaginatedList: boş sayfaları atlama', () => {
  const onlyEven = items => items.filter(item => item.id % 2 === 0);

  it('skipEmptyPages açıkken süzülünce boş kalan sayfalar atlanır', async () => {
    fetchPage
      .mockResolvedValueOnce({ items: [{ id: 1 }], nextCursor: 'c1' })
      .mockResolvedValueOnce({ items: [{ id: 3 }], nextCursor: 'c2' })
      .mockResolvedValueOnce({ items: [{ id: 4 }], nextCursor: 'c3' });

    await createList({ filterItems: onlyEven, skipEmptyPages: true }).load();

    expect(fetchPage.mock.calls).toEqual([[null], ['c1'], ['c2']]);
    expect(ids()).toEqual(['4']);
    expect(moreButton.hidden).toBe(false);
  });

  it('bütün sayfalar boşsa son sayfada durur ve boş durumu gösterir', async () => {
    fetchPage
      .mockResolvedValueOnce({ items: [{ id: 1 }], nextCursor: 'c1' })
      .mockResolvedValueOnce({ items: [{ id: 3 }], nextCursor: null });

    await createList({ filterItems: onlyEven, skipEmptyPages: true }).load();

    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(statuses()).toEqual(['Boş liste']);
    expect(moreButton.hidden).toBe(true);
  });

  it('kapalıyken (varsayılan) boş sayfada durur, butonu gösterir', async () => {
    fetchPage.mockResolvedValueOnce({ items: [{ id: 1 }], nextCursor: 'c1' });

    await createList({ filterItems: onlyEven }).load();

    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(statuses()).toEqual(['Boş liste']);
    expect(moreButton.hidden).toBe(false);
  });

  it('atlama sırasında sonuç geçersiz olursa sonraki sayfa istenmez', async () => {
    let stale = false;
    fetchPage.mockImplementationOnce(async () => {
      stale = true;
      return { items: [{ id: 1 }], nextCursor: 'c1' };
    });

    await createList({ filterItems: onlyEven, skipEmptyPages: true, isStale: () => stale }).load();

    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(statuses()).toEqual(['Yükleniyor listesi...']);
  });
});

describe('createPaginatedList: hatalar', () => {
  it('ilk yüklemede hata listenin yerine yazılır', async () => {
    fetchPage.mockRejectedValueOnce(new Error('Sunucu hatası'));

    await createList().load();

    expect(container.children).toHaveLength(1);
    expect(statuses()).toEqual(['Yüklenemedi: Sunucu hatası']);
    expect(moreButton.hidden).toBe(true);
    expect(moreButton.disabled).toBe(false);
    expect(moreButton.textContent).toBe('Daha Fazla');
  });

  it('sonraki sayfada hata listenin sonuna eklenir, cursor korunur', async () => {
    fetchPage
      .mockResolvedValueOnce(page(['a'], 'c1'))
      .mockRejectedValueOnce(new Error('Zaman aşımı'))
      .mockRejectedValueOnce(new Error('Yine'))
      .mockResolvedValueOnce(page(['b']));
    const list = createList();

    await list.load();
    await list.load(true);

    expect(ids()).toEqual(['a']);
    expect(container.lastElementChild.textContent).toBe('Yüklenemedi: Zaman aşımı');
    expect(moreButton.hidden).toBe(false);
    expect(moreButton.disabled).toBe(false);

    await list.load(true);
    expect(statuses()).toEqual(['Yüklenemedi: Yine']);

    await list.load(true);
    expect(fetchPage.mock.calls.slice(1)).toEqual([['c1'], ['c1'], ['c1']]);
    expect(ids()).toEqual(['a', 'b']);
    expect(statuses()).toEqual([]);
  });

  it('çizim sırasında oluşan hata da gösterilir', async () => {
    fetchPage.mockResolvedValueOnce(page(['a']));

    await createList({ renderItems: () => { throw new Error('çizim'); } }).load();

    expect(statuses()).toEqual(['Yüklenemedi: çizim']);
  });
});

describe('createPaginatedList: eski istekler', () => {
  it('yeni ilk yükleme eski sonucu ve cursor\'ını geçersiz kılar', async () => {
    const first = deferred();
    fetchPage.mockReturnValueOnce(first.promise).mockResolvedValueOnce(page(['yeni'], 'c-yeni'));
    const list = createList();

    const old = list.load();
    await list.load();
    first.resolve(page(['eski'], 'c-eski'));
    await old;

    expect(ids()).toEqual(['yeni']);

    fetchPage.mockResolvedValueOnce(page([]));
    await list.load(true);
    expect(fetchPage).toHaveBeenLastCalledWith('c-yeni');
  });

  it('eski isteğin hatası yazılmaz, butonu da açmaz', async () => {
    const first = deferred();
    const second = deferred();
    fetchPage.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const list = createList();

    const old = list.load();
    const fresh = list.load();
    first.reject(new Error('eski'));
    await old;

    expect(statuses()).toEqual(['Yükleniyor listesi...']);
    expect(moreButton.disabled).toBe(true);

    second.resolve(page(['a']));
    await fresh;
    expect(ids()).toEqual(['a']);
    expect(moreButton.disabled).toBe(false);
  });

  it('kapsayıcı sayfadan kalktıysa sonuç ve hata yazılmaz, onLoaded çağrılmaz', async () => {
    const onLoaded = vi.fn();
    const request = deferred();
    fetchPage.mockReturnValueOnce(request.promise);
    const list = createList({ onLoaded });

    const loading = list.load();
    container.remove();
    request.resolve(page(['a']));
    await loading;

    expect(ids()).toEqual([]);
    expect(onLoaded).not.toHaveBeenCalled();

    fetchPage.mockRejectedValueOnce(new Error('x'));
    await list.load();
    expect(statuses()).toEqual(['Yükleniyor listesi...']);
  });

  it('isStale true dönerse sonuç ve hata yazılmaz', async () => {
    let stale = false;
    const first = deferred();
    fetchPage.mockReturnValueOnce(first.promise);
    const list = createList({ isStale: () => stale });

    const loading = list.load();
    stale = true;
    first.resolve(page(['a']));
    await loading;
    expect(ids()).toEqual([]);

    fetchPage.mockRejectedValueOnce(new Error('x'));
    await list.load();
    expect(statuses()).toEqual(['Yükleniyor listesi...']);
  });

  it('buton sayfadan kalktıysa eski metne döndürülmez', async () => {
    const request = deferred();
    fetchPage.mockReturnValueOnce(request.promise);
    const list = createList();

    const loading = list.load();
    moreButton.remove();
    request.resolve(page(['a']));
    await loading;

    expect(moreButton.textContent).toBe('Yükleniyor...');
  });

  it('reset devam eden isteği geçersiz kılar, cursor\'ı ve butonu sıfırlar', async () => {
    const request = deferred();
    fetchPage.mockResolvedValueOnce(page(['a'], 'c1')).mockReturnValueOnce(request.promise);
    const list = createList();
    await list.load();

    const loading = list.load(true);
    list.reset();
    request.resolve(page(['b'], 'c2'));
    await loading;

    expect(ids()).toEqual(['a']);
    expect(moreButton.disabled).toBe(false);
    expect(moreButton.textContent).toBe('Daha Fazla');

    await list.load(true);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('her liste kendi durumunu tutar', async () => {
    const otherContainer = document.createElement('section');
    document.body.appendChild(otherContainer);
    const otherFetch = vi.fn().mockResolvedValueOnce(page([], 'x1')).mockResolvedValueOnce(page([]));
    const other = createPaginatedList({
      container: otherContainer, fetchPage: otherFetch, renderItems: () => {}, itemSelector: '.item',
      errorPrefix: 'Hata', moreButtonText: 'Diğer'
    });
    fetchPage.mockResolvedValueOnce(page(['a'], 'c1'));

    await createList().load();
    await other.load();
    await other.load(true);

    expect(otherFetch).toHaveBeenLastCalledWith('x1');
    expect(otherContainer.textContent).toBe('');
  });
});

describe('createPaginatedList: çift tıklama', () => {
  it('yükleme sürerken sonraki sayfa isteği yok sayılır', async () => {
    const request = deferred();
    fetchPage.mockResolvedValueOnce(page(['a'], 'c1')).mockReturnValueOnce(request.promise);
    const list = createList();
    await list.load();

    const first = list.load(true);
    await list.load(true);
    await list.load(true);

    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(moreButton.disabled).toBe(true);
    expect(moreButton.textContent).toBe('Yükleniyor...');

    request.resolve(page(['b']));
    await first;
    expect(ids()).toEqual(['a', 'b']);
    expect(moreButton.disabled).toBe(false);
  });

  it('ilk yükleme sürerken sonraki sayfa istenmez', async () => {
    fetchPage.mockReturnValueOnce(new Promise(() => {}));
    const list = createList();

    list.load();
    await list.load(true);
    await flush();

    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});

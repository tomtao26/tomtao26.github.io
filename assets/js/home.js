(() => {
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const groups = all('.year-group');
  const papers = all('.paper');
  const query = $('#query');
  const topic = $('#topic');
  const filters = $('#filters');
  const toggle = $('.search-toggle');
  const working = $('#working-papers');

  function render() {
    const terms = query.value.trim().toLowerCase().split(/\s+/);
    let count = 0;
    papers.forEach(p => {
      const search = [p.textContent, p.dataset.year, 'Yixin Tao 陶亦心'].join(' ').toLowerCase();
      p.hidden = (!!topic.value && topic.value !== p.dataset.topic) ||
        !terms.every(term => search.includes(term));
      if (!p.hidden) count++;
    });
    groups.forEach(g => g.hidden = !g.querySelector('.paper:not([hidden])'));
    working.hidden = !working.querySelector('.year-group:not([hidden])');
    $('#results').textContent = count + (count === 1 ? ' result' : ' results');
    $('#empty').hidden = count > 0;
  }
  function resetSearch() {
    query.value = topic.value = '';
    render();
  }
  // Keep the section reachable even when the current filters exclude every draft.
  all('a[href="#working-papers"]').forEach(link => {
    link.onclick = () => { if (working.hidden) resetSearch(); };
  });
  addEventListener('hashchange', () => {
    if (location.hash === '#working-papers' && working.hidden) {
      resetSearch();
      working.scrollIntoView();
    }
  });
  toggle.hidden = false;
  toggle.onclick = () => {
    filters.hidden = !filters.hidden;
    toggle.setAttribute('aria-expanded', !filters.hidden);
    if (!filters.hidden) {
      query.focus();
    } else {
      resetSearch();
      toggle.focus();
    }
  };
  filters.onkeydown = e => { if (e.key === 'Escape') toggle.click(); };
  query.oninput = topic.onchange = render;
  resetSearch();

  if (navigator.clipboard) {
    const copy = $('#copy');
    copy.hidden = false;
    let timeout;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(copy.previousElementSibling.textContent);
        $('#copied').textContent = 'Copied';
      } catch {
        $('#copied').textContent = 'Please copy manually';
      }
      clearTimeout(timeout);
      timeout = setTimeout(() => $('#copied').textContent = '', 2200);
    };
  }
})();

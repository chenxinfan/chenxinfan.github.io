// 图片懒加载
document.addEventListener('DOMContentLoaded', function() {
    const images = document.querySelectorAll('img[data-src]');
    
    const imageObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.dataset.src;
                img.classList.add('loaded');
                observer.unobserve(img);
            }
        });
    });
    
    images.forEach(img => imageObserver.observe(img));
});

// 搜索页
document.addEventListener('DOMContentLoaded', function() {
    const form = document.querySelector('.search-form');
    if (!form) return;
    form.hidden = false;
    const input = form.querySelector('.search-input');
    const results = document.querySelector('.search-results');
    const status = document.querySelector('.search-status');
    const more = document.querySelector('.search-more');
    const batchSize = 20;
    let index;
    let loading = false;
    let editing = false;
    let composing = false;
    let matches = [];
    let terms = [];
    let visible = 0;

    async function loadIndex() {
        loading = true;
        try {
            const response = await fetch('search.json');
            if (!response.ok) throw new Error(String(response.status));
            index = (await response.json()).map(prepareSearchDocument);
        } catch {
            if (input.value.trim()) (status || results).textContent = '搜索索引加载失败，请重新搜索。';
            return;
        } finally {
            loading = false;
        }
        updateResults();
    }

    function updateResults() {
        if (composing) return;
        const keyword = input.value.trim();
        results.replaceChildren();
        if (status) status.textContent = '';
        if (more) more.hidden = true;
        if (!keyword) return;
        if (!index) {
            (status || results).textContent = '正在加载搜索索引…';
            if (!loading) loadIndex();
            return;
        }
        terms = [...new Set(keyword.toLowerCase().split(/\s+/u))];
        matches = [];
        visible = 0;
        for (const item of index) {
            const score = searchScore(item, terms);
            if (score) matches.push({ item, score });
        }
        matches.sort((a, b) => b.score - a.score);
        if (!matches.length) {
            (status || results).textContent = '未找到相关内容';
            return;
        }
        appendBatch(false);
    }

    function appendBatch(focusNew) {
        const end = more ? Math.min(visible + batchSize, matches.length) : matches.length;
        const firstLink = renderResults(results, matches.slice(visible, end), terms);
        visible = end;
        if (more) more.hidden = visible >= matches.length;
        if (status) status.textContent = visible < matches.length
            ? `找到 ${matches.length} 篇，已显示 ${visible} 篇。` : `找到 ${matches.length} 篇。`;
        if (focusNew && firstLink) firstLink.focus();
    }
    if (more) more.addEventListener('click', () => appendBatch(true));

    function rememberQuery() {
        const url = new URL(window.location.href);
        const keyword = input.value.trim();
        if (keyword) url.searchParams.set('query', keyword);
        else url.searchParams.delete('query');
        if (url.href === window.location.href) return;
        // 首次编辑保留上一条查询，当前输入过程共用一个历史条目。
        if (editing) window.history.replaceState(null, '', url);
        else window.history.pushState(null, '', url);
        editing = true;
    }

    function restoreQuery() {
        editing = false;
        input.value = new URLSearchParams(window.location.search).get('query') || '';
        updateResults();
    }

    function onInput(event) {
        if (composing || event.isComposing) return;
        rememberQuery();
        updateResults();
    }
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', event => {
        composing = false;
        onInput(event);
    });
    input.addEventListener('input', onInput);
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (composing) return;
        rememberQuery();
        editing = false;
        updateResults();
    });
    window.addEventListener('popstate', restoreQuery);
    restoreQuery();
});

// 代码块复制功能
document.addEventListener('DOMContentLoaded', function() {
    const codeBlocks = document.querySelectorAll('pre code');
    
    codeBlocks.forEach(block => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-live', 'polite');
        button.textContent = '复制';
        button.className = 'copy-button';
        const toolbar = document.createElement('div');
        toolbar.className = 'code-tools';
        toolbar.append(button);
        block.parentElement.before(toolbar);
        
        let resetLabel;
        button.addEventListener('click', async function() {
            try {
                await navigator.clipboard.writeText(block.textContent);
                button.textContent = '已复制';
            } catch {
                const range = document.createRange();
                range.selectNodeContents(block);
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);
                button.textContent = '已选中，请手动复制';
            }
            clearTimeout(resetLabel);
            resetLabel = setTimeout(() => {
                button.textContent = '复制';
            }, 2000);
        });
    });
});

// 读者打开评论面板后才连接 Giscus，同一篇文章只装入一次脚本。
document.addEventListener('DOMContentLoaded', function() {
    for (const details of document.querySelectorAll('details.comments')) {
        function loadComments() {
            if (!details.open) return;
            const placeholder = details.querySelector('template');
            if (!placeholder) return;
            const script = document.createElement('script');
            for (const attr of placeholder.content.querySelector('script').attributes) {
                script.setAttribute(attr.name, attr.value);
            }
            placeholder.replaceWith(script);
            details.removeEventListener('toggle', loadComments);
        }
        details.addEventListener('toggle', loadComments);
        loadComments();
    }
});

// 主题切换（暗色模式）
document.addEventListener('DOMContentLoaded', function() {
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        const currentTheme = localStorage.getItem('theme') || 'light';
        document.body.setAttribute('data-theme', currentTheme);
        
        themeToggle.addEventListener('click', function() {
            const currentTheme = document.body.getAttribute('data-theme');
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';
            
            document.body.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
        });
    }
});

// 返回顶部按钮
document.addEventListener('DOMContentLoaded', function() {
    const backToTop = document.createElement('button');
    backToTop.type = 'button';
    backToTop.setAttribute('aria-label', '返回顶部');
    backToTop.textContent = '↑';
    backToTop.className = 'back-to-top';
    backToTop.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 40px;
        height: 40px;
        background: #007acc;
        color: white;
        border: none;
        border-radius: 50%;
        font-size: 18px;
        cursor: pointer;
        z-index: 1000;
    `;
    
    function updateVisibility() {
        backToTop.hidden = window.scrollY <= 300;
    }
    updateVisibility();
    document.body.appendChild(backToTop);
    window.addEventListener('scroll', updateVisibility, { passive: true });
    
    backToTop.addEventListener('click', function() {
        window.scrollTo({ top: 0 });
    });
});

// 索引加载后统一转为小写，后续输入复用这份文本。
function prepareSearchDocument({title, url, summary, tags, categories, content}) {
    tags = tags || [];
    categories = categories || [];
    return {
        title, url, tags, categories, summary, content,
        titleLower: title.toLowerCase(),
        labelsLower: [...tags, ...categories].join('\n').toLowerCase(),
        summaryLower: summary.toLowerCase(),
        contentLower: content.toLowerCase(),
    };
}

function searchScore(item, terms) {
    let score = 0;
    for (const term of terms) {
        if (item.titleLower.includes(term)) score += 8;
        else if (item.labelsLower.includes(term)) score += 4;
        else if (item.summaryLower.includes(term)) score += 2;
        else if (item.contentLower.includes(term)) score++;
        else return 0;
    }
    return score;
}

function searchExcerpt(item, pattern) {
    let text = item.summary || item.content;
    let match = text.matchAll(pattern).next().value;
    if (!match && text !== item.content) {
        match = item.content.matchAll(pattern).next().value;
        if (match) text = item.content;
    }
    let start = match ? Math.max(0, match.index - 40) : 0;
    let end = Math.min(text.length, Math.max(start + 160, match ? match.index + match[0].length : 0));
    // 避免在 emoji 等字符的 UTF-16 代理对中间截断。
    if (/[\uDC00-\uDFFF]/u.test(text.charAt(start))) start--;
    if (/[\uDC00-\uDFFF]/u.test(text.charAt(end))) end++;
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

function appendHighlightedText(element, text, pattern) {
    let start = 0;
    for (const match of text.matchAll(pattern)) {
        const mark = document.createElement('span');
        mark.className = 'match-keyword';
        mark.textContent = match[0];
        element.append(text.slice(start, match.index), mark);
        start = match.index + match[0].length;
    }
    element.append(text.slice(start));
}

function renderResults(container, matches, terms) {
    const alternatives = terms.sort((a, b) => b.length - a.length)
        .map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = new RegExp(alternatives.join('|'), 'giu');
    const fragment = document.createDocumentFragment();
    let firstLink;
    for (const {item} of matches) {
        const result = document.createElement('div');
        result.className = 'search-result';
        const link = document.createElement('a');
        link.href = './' + item.url;
        if (!firstLink) firstLink = link;
        const title = document.createElement('strong');
        appendHighlightedText(title, item.title, pattern);
        link.append(title);

        const meta = document.createElement('div');
        meta.className = 'result-meta';
        for (const [className, section, labels] of [['tag', 'tags', item.tags], ['category', 'categories', item.categories]]) {
            for (const label of labels) {
                const badge = document.createElement('a');
                badge.className = className;
                badge.href = './' + section + '/' + label.split('/').map(encodeURIComponent).join('/') + '.html';
                appendHighlightedText(badge, label, pattern);
                meta.append(badge, ' ');
            }
        }

        const excerpt = document.createElement('div');
        excerpt.className = 'result-excerpt';
        appendHighlightedText(excerpt, searchExcerpt(item, pattern), pattern);
        result.append(link, meta, excerpt);
        fragment.append(result);
    }
    container.append(fragment);
    return firstLink;
}

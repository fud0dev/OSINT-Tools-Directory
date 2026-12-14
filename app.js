document.addEventListener('DOMContentLoaded', () => {
    let allTools = [];
    let filteredTools = [];
    let visibleCount = 21;
    const ITEMS_PER_PAGE = 21;

    const mainGrid = document.getElementById('mainGrid');
    const searchBar = document.getElementById('searchBar');
    const categoryFilters = document.getElementById('categoryFilters');
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    const resultsCount = document.getElementById('resultsCount');
    const emptyState = document.getElementById('emptyState');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');

    // Sidebar móvil
    const sidebar = document.getElementById('sidebar');
    const sidebarBackdrop = document.getElementById('sidebarBackdrop');
    const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
    const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');

    // Elementos del Modal
    const toolModal = document.getElementById('toolModal');
    const modalClose = document.getElementById('modalClose');
    const modalTitle = document.getElementById('modalTitle');
    const modalMeta = document.getElementById('modalMeta');
    const modalDesc = document.getElementById('modalDesc');
    const modalTags = document.getElementById('modalTags');
    const modalLink = document.getElementById('modalLink');
    const modalCopyBtn = document.getElementById('modalCopyBtn');

    function slugify(text) {
        return text.toString().toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^\w\-]+/g, '')
            .replace(/\-\-+/g, '-')
            .replace(/^-+/, '')
            .replace(/-+$/, '');
    }

    function openSidebar() {
        sidebar.classList.add('open');
        sidebarBackdrop.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeSidebar() {
        sidebar.classList.remove('open');
        sidebarBackdrop.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (sidebarToggleBtn) sidebarToggleBtn.addEventListener('click', openSidebar);
    if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebar);
    if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', closeSidebar);

    // Atajo de teclado '/' o Ctrl/Cmd+K para buscar
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (toolModal.classList.contains('active')) closeModal();
            if (sidebar.classList.contains('open')) closeSidebar();
            return;
        }

        const isInputFocused = document.activeElement === searchBar ||
            ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);

        if ((e.key === '/' && !isInputFocused) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
            e.preventDefault();
            searchBar.focus();
        }
    });

    // Cargar datos
    fetch('data/tools.json')
        .then(response => response.json())
        .then(data => {
            allTools = data;
            init();
        })
        .catch(err => {
            console.error('Error cargando herramientas:', err);
            allTools = [];
            if (resultsCount) resultsCount.textContent = '0 herramientas';
        });

    function init() {
        allTools.sort((a, b) => b.id - a.id);

        for (let i = 0; i < Math.min(3, allTools.length); i++) {
            allTools[i].isNew = true;
        }

        filteredTools = [...allTools];
        renderCategories();
        renderTools();

        handleHashRoute();
        window.addEventListener('hashchange', handleHashRoute);
    }

    function renderCategories() {
        const counts = allTools.reduce((acc, tool) => {
            const cat = tool.categoria || 'Otros';
            acc[cat] = (acc[cat] || 0) + 1;
            return acc;
        }, {});

        const sortedCategories = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
        const categories = ['all', ...sortedCategories];

        categoryFilters.innerHTML = '';
        categories.forEach(cat => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = `chip ${cat === 'all' ? 'active' : ''}`;
            chip.dataset.category = cat;

            const label = document.createElement('span');
            label.className = 'chip-label';
            label.textContent = cat === 'all' ? 'Todas' : cat;

            const count = document.createElement('span');
            count.className = 'chip-count';
            count.textContent = cat === 'all' ? allTools.length : counts[cat];

            chip.appendChild(label);
            chip.appendChild(count);

            chip.addEventListener('click', () => {
                document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                filterTools();
                if (window.innerWidth <= 900) {
                    closeSidebar();
                }
            });

            categoryFilters.appendChild(chip);
        });
    }

    function renderTools() {
        mainGrid.innerHTML = '';
        const toolsToShow = filteredTools.slice(0, visibleCount);

        if (resultsCount) {
            resultsCount.textContent = `${filteredTools.length} ${filteredTools.length === 1 ? 'herramienta' : 'herramientas'}`;
        }

        if (filteredTools.length === 0) {
            emptyState.style.display = 'flex';
            loadMoreBtn.style.display = 'none';
            return;
        }

        emptyState.style.display = 'none';

        toolsToShow.forEach((tool, index) => {
            const cardEl = createCard(tool, index);
            mainGrid.appendChild(cardEl);
        });

        if (visibleCount < filteredTools.length) {
            loadMoreBtn.style.display = 'inline-flex';
        } else {
            loadMoreBtn.style.display = 'none';
        }
    }

    loadMoreBtn.addEventListener('click', () => {
        visibleCount += ITEMS_PER_PAGE;
        renderTools();
    });

    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', () => {
            searchBar.value = '';
            document.querySelectorAll('.chip').forEach(c => {
                c.classList.toggle('active', c.dataset.category === 'all');
            });
            filterTools();
        });
    }

    function createCard(tool, index) {
        const slug = slugify(tool.nombre);
        const linkWrapper = document.createElement('a');
        linkWrapper.href = `#${slug}`;
        linkWrapper.className = 'card-link';

        const card = document.createElement('div');
        card.className = 'card';
        card.style.animationDelay = `${Math.min(index % ITEMS_PER_PAGE, 12) * 22}ms`;

        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;
            card.style.setProperty('--mouse-x', `${x}%`);
            card.style.setProperty('--mouse-y', `${y}%`);
        });

        const newBadge = tool.isNew ? '<span class="badge-new">NUEVA</span>' : '';
        const tagsHtml = (tool.tags || []).map(tag => `<span class="tag">${tag}</span>`).join('');

        card.innerHTML = `
            <div class="card-top">
                <span class="card-category">${tool.categoria || 'OSINT'}</span>
                <div class="card-badges">${newBadge}</div>
            </div>
            <div class="card-title">
                <span>${tool.nombre}</span>
                <span class="card-arrow" aria-hidden="true">&#8599;</span>
            </div>
            <div class="card-desc">${tool.descripcion}</div>
            <div class="card-tags">${tagsHtml}</div>
        `;

        linkWrapper.appendChild(card);
        return linkWrapper;
    }

    // --- Lógica del Modal y Deep Linking ---
    function handleHashRoute() {
        const hash = window.location.hash.substring(1);
        if (!hash) {
            closeModal();
            return;
        }

        const tool = allTools.find(t => slugify(t.nombre) === hash);
        if (tool) {
            openModal(tool);
        } else {
            closeModal();
        }
    }

    function openModal(tool) {
        modalTitle.textContent = tool.nombre;
        modalDesc.textContent = tool.descripcion_larga || tool.descripcion;
        modalTags.innerHTML = (tool.tags || []).map(tag => `<span class="tag">${tag}</span>`).join('');
        modalLink.href = tool.url;

        if (modalMeta) {
            const metaPills = [];
            if (tool.categoria) {
                metaPills.push(`<span class="modal-pill accent">${tool.categoria}</span>`);
            }
            if (tool.riesgo) {
                metaPills.push(`<span class="modal-pill">Riesgo: ${tool.riesgo}</span>`);
            }
            modalMeta.innerHTML = metaPills.join('');
        }

        modalCopyBtn.onclick = () => {
            const link = window.location.origin + window.location.pathname + '#' + slugify(tool.nombre);
            navigator.clipboard.writeText(link).then(() => {
                const labelSpan = modalCopyBtn.querySelector('span');
                const originalText = labelSpan ? labelSpan.textContent : modalCopyBtn.textContent;
                if (labelSpan) {
                    labelSpan.textContent = 'Enlace copiado';
                } else {
                    modalCopyBtn.textContent = 'Enlace copiado';
                }
                setTimeout(() => {
                    if (labelSpan) {
                        labelSpan.textContent = originalText;
                    } else {
                        modalCopyBtn.textContent = originalText;
                    }
                }, 2000);
            });
        };

        toolModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        toolModal.classList.remove('active');
        document.body.style.overflow = '';
        if (window.location.hash) {
            history.replaceState(null, null, ' ');
        }
    }

    modalClose.addEventListener('click', closeModal);
    toolModal.addEventListener('click', (e) => {
        if (e.target === toolModal) closeModal();
    });

    function filterTools() {
        const searchTerm = searchBar.value.toLowerCase().trim();
        const activeChip = document.querySelector('.chip.active');
        const activeCategory = activeChip ? activeChip.dataset.category : 'all';

        filteredTools = allTools.filter(tool => {
            const matchesSearch = !searchTerm ||
                tool.nombre.toLowerCase().includes(searchTerm) ||
                tool.descripcion.toLowerCase().includes(searchTerm) ||
                (tool.tags || []).some(t => t.toLowerCase().includes(searchTerm));
            const matchesCategory = activeCategory === 'all' || tool.categoria === activeCategory;
            return matchesSearch && matchesCategory;
        });

        visibleCount = ITEMS_PER_PAGE;
        renderTools();
    }

    searchBar.addEventListener('input', filterTools);
});

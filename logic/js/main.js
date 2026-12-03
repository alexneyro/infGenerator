/**
 * UI логика генератора таблиц истинности
 */

// Ключ для сохранения состояния в localStorage
const STORAGE_KEY = 'infGenerator_logic_state';

// Глобальный счётчик примеров
let exampleCounter = 0;
let totalExamples = 0;

// ==================== ИНИЦИАЛИЗАЦИЯ ====================

const NUMBER_INPUT_IDS = ['varCount', 'opCount', 'bracketCount', 'exampleCount'];
const TOGGLE_INPUT_IDS = ['useImplication', 'useEquivalence', 'useNegation', 'useRandomVars'];

function clampInputElement(input) {
    if (!input) return 0;
    const min = parseInt(input.min, 10);
    const max = parseInt(input.max, 10);
    let val = parseInt(input.value, 10);
    if (Number.isNaN(val)) {
        val = min;
    } else {
        val = Math.max(min, Math.min(max, val));
    }
    input.value = val;
    return val;
}

function init() {
    TOGGLE_INPUT_IDS.forEach(id => {
        const checkbox = document.getElementById(id);
        if (checkbox) {
            checkbox.addEventListener('change', saveState);
        }
    });

    NUMBER_INPUT_IDS.forEach(id => {
        const input = document.getElementById(id);
        if (!input) return;

        input.addEventListener('input', () => {
            const raw = input.value.trim();
            if (raw === '') return;
            const parsed = parseInt(raw, 10);
            const min = parseInt(input.min, 10);
            const max = parseInt(input.max, 10);
            if (!Number.isNaN(parsed)) {
                if (parsed > max) {
                    input.value = max;
                }
                if (parsed >= min && parsed <= max) {
                    saveState();
                }
            }
        });

        input.addEventListener('change', () => {
            clampInputElement(input);
            saveState();
        });

        input.addEventListener('blur', () => {
            clampInputElement(input);
            saveState();
        });
    });

    loadState();
    updateListControls();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// ==================== СОХРАНЕНИЕ И ЗАГРУЗКА СОСТОЯНИЯ ====================

function getSettings() {
    return {
        varCount: clampInputElement(document.getElementById('varCount')),
        opCount: clampInputElement(document.getElementById('opCount')),
        bracketCount: clampInputElement(document.getElementById('bracketCount')),
        exampleCount: clampInputElement(document.getElementById('exampleCount')),
        useImplication: document.getElementById('useImplication').checked,
        useEquivalence: document.getElementById('useEquivalence').checked,
        useNegation: document.getElementById('useNegation').checked,
        useRandomVars: document.getElementById('useRandomVars').checked,
    };
}

function applySettings(settings) {
    if (!settings || typeof settings !== 'object') return;

    NUMBER_INPUT_IDS.forEach(id => {
        const input = document.getElementById(id);
        if (!input || settings[id] === undefined) return;
        const parsed = parseInt(settings[id], 10);
        if (!Number.isNaN(parsed)) {
            const min = parseInt(input.min, 10);
            const max = parseInt(input.max, 10);
            input.value = Math.max(min, Math.min(max, parsed));
        }
    });

    TOGGLE_INPUT_IDS.forEach(id => {
        const checkbox = document.getElementById(id);
        if (checkbox && typeof settings[id] === 'boolean') {
            checkbox.checked = settings[id];
        }
    });
}

function saveState() {
    try {
        const list = document.getElementById('examplesList');
        const cards = list ? list.querySelectorAll('.example-card') : [];
        const examples = [];

        cards.forEach(card => {
            const expr = card.dataset.expr || '';
            const container = card.querySelector('.card-table-container');
            const tableOpen = Boolean(container && container.style.display !== 'none');
            if (expr) {
                examples.push({ expr, tableOpen });
            }
        });

        const state = {
            settings: getSettings(),
            examples,
        };

        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.warn('Не удалось сохранить состояние в localStorage:', e);
    }
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;

        const state = JSON.parse(raw);
        if (!state || typeof state !== 'object') return;

        if (state.settings) {
            applySettings(state.settings);
        }

        if (Array.isArray(state.examples) && state.examples.length > 0) {
            const list = document.getElementById('examplesList');
            const emptyState = list.querySelector('.empty-state');
            if (emptyState) emptyState.remove();

            const cardsToOpen = [];

            state.examples.forEach(item => {
                if (!item || typeof item.expr !== 'string' || !item.expr.trim()) return;
                exampleCounter++;
                totalExamples++;
                const card = createExampleCard(exampleCounter, item.expr);
                list.appendChild(card);
                if (item.tableOpen) {
                    cardsToOpen.push({ card, expr: item.expr });
                }
            });

            renumberExamples();
            updateCounter();
            checkEmpty();

            cardsToOpen.forEach(({ card, expr }) => {
                const btn = card.querySelector('.btn-table');
                if (btn) {
                    toggleTruthTable(btn, expr);
                }
            });

            updateListControls();
        }
    } catch (e) {
        console.warn('Не удалось загрузить состояние из localStorage:', e);
    }
}

// ==================== ПЕРЕНУМЕРАЦИЯ ====================

function renumberExamples() {
    const list = document.getElementById('examplesList');
    const cards = list.querySelectorAll('.example-card');

    cards.forEach((card, index) => {
        const num = index + 1;
        card.dataset.id = num;
        const numEl = card.querySelector('.card-number');
        if (numEl) {
            numEl.textContent = `#${num}`;
        }
    });

    totalExamples = cards.length;
    exampleCounter = cards.length;
}

// ==================== КНОПКИ СТЕППЕРА ====================

function stepValue(inputId, delta) {
    const input = document.getElementById(inputId);
    const min = parseInt(input.min, 10);
    const max = parseInt(input.max, 10);
    const current = parseInt(input.value, 10);
    let val = (Number.isNaN(current) ? min : current) + delta;
    val = Math.max(min, Math.min(max, val));
    input.value = val;
    saveState();
}

// ==================== ГЕНЕРАЦИЯ ПРИМЕРОВ ====================

function generateExamples() {
    const varCount     = clampInputElement(document.getElementById('varCount'));
    const opCount      = clampInputElement(document.getElementById('opCount'));
    const bracketCount = clampInputElement(document.getElementById('bracketCount'));
    const exampleCount = clampInputElement(document.getElementById('exampleCount'));
    const useImplication  = document.getElementById('useImplication').checked;
    const useEquivalence  = document.getElementById('useEquivalence').checked;
    const useNegation     = document.getElementById('useNegation').checked;
    const useRandomVars   = document.getElementById('useRandomVars').checked;

    const list = document.getElementById('examplesList');
    
    // Убираем пустое состояние если оно есть
    const emptyState = list.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    // Синхронизируем нумерацию перед добавлением новых карточек
    renumberExamples();

    const opts = {
        varCount,
        opCount,
        bracketCount,
        useImplication,
        useEquivalence,
        useNegation,
        useRandomVars,
    };

    // Генерируем уникальные выражения
    const generated = new Set();
    let attempts = 0;
    let addedCount = 0;

    for (let i = 0; i < exampleCount && attempts < exampleCount * 10; ) {
        attempts++;
        try {
            const expr = LogicEngine.generateExpression(opts);
            // Валидируем: парсим, чтобы убедиться что выражение корректно
            LogicEngine.parse(expr);

            if (generated.has(expr)) continue;
            generated.add(expr);

            exampleCounter++;
            totalExamples++;
            const card = createExampleCard(exampleCounter, expr);
            list.appendChild(card);
            i++;
            addedCount++;
        } catch (e) {
            console.warn('Ошибка генерации, пробуем снова:', e.message);
        }
    }

    renumberExamples();
    updateCounter();
    updateListControls();
    saveState();
    
    // Скроллим к новым примерам
    const cards = list.querySelectorAll('.example-card');
    if (addedCount > 0 && cards.length >= addedCount) {
        const firstNewCard = cards[cards.length - addedCount];
        if (firstNewCard) {
            firstNewCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }
}

// ==================== КАРТОЧКА ПРИМЕРА ====================

function createExampleCard(number, expr) {
    const card = document.createElement('div');
    card.className = 'example-card';
    card.dataset.id = number;
    card.dataset.expr = expr;

    const vars = LogicEngine.extractVariables(expr);

    card.innerHTML = `
        <div class="card-header">
            <span class="card-number">#${number}</span>
            <div class="card-expression">${escapeHtml(expr)}</div>
            <div class="card-meta">
                <span class="meta-tag">${vars.join(', ')}</span>
            </div>
            <div class="card-actions">
                <button class="btn btn-sm btn-table" onclick="toggleTruthTable(this, '${escapeAttr(expr)}')" title="Показать/скрыть таблицу истинности">
                    <i class="fas fa-table"></i> Таблица
                </button>
                <button class="btn btn-sm btn-delete" onclick="deleteExample(this)" title="Удалить пример">
                    <i class="fas fa-xmark"></i>
                </button>
            </div>
        </div>
        <div class="card-table-container" style="display: none;"></div>
    `;

    return card;
}

// ==================== ТАБЛИЦА ИСТИННОСТИ ====================

function toggleTruthTable(btn, expr) {
    const card = btn.closest('.example-card');
    const container = card.querySelector('.card-table-container');
    const expression = expr || card.dataset.expr;
    
    if (container.style.display === 'none') {
        // Показать таблицу
        if (!container.querySelector('table')) {
            try {
                const tableData = LogicEngine.buildTruthTable(expression);
                container.innerHTML = buildTruthTableHTML(tableData);
            } catch (e) {
                container.innerHTML = `<div class="table-error"><i class="fas fa-exclamation-triangle"></i> Ошибка: ${escapeHtml(e.message)}</div>`;
            }
        }
        container.style.display = 'block';
        btn.classList.add('active');
        btn.innerHTML = '<i class="fas fa-eye-slash"></i> Скрыть';
    } else {
        // Скрыть таблицу
        container.style.display = 'none';
        btn.classList.remove('active');
        btn.innerHTML = '<i class="fas fa-table"></i> Таблица';
    }

    updateListControls();
    saveState();
}

function toggleAllTables() {
    const buttons = Array.from(document.querySelectorAll('#examplesList .example-card .btn-table'));
    if (buttons.length === 0) return;

    const hasClosed = buttons.some(btn => !btn.classList.contains('active'));
    if (hasClosed) {
        buttons.forEach(btn => {
            if (!btn.classList.contains('active')) {
                btn.click();
            }
        });
    } else {
        buttons.forEach(btn => {
            btn.click();
        });
    }

    updateListControls();
    saveState();
}

function printExamples() {
    const list = document.getElementById('examplesList');
    const cards = list ? list.querySelectorAll('.example-card') : [];
    if (cards.length === 0) return;
    window.print();
}

function updateListControls() {
    const toggleBtn = document.getElementById('btnToggleAllTables');
    if (!toggleBtn) return;

    const buttons = Array.from(document.querySelectorAll('#examplesList .example-card:not(.removing) .btn-table'));

    if (buttons.length === 0) {
        toggleBtn.classList.remove('active');
        toggleBtn.innerHTML = '<i class="fas fa-eye"></i> <span>Показать все таблицы</span>';
        return;
    }

    const hasClosed = buttons.some(btn => !btn.classList.contains('active'));
    if (hasClosed) {
        toggleBtn.classList.remove('active');
        toggleBtn.innerHTML = '<i class="fas fa-eye"></i> <span>Показать все таблицы</span>';
    } else {
        toggleBtn.classList.add('active');
        toggleBtn.innerHTML = '<i class="fas fa-eye-slash"></i> <span>Скрыть все таблицы</span>';
    }
}

function buildTruthTableHTML(tableData) {
    const { headers, rows, resultColumn } = tableData;
    
    // Определяем какие столбцы — переменные, какие — подвыражения, какой — финальный
    const variables = [];
    const subExprs = [];
    
    for (const h of headers) {
        if (/^[A-Z]$/.test(h)) {
            variables.push(h);
        } else {
            subExprs.push(h);
        }
    }

    let html = '<div class="truth-table-wrapper"><table class="truth-table">';
    
    // Заголовок
    html += '<thead><tr>';
    for (const h of headers) {
        const isResult = (h === resultColumn);
        const isVar = /^[A-Z]$/.test(h);
        let cls = isResult ? 'result-col' : (isVar ? 'var-col' : 'sub-col');
        html += `<th class="${cls}">${escapeHtml(h)}</th>`;
    }
    html += '</tr></thead>';

    // Тело
    html += '<tbody>';
    for (const row of rows) {
        html += '<tr>';
        for (const h of headers) {
            const val = row[h];
            const isResult = (h === resultColumn);
            const isVar = /^[A-Z]$/.test(h);
            let cls = isResult ? 'result-col' : (isVar ? 'var-col' : 'sub-col');
            cls += val === 1 ? ' val-1' : ' val-0';
            html += `<td class="${cls}">${val}</td>`;
        }
        html += '</tr>';
    }
    html += '</tbody></table></div>';

    return html;
}

// ==================== УДАЛЕНИЕ ====================

function deleteExample(btn) {
    const card = btn.closest('.example-card');
    if (!card || card.classList.contains('removing')) return;

    card.classList.add('removing');
    setTimeout(() => {
        card.remove();
        renumberExamples();
        updateCounter();
        checkEmpty();
        updateListControls();
        saveState();
    }, 300);
}

function clearAllExamples() {
    const list = document.getElementById('examplesList');
    const cards = list.querySelectorAll('.example-card');
    
    if (cards.length === 0) return;
    
    // Анимация удаления
    cards.forEach((card, i) => {
        setTimeout(() => {
            card.classList.add('removing');
        }, i * 50);
    });

    setTimeout(() => {
        list.innerHTML = '';
        exampleCounter = 0;
        totalExamples = 0;
        updateCounter();
        checkEmpty();
        updateListControls();
        saveState();
    }, cards.length * 50 + 300);
}

// ==================== ВСПОМОГАТЕЛЬНЫЕ ====================

function updateCounter() {
    const counter = document.getElementById('examplesCounter');
    counter.textContent = totalExamples > 0 ? `(${totalExamples})` : '';
}

function checkEmpty() {
    const list = document.getElementById('examplesList');
    if (list.querySelectorAll('.example-card').length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-wand-magic-sparkles"></i>
                <p>Нажмите «Сгенерировать», чтобы создать примеры</p>
            </div>
        `;
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function escapeAttr(str) {
    return str.replace(/'/g, "\\'").replace(/"/g, '\\"');
}

window.toggleAllTables = toggleAllTables;
window.printExamples = printExamples;

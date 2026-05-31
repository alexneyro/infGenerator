/**
 * UI логика генератора таблиц истинности
 */

// Глобальный счётчик примеров
let exampleCounter = 0;
let totalExamples = 0;

// ==================== КНОПКИ СТЕППЕРА ====================

function stepValue(inputId, delta) {
    const input = document.getElementById(inputId);
    const min = parseInt(input.min);
    const max = parseInt(input.max);
    let val = parseInt(input.value) + delta;
    val = Math.max(min, Math.min(max, val));
    input.value = val;
}

// ==================== ГЕНЕРАЦИЯ ПРИМЕРОВ ====================

function generateExamples() {
    const varCount     = parseInt(document.getElementById('varCount').value);
    const opCount      = parseInt(document.getElementById('opCount').value);
    const bracketCount = parseInt(document.getElementById('bracketCount').value);
    const exampleCount = parseInt(document.getElementById('exampleCount').value);
    const useImplication  = document.getElementById('useImplication').checked;
    const useEquivalence  = document.getElementById('useEquivalence').checked;
    const useNegation     = document.getElementById('useNegation').checked;

    const list = document.getElementById('examplesList');
    
    // Убираем пустое состояние если оно есть
    const emptyState = list.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    const opts = {
        varCount,
        opCount,
        bracketCount,
        useImplication,
        useEquivalence,
        useNegation,
    };

    // Генерируем уникальные выражения
    const generated = new Set();
    let attempts = 0;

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
        } catch (e) {
            console.warn('Ошибка генерации, пробуем снова:', e.message);
        }
    }

    updateCounter();
    
    // Скроллим к новым примерам
    const cards = list.querySelectorAll('.example-card');
    if (cards.length > 0) {
        cards[cards.length - exampleCount] && cards[cards.length - exampleCount].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// ==================== КАРТОЧКА ПРИМЕРА ====================

function createExampleCard(number, expr) {
    const card = document.createElement('div');
    card.className = 'example-card';
    card.dataset.id = number;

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
    
    if (container.style.display === 'none') {
        // Показать таблицу
        if (!container.querySelector('table')) {
            try {
                const tableData = LogicEngine.buildTruthTable(expr);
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
}

function buildTruthTableHTML(tableData) {
    const { headers, rows, resultColumn } = tableData;
    
    // Определяем какие столбцы — переменные, какие — подвыражения, какой — финальный
    const variables = [];
    const subExprs = [];
    
    for (const h of headers) {
        if (/^[A-E]$/.test(h)) {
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
        const isVar = /^[A-E]$/.test(h);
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
            const isVar = /^[A-E]$/.test(h);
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
    card.classList.add('removing');
    setTimeout(() => {
        card.remove();
        totalExamples--;
        updateCounter();
        checkEmpty();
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

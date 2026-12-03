/**
 * Движок алгебры логики:
 * - Генерация случайных логических выражений
 * - Парсинг выражений в AST (дерево)
 * - Вычисление с правильным приоритетом операций
 * - Построение полной таблицы истинности с промежуточными столбцами
 * 
 * Приоритет операций (от высшего к низшему):
 * 1. ¬  (отрицание, НЕ)
 * 2. ∧  (конъюнкция, И)
 * 3. ∨  (дизъюнкция, ИЛИ)
 * 4. →  (импликация)
 * 5. ↔  (эквивалентность)
 */

const LogicEngine = (() => {

    // ==================== СИМВОЛЫ ОПЕРАЦИЙ ====================
    const SYM = {
        NOT:   '¬',
        AND:   '∧',
        OR:    '∨',
        IMPL:  '→',
        EQUIV: '↔',
    };

    // Имена переменных
    const VAR_NAMES = ['A', 'B', 'C', 'D', 'E'];

    // ==================== ГЕНЕРАЦИЯ ВЫРАЖЕНИЙ ====================

    /**
     * Генерирует случайное логическое выражение
     * @param {Object} opts
     * @param {number} opts.varCount    — количество переменных (1–5)
     * @param {number} opts.opCount     — количество бинарных операций (1–6)
     * @param {number} opts.bracketCount — количество дополнительных пар скобок (0–3)
     * @param {boolean} opts.useImplication
     * @param {boolean} opts.useEquivalence
     * @param {boolean} opts.useNegation
     * @returns {string} строка выражения, например "¬A ∧ (B ∨ C)"
     */
    function generateExpression(opts) {
        const vars = VAR_NAMES.slice(0, opts.varCount);
        
        // Собираем доступные бинарные операции
        const binaryOps = [SYM.AND, SYM.OR];
        if (opts.useImplication)  binaryOps.push(SYM.IMPL);
        if (opts.useEquivalence)  binaryOps.push(SYM.EQUIV);

        const opCount = opts.opCount;

        // Генерируем opCount + 1 операндов (переменных, возможно с отрицанием)
        const operands = [];
        // Гарантируем, что каждая переменная используется хотя бы раз (если операндов достаточно)
        const shuffledVars = shuffle([...vars]);
        for (let i = 0; i < opCount + 1; i++) {
            let v;
            if (i < vars.length) {
                v = shuffledVars[i];
            } else {
                v = pick(vars);
            }
            // Случайно добавляем отрицание
            if (opts.useNegation && Math.random() < 0.3) {
                v = SYM.NOT + v;
            }
            operands.push(v);
        }

        // Генерируем opCount операций
        const ops = [];
        for (let i = 0; i < opCount; i++) {
            ops.push(pick(binaryOps));
        }

        // Собираем плоское выражение: operand op operand op operand ...
        let tokens = [];
        for (let i = 0; i < operands.length; i++) {
            tokens.push(operands[i]);
            if (i < ops.length) {
                tokens.push(ops[i]);
            }
        }

        // Теперь вставляем скобки
        let expression = tokens.join(' ');
        if (opts.bracketCount > 0) {
            expression = insertBrackets(tokens, opts.bracketCount, opts.useNegation);
        }

        return expression;
    }

    /**
     * Вставляет скобки в выражение.
     * Скобки всегда охватывают минимум 2 операнда (операнд оператор операнд).
     * Не оборачивает всё выражение целиком (кроме случая с инверсией при 2 операндах)
     * и не создаёт бессмысленных (A).
     */
    function insertBrackets(tokens, bracketCount, useNegation = false) {
        // tokens: [operand, op, operand, op, operand, ...]
        // Индексы операндов: 0, 2, 4, ...  Индексы операций: 1, 3, 5, ...
        const numOperands = Math.ceil(tokens.length / 2);
        if (numOperands < 2) {
            return tokens.join(' ');
        }
        if (numOperands === 2) {
            // При 2 операндах обычные скобки вокруг всего выражения бессмысленны,
            // но с отрицанием перед скобкой ¬(A ∨ B) имеют смысл
            if (bracketCount > 0 && useNegation && Math.random() < 0.4) {
                return SYM.NOT + '(' + tokens.join(' ') + ')';
            }
            return tokens.join(' ');
        }

        // Собираем все допустимые интервалы [startOp, endOp] (индексы операндов)
        // где минимум 2 операнда и не всё выражение
        const candidates = [];
        for (let s = 0; s < numOperands; s++) {
            for (let e = s + 1; e < numOperands; e++) {
                if (s === 0 && e === numOperands - 1) continue; // не всё целиком
                candidates.push([s, e]);
            }
        }

        // Перемешиваем и выбираем непересекающиеся
        shuffle(candidates);
        const chosen = [];
        let appliedBrackets = 0;

        for (const [s, e] of candidates) {
            if (appliedBrackets >= bracketCount) break;
            // Проверяем что не пересекается с уже выбранными
            // (вложение допускается, но частичное пересечение — нет)
            const overlaps = chosen.some(([cs, ce]) => {
                // Полное вложение — ОК
                if (s >= cs && e <= ce) return false;
                if (cs >= s && ce <= e) return false;
                // Частичное пересечение — плохо
                if (s < cs && e >= cs && e < ce) return true;
                if (cs < s && ce >= s && ce < e) return true;
                return false;
            });
            if (overlaps) continue;

            chosen.push([s, e]);
            appliedBrackets++;
        }

        // Сортируем от внутренних интервалов к внешним, чтобы при общем начале
        // внешняя инверсия ¬( относилась к внешней скобке
        chosen.sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]));

        // Применяем скобки к токенам
        let bracketed = [...tokens];
        for (const [s, e] of chosen) {
            const startIdx = s * 2;
            const endIdx = e * 2;
            const addNegation = useNegation && Math.random() < 0.35;
            const openParen = addNegation ? SYM.NOT + '(' : '(';
            if (!bracketed[startIdx].startsWith(SYM.NOT + SYM.NOT + '(')) {
                bracketed[startIdx] = openParen + bracketed[startIdx];
            } else {
                bracketed[startIdx] = '(' + bracketed[startIdx];
            }
            bracketed[endIdx] = bracketed[endIdx] + ')';
        }

        return bracketed.join(' ');
    }

    // ==================== ТОКЕНИЗАЦИЯ ====================

    /**
     * Разбивает строку выражения на токены
     */
    function tokenize(expr) {
        const tokens = [];
        let i = 0;
        while (i < expr.length) {
            const ch = expr[i];
            if (ch === ' ') { i++; continue; }
            if (ch === '(') { tokens.push({ type: 'LPAREN' }); i++; }
            else if (ch === ')') { tokens.push({ type: 'RPAREN' }); i++; }
            else if (ch === SYM.NOT) { tokens.push({ type: 'NOT' }); i++; }
            else if (ch === SYM.AND) { tokens.push({ type: 'AND' }); i++; }
            else if (ch === SYM.OR)  { tokens.push({ type: 'OR' });  i++; }
            else if (ch === SYM.IMPL)  { tokens.push({ type: 'IMPL' });  i++; }
            else if (ch === SYM.EQUIV) { tokens.push({ type: 'EQUIV' }); i++; }
            else if (/[A-E]/.test(ch)) {
                tokens.push({ type: 'VAR', value: ch });
                i++;
            }
            else if (ch === '0' || ch === '1') {
                tokens.push({ type: 'CONST', value: parseInt(ch) });
                i++;
            }
            else { i++; } // Пропускаем неизвестные символы
        }
        return tokens;
    }

    // ==================== ПАРСЕР (Рекурсивный спуск) ====================
    // Грамматика:
    //   expr      -> equiv
    //   equiv     -> impl ( '↔' impl )*
    //   impl      -> or ( '→' or )*
    //   or        -> and ( '∨' and )*
    //   and       -> unary ( '∧' unary )*
    //   unary     -> '¬' unary | primary
    //   primary   -> VAR | CONST | '(' expr ')'

    function parse(expr) {
        const tokens = tokenize(expr);
        let pos = 0;

        function peek() { return tokens[pos] || null; }
        function advance() { return tokens[pos++]; }
        function expect(type) {
            const t = advance();
            if (!t || t.type !== type) {
                throw new Error(`Ожидался ${type}, получен ${t ? t.type : 'конец'}`);
            }
            return t;
        }

        function parseExpr() { return parseEquiv(); }

        function parseEquiv() {
            let left = parseImpl();
            while (peek() && peek().type === 'EQUIV') {
                advance();
                const right = parseImpl();
                left = { type: 'EQUIV', left, right };
            }
            return left;
        }

        function parseImpl() {
            let left = parseOr();
            // Импликация левоассоциативна: A → B → C = (A → B) → C
            while (peek() && peek().type === 'IMPL') {
                advance();
                const right = parseOr();
                left = { type: 'IMPL', left, right };
            }
            return left;
        }

        function parseOr() {
            let left = parseAnd();
            while (peek() && peek().type === 'OR') {
                advance();
                const right = parseAnd();
                left = { type: 'OR', left, right };
            }
            return left;
        }

        function parseAnd() {
            let left = parseUnary();
            while (peek() && peek().type === 'AND') {
                advance();
                const right = parseUnary();
                left = { type: 'AND', left, right };
            }
            return left;
        }

        function parseUnary() {
            if (peek() && peek().type === 'NOT') {
                advance();
                const operand = parseUnary();
                return { type: 'NOT', operand };
            }
            return parsePrimary();
        }

        function parsePrimary() {
            const t = peek();
            if (!t) throw new Error('Неожиданный конец выражения');
            if (t.type === 'VAR') {
                advance();
                return { type: 'VAR', name: t.value };
            }
            if (t.type === 'CONST') {
                advance();
                return { type: 'CONST', value: t.value };
            }
            if (t.type === 'LPAREN') {
                advance();
                const expr = parseExpr();
                expect('RPAREN');
                return expr;
            }
            throw new Error(`Неожиданный токен: ${t.type}`);
        }

        const ast = parseExpr();
        if (pos < tokens.length) {
            throw new Error(`Лишние токены после выражения на позиции ${pos}`);
        }
        return ast;
    }

    // ==================== ВЫЧИСЛЕНИЕ AST ====================

    /**
     * Вычисляет значение AST-узла при заданных значениях переменных
     * @param {Object} node — AST-узел
     * @param {Object} env  — {A: 0, B: 1, ...}
     * @returns {number} 0 или 1
     */
    function evaluate(node, env) {
        switch (node.type) {
            case 'VAR':
                return env[node.name];
            case 'CONST':
                return node.value;
            case 'NOT':
                return evaluate(node.operand, env) ? 0 : 1;
            case 'AND':
                return (evaluate(node.left, env) & evaluate(node.right, env));
            case 'OR':
                return (evaluate(node.left, env) | evaluate(node.right, env));
            case 'IMPL':
                return (evaluate(node.left, env) === 1 && evaluate(node.right, env) === 0) ? 0 : 1;
            case 'EQUIV':
                return (evaluate(node.left, env) === evaluate(node.right, env)) ? 1 : 0;
            default:
                throw new Error(`Неизвестный тип узла: ${node.type}`);
        }
    }

    // ==================== ПОДВЫРАЖЕНИЯ ====================

    /**
     * Преобразует AST обратно в строку
     */
    function astToString(node) {
        switch (node.type) {
            case 'VAR':   return node.name;
            case 'CONST': return String(node.value);
            case 'NOT':   return SYM.NOT + wrapIfComplex(node.operand);
            case 'AND':   return wrapChild(node.left, 'AND', 'left')  + ' ' + SYM.AND   + ' ' + wrapChild(node.right, 'AND', 'right');
            case 'OR':    return wrapChild(node.left, 'OR', 'left')   + ' ' + SYM.OR    + ' ' + wrapChild(node.right, 'OR', 'right');
            case 'IMPL':  return wrapChild(node.left, 'IMPL', 'left') + ' ' + SYM.IMPL  + ' ' + wrapChild(node.right, 'IMPL', 'right');
            case 'EQUIV': return wrapChild(node.left, 'EQUIV', 'left') + ' ' + SYM.EQUIV + ' ' + wrapChild(node.right, 'EQUIV', 'right');
        }
    }

    const PRECEDENCE = { 'NOT': 5, 'AND': 4, 'OR': 3, 'IMPL': 2, 'EQUIV': 1, 'VAR': 10, 'CONST': 10 };

    function wrapIfComplex(node) {
        if (node.type === 'VAR' || node.type === 'CONST' || node.type === 'NOT') {
            return astToString(node);
        }
        return '(' + astToString(node) + ')';
    }

    /**
     * Оборачивает дочерний узел в скобки при необходимости.
     * Учитывает приоритет и ассоциативность:
     * — если приоритет дочернего < родительского → скобки
     * — если приоритеты равны и тот же тип → скобки для правого операнда
     *   (чтобы показать ассоциативность явно, например A → (B → C))
     */
    function wrapChild(node, parentType, side) {
        if (node.type === 'VAR' || node.type === 'CONST' || node.type === 'NOT') {
            return astToString(node);
        }
        const childPrec = PRECEDENCE[node.type];
        const parentPrec = PRECEDENCE[parentType];
        // Строго ниже приоритет — скобки нужны
        if (childPrec < parentPrec) {
            return '(' + astToString(node) + ')';
        }
        // Одинаковый приоритет: для правого операнда ставим скобки,
        // чтобы явно показать ассоциативность (A → (B → C), A ↔ (B ↔ C))
        if (childPrec === parentPrec && side === 'right' && node.type === parentType) {
            return '(' + astToString(node) + ')';
        }
        return astToString(node);
    }

    /**
     * Извлекает все уникальные подвыражения из AST (для столбцов таблицы)
     * Возвращает массив { node, label } упорядоченный по глубине (сначала простые)
     */
    function collectSubexpressions(ast) {
        const subs = [];
        const seen = new Set();

        function walk(node) {
            if (node.type === 'VAR' || node.type === 'CONST') return;

            // Сначала обходим потомков
            if (node.left) walk(node.left);
            if (node.right) walk(node.right);
            if (node.operand) walk(node.operand);

            const label = astToString(node);
            if (!seen.has(label)) {
                seen.add(label);
                subs.push({ node, label });
            }
        }

        walk(ast);
        return subs;
    }

    // ==================== ТАБЛИЦА ИСТИННОСТИ ====================

    /**
     * Извлекает имена переменных из выражения
     */
    function extractVariables(expr) {
        const vars = new Set();
        for (const ch of expr) {
            if (/[A-E]/.test(ch)) vars.add(ch);
        }
        return [...vars].sort();
    }

    /**
     * Строит полную таблицу истинности
     * @param {string} expr — логическое выражение
     * @returns {{ variables: string[], subExpressions: string[], rows: Array }}
     */
    function buildTruthTable(expr) {
        const ast = parse(expr);
        const variables = extractVariables(expr);
        const subExprs = collectSubexpressions(ast);
        const fullExprLabel = astToString(ast);

        // Заголовки столбцов: переменные + подвыражения
        // Убираем из подвыражений те, которые совпадают с одной переменной
        const subHeaders = subExprs
            .map(s => s.label)
            .filter(label => !variables.includes(label));

        // Убедимся что финальное выражение в конце
        const headers = [...variables, ...subHeaders];

        // Генерируем все комбинации значений переменных
        const numRows = Math.pow(2, variables.length);
        const rows = [];

        for (let i = 0; i < numRows; i++) {
            const env = {};
            for (let j = 0; j < variables.length; j++) {
                env[variables[j]] = (i >> (variables.length - 1 - j)) & 1;
            }

            const row = {};
            // Значения переменных
            for (const v of variables) {
                row[v] = env[v];
            }
            // Значения подвыражений
            for (const sub of subExprs) {
                if (!variables.includes(sub.label)) {
                    row[sub.label] = evaluate(sub.node, env);
                }
            }

            rows.push(row);
        }

        return { headers, rows, resultColumn: fullExprLabel };
    }

    // ==================== ВСПОМОГАТЕЛЬНЫЕ ====================

    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
    function randInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
    function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = randInt(0, i);
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    // ==================== ПУБЛИЧНЫЙ API ====================

    return {
        generateExpression,
        buildTruthTable,
        extractVariables,
        parse,
        evaluate,
        SYM,
    };

})();

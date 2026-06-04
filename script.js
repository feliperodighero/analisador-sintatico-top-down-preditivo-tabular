const nonTerminals = ['E', "E'", 'T', "T'", 'F'];
const terminals = ['id', '+', '*', '(', ')'];
const startSymbol = 'E';

const grammar = {
    'E': [['T', "E'"]],
    "E'": [['+', 'T', "E'"], ['ε']],
    'T': [['F', "T'"]],
    "T'": [['*', 'F', "T'"], ['ε']],
    'F': [['(', 'E', ')'], ['id']]
};

let firstSets = {};
let followSets = {};
let parsingTable = {};

function init() {
    computeFirst();
    computeFollow();
    buildTable();
    renderUI();
}

function firstOf(sequence) {
    let result = new Set();
    if (sequence.length === 1 && sequence[0] === 'ε') {
        result.add('ε');
        return result;
    }
    let allHaveEpsilon = true;
    for (let sym of sequence) {
        let symFirst = firstSets[sym] || new Set([sym]);
        for (let f of symFirst) {
            if (f !== 'ε') result.add(f);
        }
        if (!symFirst.has('ε')) {
            allHaveEpsilon = false;
            break;
        }
    }
    if (allHaveEpsilon) result.add('ε');
    return result;
}

function computeFirst() {
    for (let t of terminals) firstSets[t] = new Set([t]);
    for (let nt of nonTerminals) firstSets[nt] = new Set();
    firstSets['ε'] = new Set(['ε']);

    let changed = true;
    while (changed) {
        changed = false;
        for (let A in grammar) {
            for (let prod of grammar[A]) {
                if (prod[0] === 'ε') {
                    if (!firstSets[A].has('ε')) {
                        firstSets[A].add('ε');
                        changed = true;
                    }
                } else {
                    let allHaveEpsilon = true;
                    for (let sym of prod) {
                        for (let f of firstSets[sym]) {
                            if (f !== 'ε' && !firstSets[A].has(f)) {
                                firstSets[A].add(f);
                                changed = true;
                            }
                        }
                        if (!firstSets[sym].has('ε')) {
                            allHaveEpsilon = false;
                            break;
                        }
                    }
                    if (allHaveEpsilon) {
                        if (!firstSets[A].has('ε')) {
                            firstSets[A].add('ε');
                            changed = true;
                        }
                    }
                }
            }
        }
    }
}

function computeFollow() {
    for (let nt of nonTerminals) followSets[nt] = new Set();
    followSets[startSymbol].add('$');
    let changed = true;
    while (changed) {
        changed = false;
        for (let A in grammar) {
            for (let prod of grammar[A]) {
                if (prod[0] === 'ε') continue;
                for (let i = 0; i < prod.length; i++) {
                    let B = prod[i];
                    if (nonTerminals.includes(B)) {
                        let beta = prod.slice(i + 1);
                        let firstBeta = firstOf(beta);
                        for (let f of firstBeta) {
                            if (f !== 'ε' && !followSets[B].has(f)) {
                                followSets[B].add(f);
                                changed = true;
                            }
                        }
                        if (beta.length === 0 || firstBeta.has('ε')) {
                            for (let f of followSets[A]) {
                                if (!followSets[B].has(f)) {
                                    followSets[B].add(f);
                                    changed = true;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

function buildTable() {
    for (let nt of nonTerminals) parsingTable[nt] = {};
    for (let A in grammar) {
        for (let prod of grammar[A]) {
            let f = firstOf(prod);
            for (let a of f) {
                if (a !== 'ε') {
                    parsingTable[A][a] = prod;
                }
            }
            if (f.has('ε')) {
                for (let b of followSets[A]) {
                    parsingTable[A][b] = prod;
                }
            }
        }
    }
}

function tokenize(input) {
    let tokens = [];
    let i = 0;
    while (i < input.length) {
        let char = input[i];
        if (/\s/.test(char)) {
            i++;
            continue;
        }
        if (['+', '*', '(', ')'].includes(char)) {
            tokens.push(char);
            i++;
            continue;
        }
        if (/[a-zA-Z_]/.test(char)) {
            let id = char;
            i++;
            while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
                id += input[i];
                i++;
            }
            tokens.push('id');
            continue;
        }
        if (/[0-9]/.test(char)) {
            let num = char;
            i++;
            while (i < input.length && /[0-9]/.test(input[i])) {
                num += input[i];
                i++;
            }
            tokens.push('id');
            continue;
        }
        return { error: `Caractere inválido: '${char}' na posição ${i}` };
    }
    tokens.push('$');
    return { tokens };
}

function parse(tokens) {
    let stack = ['$', startSymbol];
    let pointer = 0;
    let trace = [];
    
    while (stack.length > 0) {
        let top = stack[stack.length - 1];
        let currentToken = tokens[pointer];
        let remainingInput = tokens.slice(pointer).join(' ');
        
        if (top === currentToken) {
            if (top === '$') {
                trace.push({ stack: [...stack], input: remainingInput, action: "Aceito" });
                return { trace, success: true };
            } else {
                trace.push({ stack: [...stack], input: remainingInput, action: `Match ${top}` });
                stack.pop();
                pointer++;
            }
        } else if (terminals.includes(top) || top === '$') {
            trace.push({ stack: [...stack], input: remainingInput, action: `Erro: Esperado '${top}', encontrado '${currentToken}'` });
            return { trace, success: false, error: `Erro: Esperado '${top}', encontrado '${currentToken}'` };
        } else if (nonTerminals.includes(top)) {
            let prod = parsingTable[top][currentToken];
            if (prod) {
                let actionStr = `${top} → ${prod.join(' ')}`;
                trace.push({ stack: [...stack], input: remainingInput, action: actionStr });
                stack.pop();
                if (prod[0] !== 'ε') {
                    for (let i = prod.length - 1; i >= 0; i--) {
                        stack.push(prod[i]);
                    }
                }
            } else {
                trace.push({ stack: [...stack], input: remainingInput, action: `Erro: M[${top}, ${currentToken}] vazio` });
                return { trace, success: false, error: `Sintaxe inválida próximo a '${currentToken}' (M[${top}, ${currentToken}] está vazio)` };
            }
        } else {
            trace.push({ stack: [...stack], input: remainingInput, action: `Erro Fatal` });
            return { trace, success: false, error: `Erro fatal no topo da pilha` };
        }
    }
    return { trace, success: false, error: "Pilha vazia sem encontrar o fim da entrada ($)" };
}

function generateSentenceRecursive(symbol = startSymbol, depth = 0) {
    if (depth > 6) {
        if (['E', 'T', 'F'].includes(symbol)) return "id";
        if (["E'", "T'"].includes(symbol)) return "";
    }
    if (terminals.includes(symbol)) return symbol;
    if (symbol === 'ε') return "";
    
    let prods = grammar[symbol];
    let prod = prods[Math.floor(Math.random() * prods.length)];
    
    if (depth > 3) {
        let termProd = prods.find(p => p[0] === 'ε' || p[0] === 'id');
        if (termProd) prod = termProd;
    }
    
    let res = [];
    for (let s of prod) {
        res.push(generateSentenceRecursive(s, depth + 1));
    }
    return res.filter(x => x !== "").join(" ");
}

function renderUI() {
    let gHtml = "";
    for (let A in grammar) {
        let pStrs = grammar[A].map(p => p.join(' '));
        gHtml += `${A} → ${pStrs.join(' | ')}\n`;
    }
    document.getElementById('grammar-view').textContent = gHtml;

    let fHtml = "";
    for (let A of nonTerminals) {
        fHtml += `FIRST(${A}) = { ${Array.from(firstSets[A]).join(', ')} }\n`;
    }
    document.getElementById('first-view').textContent = fHtml;

    let flHtml = "";
    for (let A of nonTerminals) {
        flHtml += `FOLLOW(${A}) = { ${Array.from(followSets[A]).join(', ')} }\n`;
    }
    document.getElementById('follow-view').textContent = flHtml;

    let thtml = "<thead><tr><th></th>";
    let allTerms = [...terminals, '$'];
    for (let t of allTerms) thtml += `<th>${t}</th>`;
    thtml += "</tr></thead><tbody>";
    for (let nt of nonTerminals) {
        thtml += `<tr><td><strong>${nt}</strong></td>`;
        for (let t of allTerms) {
            let p = parsingTable[nt][t];
            thtml += `<td>${p ? `${nt} → ${p.join(' ')}` : ''}</td>`;
        }
        thtml += "</tr>";
    }
    thtml += "</tbody>";
    document.getElementById('parsing-table').innerHTML = thtml;
}

document.getElementById('btn-generate').addEventListener('click', () => {
    document.getElementById('sentence-input').value = generateSentenceRecursive();
});

document.getElementById('btn-clear').addEventListener('click', () => {
    document.getElementById('sentence-input').value = '';
    document.getElementById('trace-table').querySelector('tbody').innerHTML = '';
    let res = document.getElementById('result-message');
    res.className = 'result hidden';
    res.textContent = '';
});

document.getElementById('btn-parse').addEventListener('click', () => {
    let input = document.getElementById('sentence-input').value;
    let tbody = document.getElementById('trace-table').querySelector('tbody');
    tbody.innerHTML = '';
    let resDiv = document.getElementById('result-message');
    resDiv.className = 'result';
    
    let tokenResult = tokenize(input);
    if (tokenResult.error) {
        resDiv.classList.add('error');
        resDiv.textContent = `REJEITADA: ${tokenResult.error}`;
        return;
    }
    
    let parseResult = parse(tokenResult.tokens);
    for (let step of parseResult.trace) {
        let tr = document.createElement('tr');
        tr.innerHTML = `<td>${step.stack.join(' ')}</td><td>${step.input}</td><td>${step.action}</td>`;
        tbody.appendChild(tr);
    }
    
    if (parseResult.success) {
        resDiv.classList.add('success');
        resDiv.textContent = "ACEITA: A sentença está correta conforme a gramática.";
    } else {
        resDiv.classList.add('error');
        resDiv.textContent = `REJEITADA: ${parseResult.error}`;
    }
});

init();

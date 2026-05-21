document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const display = document.getElementById('display');
    const formulaDisplay = document.getElementById('formula');
    const toggleHistoryBtn = document.getElementById('toggleHistory');
    const historyPanel = document.getElementById('historyPanel');
    const clearHistoryBtn = document.getElementById('clearHistory');
    const historyList = document.getElementById('historyList');
    const keys = document.querySelectorAll('.key');

    // Calculator State
    let currentInput = '0';
    let currentFormula = '';
    let isEvaluated = false;
    let history = JSON.parse(localStorage.getItem('calcHistory')) || [];

    // Initialize History
    renderHistory();

    // Event Listeners for Keys
    keys.forEach(key => {
        key.addEventListener('click', () => {
            const value = key.innerText;
            const action = key.dataset.action;
            const number = key.classList.contains('number');

            handleInput(value, action, number);
            animateKeyPress(key);
        });
    });

    // Keyboard bindings
    document.addEventListener('keydown', (e) => {
        let keyChar = e.key;
        let targetId = '';

        if (keyChar >= '0' && keyChar <= '9') {
            targetId = `key-${keyChar}`;
            handleInput(keyChar, null, true);
        } else if (keyChar === '.') {
            targetId = 'key-decimal';
            handleInput('.', null, true);
        } else if (keyChar === '+') {
            targetId = 'key-add';
            handleInput('+', 'add', false);
        } else if (keyChar === '-') {
            targetId = 'key-subtract';
            handleInput('-', 'subtract', false);
        } else if (keyChar === '*' || keyChar === 'x' || keyChar === 'X') {
            targetId = 'key-multiply';
            handleInput('×', 'multiply', false);
        } else if (keyChar === '/') {
            targetId = 'key-divide';
            handleInput('÷', 'divide', false);
        } else if (keyChar === 'Enter' || keyChar === '=') {
            e.preventDefault();
            targetId = 'key-equals';
            handleInput('=', 'equals', false);
        } else if (keyChar === 'Backspace') {
            targetId = 'key-backspace';
            handleInput('⌫', 'backspace', false);
        } else if (keyChar === 'Escape' || keyChar.toLowerCase() === 'c') {
            targetId = 'key-clear';
            handleInput('AC', 'clear', false);
        } else if (keyChar === '%') {
            targetId = 'key-percent';
            handleInput('%', 'percent', false);
        }

        if (targetId) {
            const keyElement = document.getElementById(targetId);
            if (keyElement) {
                animateKeyPress(keyElement);
                keyElement.classList.add('keyboard-active');
                setTimeout(() => keyElement.classList.remove('keyboard-active'), 150);
            }
        }
    });

    // Toggle History Sidebar
    toggleHistoryBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        historyPanel.classList.toggle('open');
    });

    // Close History if clicked outside
    document.addEventListener('click', (e) => {
        if (!historyPanel.contains(e.target) && e.target !== toggleHistoryBtn && !toggleHistoryBtn.contains(e.target)) {
            historyPanel.classList.remove('open');
        }
    });

    // Clear History
    clearHistoryBtn.addEventListener('click', () => {
        history = [];
        localStorage.removeItem('calcHistory');
        renderHistory();
    });

    // Input Handling Engine
    function handleInput(value, action, isNumber) {
        if (isNumber) {
            if (isEvaluated) {
                currentInput = value === '.' ? '0.' : value;
                isEvaluated = false;
            } else {
                if (value === '.') {
                    // Prevent duplicate decimals in same number token
                    const tokens = currentInput.split(/[\+\-\×\÷]/);
                    const lastToken = tokens[tokens.length - 1];
                    if (lastToken.includes('.')) return;
                    currentInput += '.';
                } else {
                    if (currentInput === '0') {
                        currentInput = value;
                    } else {
                        currentInput += value;
                    }
                }
            }
        } else {
            // Actions
            switch (action) {
                case 'clear':
                    currentInput = '0';
                    currentFormula = '';
                    isEvaluated = false;
                    break;
                case 'backspace':
                    if (isEvaluated) {
                        currentFormula = '';
                    } else if (currentInput.length > 1) {
                        currentInput = currentInput.slice(0, -1);
                        if (currentInput[currentInput.length - 1] === ' ') {
                            currentInput = currentInput.trimEnd();
                        }
                    } else {
                        currentInput = '0';
                    }
                    break;
                case 'percent':
                    if (currentInput !== '0') {
                        // Calculate percentage of current token
                        const percentage = parseFloat(currentInput) / 100;
                        currentInput = percentage.toString();
                    }
                    break;
                case 'equals':
                    evaluateExpression();
                    break;
                default: // Operators (+ - * /)
                    if (isEvaluated) {
                        currentFormula = currentInput + ' ' + value + ' ';
                        isEvaluated = false;
                    } else {
                        const lastChar = currentInput.trim().slice(-1);
                        if (['+', '-', '×', '÷'].includes(lastChar)) {
                            // Replace last operator if clicked twice
                            currentInput = currentInput.trim().slice(0, -1) + ' ' + value + ' ';
                        } else {
                            currentInput += ' ' + value + ' ';
                        }
                    }
                    break;
            }
        }
        updateDisplay();
    }

    // Mathematical Evaluator
    function evaluateExpression() {
        if (isEvaluated || currentInput === '0') return;

        // Clean trailing operator if exists
        let expr = currentInput.trim();
        const lastChar = expr.slice(-1);
        if (['+', '-', '×', '÷'].includes(lastChar)) {
            expr = expr.slice(0, -1).trim();
        }

        try {
            // Replace visual operators with JS math operators
            const sanitizedExpr = expr.replace(/×/g, '*').replace(/÷/g, '/');
            
            // Safe evaluation of simple math tokens
            if (!/^[\d\s\+\-\*\/\.]*$/.test(sanitizedExpr)) {
                throw new Error("Invalid characters");
            }

            // Using Function constructor to safely evaluate math only (since it passed our regex check)
            const result = new Function(`return (${sanitizedExpr})`)();
            
            if (result === undefined || isNaN(result) || !isFinite(result)) {
                throw new Error("Math Error");
            }

            // Format result (max 8 decimal places to prevent overflow)
            const roundedResult = Number(Math.round(result + 'e8') + 'e-8').toString();
            
            currentFormula = expr + ' =';
            
            // Add to history
            saveToHistory(expr, roundedResult);
            
            currentInput = roundedResult;
            isEvaluated = true;
        } catch (error) {
            currentInput = 'Error';
            currentFormula = '';
            isEvaluated = true;
        }
    }

    // Update Display Content and Scale Text size if needed
    function updateDisplay() {
        formulaDisplay.innerText = currentFormula;
        display.innerText = currentInput;

        // Dynamic text size based on content length
        if (currentInput.length > 12) {
            display.style.fontSize = '1.8rem';
        } else if (currentInput.length > 8) {
            display.style.fontSize = '2.1rem';
        } else {
            display.style.fontSize = '2.5rem';
        }
    }

    // Saving and rendering calculations history
    function saveToHistory(formula, result) {
        const item = { formula, result };
        history.unshift(item);
        if (history.length > 30) history.pop(); // Cap at 30 items
        localStorage.setItem('calcHistory', JSON.stringify(history));
        renderHistory();
    }

    function renderHistory() {
        historyList.innerHTML = '';
        if (history.length === 0) {
            historyList.innerHTML = '<div class="empty-history">No history yet</div>';
            return;
        }

        history.forEach((item, index) => {
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            historyItem.innerHTML = `
                <div class="history-formula">${item.formula}</div>
                <div class="history-result">${item.result}</div>
            `;
            historyItem.addEventListener('click', () => {
                currentInput = item.result;
                currentFormula = '';
                isEvaluated = false;
                updateDisplay();
                historyPanel.classList.remove('open');
            });
            historyList.appendChild(historyItem);
        });
    }

    // Key press micro-animation helper
    function animateKeyPress(element) {
        element.style.transform = 'scale(0.92)';
        setTimeout(() => {
            element.style.transform = '';
        }, 100);
    }
});

let listeningButton = null;

// Sistema de drag genérico
let dragState = {
    isDragging: false,
    element: null,
    initialX: 0,
    initialY: 0,
    startX: 0,
    startY: 0,
    onClick: null
};

let androidPort = null;


let toastsEnabled = true;

const header = document.getElementById('menuHeader');
const menu = document.getElementById('modMenu');
const floatingBtn = document.getElementById('floatingBtn');
const footer = document.getElementById("footer-menu");

const HOTKEY_STORAGE_KEY = "hotkeys";

/* =======================
   HOTKEY STORAGE
======================= */

function loadHotkeys() {
    return JSON.parse(localStorage.getItem(HOTKEY_STORAGE_KEY)) || {};
}

function saveHotkeys(data) {
    localStorage.setItem(HOTKEY_STORAGE_KEY, JSON.stringify(data));
}

function restoreHotkeys() {
    const hotkeys = loadHotkeys();

    // Percorrer todos os botões hotkey
    document.querySelectorAll('.hotkey-button').forEach(btn => {
        const id = btn.id;
        if (!id) return;

        // Pegar tecla salva no localStorage ou usar data-key padrão do HTML
        let key = hotkeys[id] || btn.getAttribute('data-key');

        if (key) {
            btn.setAttribute("data-key", key);
            btn.classList.add("has-key");

            btn.textContent = btn.classList.contains("full-width")
                ? `Hotkey: ${key}`
                : key;
        }
    });
}

/* =======================
   UTILS
======================= */

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

/* =======================
   TOGGLES / SLIDERS
======================= */

function toggleSwitch(el) {
    el.classList.toggle('active');
    const isActive = el.classList.contains('active');
    send_data({ element: el.id, value: isActive });
}

function updateSlider(el, valueId, suffix = '%') {
    const value = el.value;
    document.getElementById(valueId).textContent = value + suffix;
    send_data({ element: el.id, value });
}

function buttonClick(button) {
    const buttonId = button.id;
    const buttonText = button.textContent.trim();

    // Enviar dados para o Android
    send_data({ element: buttonId, value: null });

    // showToast(`${buttonText}`, 'info', 2000, `buttonId-${buttonId}`);
}

/* =======================
   HOTKEY SETUP
======================= */

function setHotkey(button) {
    if (listeningButton === button) {
        stopListening();
        return;
    }

    if (listeningButton) stopListening();

    listeningButton = button;
    button.classList.add('listening');
    button.textContent = 'Press Key...';

    document.addEventListener('keydown', handleHotkeyPress);
}

function handleHotkeyPress(e) {
    if (!listeningButton) return;
    e.preventDefault();

    const modifiers = [];
    if (e.ctrlKey) modifiers.push('Ctrl');
    if (e.altKey) modifiers.push('Alt');
    if (e.shiftKey) modifiers.push('Shift');

    let keyName = e.key;
    const specialKeys = {
        ' ': 'Space',
        'ArrowUp': '↑',
        'ArrowDown': '↓',
        'ArrowLeft': '←',
        'ArrowRight': '→',
        'Escape': 'ESC',
        'Enter': 'Enter',
        'Tab': 'Tab'
    };

    if (specialKeys[keyName]) {
        keyName = specialKeys[keyName];
    } else if (keyName.length === 1) {
        keyName = keyName.toUpperCase();
    }

    const fullKey = modifiers.length
        ? `${modifiers.join('+')}+${keyName}`
        : keyName;

    listeningButton.setAttribute('data-key', fullKey);
    listeningButton.classList.add('has-key');

    listeningButton.textContent = listeningButton.classList.contains('full-width')
        ? `Hotkey: ${fullKey}`
        : fullKey;

    // SALVA HOTKEY
    const hotkeys = loadHotkeys();
    hotkeys[listeningButton.id] = fullKey;
    saveHotkeys(hotkeys);

    stopListening();
}

function stopListening() {
    if (!listeningButton) return;

    listeningButton.classList.remove('listening');
    const key = listeningButton.getAttribute('data-key');

    if (!key) {
        listeningButton.textContent = listeningButton.classList.contains('full-width')
            ? 'Hotkey: No Key'
            : 'No Key';
    }

    listeningButton = null;
    document.removeEventListener('keydown', handleHotkeyPress);
}

/* =======================
   HOTKEY EXECUTION
======================= */
footer.addEventListener('mousedown', () => open_link("https://discord.gg/px5FAXtgGG"))
footer.addEventListener('touchstart', () => open_link("https://discord.gg/px5FAXtgGG"));
document.addEventListener('keydown', e => {
    if (listeningButton) return;

    const modifiers = [];
    if (e.ctrlKey) modifiers.push('Ctrl');
    if (e.altKey) modifiers.push('Alt');
    if (e.shiftKey) modifiers.push('Shift');

    let keyName = e.key;
    const specialKeys = {
        ' ': 'Space',
        'ArrowUp': '↑',
        'ArrowDown': '↓',
        'ArrowLeft': '←',
        'ArrowRight': '→'
    };

    if (specialKeys[keyName]) {
        keyName = specialKeys[keyName];
    } else if (keyName.length === 1) {
        keyName = keyName.toUpperCase();
    }

    const fullKey = modifiers.length
        ? `${modifiers.join('+')}+${keyName}`
        : keyName;

    document.querySelectorAll('.hotkey-button').forEach(btn => {
        if (btn.getAttribute('data-key') !== fullKey) return;

        e.preventDefault();

        // Pegar o label do menu-item
        const menuItem = btn.closest('.menu-item');
        const labelElement = menuItem?.querySelector('.item-label');
        const labelText = labelElement ? labelElement.textContent.trim() : 'Unknown';

        // Verifica se é hotkey de slider (increase/decrease)
        const sliderId = btn.getAttribute('data-slider');
        const action = btn.getAttribute('data-action');

        if (sliderId && action) {
            // É um botão de slider
            const slider = document.getElementById(sliderId);
            if (!slider) return;

            const step = parseFloat(slider.step) || 1;
            const min = parseFloat(slider.min);
            const max = parseFloat(slider.max);
            let value = parseFloat(slider.value);

            if (action === 'increase') {
                value = Math.min(value + step, max);
            } else if (action === 'decrease') {
                value = Math.max(value - step, min);
            }

            slider.value = value;

            // Trigger oninput event para atualizar o display
            const event = new Event('input', { bubbles: true });
            slider.dispatchEvent(event);

            // Mostrar toast com label e valor
            const valueDisplay = menuItem.querySelector('.slider-value')?.textContent || value;
            showToast(`${labelText}: ${valueDisplay}`, 'info', 2000, `slider-${sliderId}`);

            console.log(`Hotkey ${fullKey}: ${action} ${sliderId} to ${value}`);
        } else {
            // É um botão normal (toggle ou action button)
            const toggle = menuItem?.querySelector('.toggle-switch');
            const button = menuItem?.querySelector('.mod-button');

            if (toggle) {
                toggleSwitch(toggle);
                const isActive = toggle.classList.contains('active');
                showToast(`${labelText}: ${isActive ? 'ON' : 'OFF'}`, isActive ? 'success' : 'warning', 2000, `toggle-${toggle.id || labelText}`);
            }
            if (button) {
                button.click();
                const buttonText = button.textContent.trim();
                showToast(`${buttonText}`, 'info', 2000, `button-${button.id || buttonText}`);
            }
        }
    });
});

/* =======================
   DRAG SYSTEM (GENERIC)
======================= */

function getClientCoords(e) {
    if (e.type.startsWith('touch')) {
        const touch = e.type === 'touchend' ? e.changedTouches[0] : e.touches[0];
        return { x: touch.clientX, y: touch.clientY };
    }
    return { x: e.clientX, y: e.clientY };
}

function startDrag(element, e, options = {}) {
    const { ignoreClass = null, onClick = null, dragElement = null } = options;

    if (ignoreClass && e.target.classList.contains(ignoreClass)) return;

    e.preventDefault();

    const coords = getClientCoords(e);
    const elementToMove = dragElement || element;

    // Pegar posição atual antes de qualquer mudança
    const rect = elementToMove.getBoundingClientRect();

    // Converter para absolute se necessário (preservando posição visual)
    const currentPosition = window.getComputedStyle(elementToMove).position;
    if (currentPosition !== 'absolute' && currentPosition !== 'fixed') {
        elementToMove.style.position = 'absolute';
        elementToMove.style.left = rect.left + 'px';
        elementToMove.style.top = rect.top + 'px';
        elementToMove.style.margin = '0'; // Remove margens que podem afetar posicionamento
    }

    dragState.isDragging = true;
    dragState.element = elementToMove;
    dragState.initialX = coords.x - rect.left;
    dragState.initialY = coords.y - rect.top;
    dragState.startX = coords.x;
    dragState.startY = coords.y;
    dragState.onClick = onClick;

    set_is_drag(true);
}

function drag(e) {
    if (!dragState.isDragging || !dragState.element) return;

    e.preventDefault();

    const coords = getClientCoords(e);
    const element = dragState.element;
    const width = element.offsetWidth;
    const height = element.offsetHeight;

    let x = coords.x - dragState.initialX;
    let y = coords.y - dragState.initialY;

    x = clamp(x, 0, window.innerWidth - width);
    y = clamp(y, 0, window.innerHeight - height);

    element.style.left = x + 'px';
    element.style.top = y + 'px';

    set_pos(x, y);
}

function endDrag(e) {
    if (!dragState.isDragging) return;

    // Verifica se foi um clique (movimento pequeno)
    if (dragState.onClick) {
        const coords = getClientCoords(e);
        const dragDistance = Math.abs(coords.x - dragState.startX) + Math.abs(coords.y - dragState.startY);

        if (dragDistance < 10) {
            dragState.onClick();
        }
    }

    dragState.isDragging = false;
    dragState.element = null;
    set_is_drag(false);
}

function makeDraggable(element, options = {}) {
    // Mouse events
    element.addEventListener('mousedown', (e) => startDrag(element, e, options));

    // Touch events
    element.addEventListener('touchstart', (e) => startDrag(element, e, options), { passive: false });
}

// Event listeners globais
document.addEventListener('mousemove', drag);
document.addEventListener('mouseup', endDrag);
document.addEventListener('touchmove', drag, { passive: false });
document.addEventListener('touchend', endDrag);

// Tornar elementos arrastáveis
makeDraggable(header, {
    ignoreClass: 'minimize-btn',
    dragElement: menu  // Arrasta o menu inteiro quando clica no header
});

makeDraggable(floatingBtn, {
    onClick: maximizeMenu
});

/* =======================
   MINIMIZE/MAXIMIZE MENU
======================= */

function minimizeMenu() {
    // Pegar posição atual do menu
    const menuRect = menu.getBoundingClientRect();

    // Posicionar botão flutuante no centro do menu
    const btnCenterX = menuRect.left + (menuRect.width / 2) - (floatingBtn.offsetWidth / 2);
    const btnCenterY = menuRect.top + (menuRect.height / 2) - (floatingBtn.offsetHeight / 2);

    floatingBtn.style.left = btnCenterX + 'px';
    floatingBtn.style.top = btnCenterY + 'px';

    // Ocultar menu e mostrar botão
    menu.classList.add('hidden');
    floatingBtn.classList.add('visible');

    send_element_size_pos(menu.classList.contains('hidden') ? floatingBtn : menu);
}

function maximizeMenu() {
    // Pegar posição atual do botão flutuante
    const btnRect = floatingBtn.getBoundingClientRect();

    // Posicionar menu centralizado onde estava o botão
    let menuCenterX = btnRect.left + (btnRect.width / 2) - (menu.offsetWidth / 2);
    let menuCenterY = btnRect.top + (btnRect.height / 2) - (menu.offsetHeight / 2);

    // Garantir que o menu não saia da tela
    menuCenterX = clamp(menuCenterX, 0, window.innerWidth - menu.offsetWidth);
    menuCenterY = clamp(menuCenterY, 0, window.innerHeight - menu.offsetHeight);

    // Garantir que está como absolute
    menu.style.position = 'absolute';
    menu.style.left = menuCenterX + 'px';
    menu.style.top = menuCenterY + 'px';

    // Mostrar menu e ocultar botão
    menu.classList.remove('hidden');
    floatingBtn.classList.remove('visible');

    send_element_size_pos(menu.classList.contains('hidden') ? floatingBtn : menu);
}

/* =======================
   UI CONTROLS
======================= */

function SetMenuVisibility(value) {


    if (!value) {
        menu.style.opacity = '0';
        menu.style.pointerEvents = 'none';
        floatingBtn.style.opacity = '0';
        floatingBtn.style.pointerEvents = 'none';
        set_pos(0, 0);
        set_size(0, 0);
    } else {
        menu.style.opacity = '';
        menu.style.pointerEvents = '';
        floatingBtn.style.opacity = '';
        floatingBtn.style.pointerEvents = '';
        send_element_size_pos(menu.classList.contains('hidden') ? floatingBtn : menu);
    }

}

function SetToasts(value) {


    // Se desabilitar, remover todos os toasts ativos
    if (!value) {
        activeToasts.forEach((toast) => {
            removeToast(toast);
        });
        activeToasts.clear();
    }

    toastsEnabled = value;
}

/* =======================
   TOAST NOTIFICATIONS
======================= */

// Armazena toasts ativos por ID
const activeToasts = new Map();

function showToast(message, type = 'info', duration = 2000, toastId = null) {
    // Verificar se toasts estão habilitados
    if (!toastsEnabled) return null;

    const container = document.getElementById('toastContainer');

    // Se tem ID e já existe um toast com esse ID, atualizar ao invés de criar novo
    if (toastId && activeToasts.has(toastId)) {
        const existingToast = activeToasts.get(toastId);
        const messageElement = existingToast.querySelector('.toast-message');
        if (messageElement) {
            messageElement.textContent = message;
        }

        // Reiniciar animação da barra de progresso
        const progressBar = existingToast.querySelector('.toast-progress');
        if (progressBar) {
            progressBar.style.animation = 'none';
            setTimeout(() => {
                progressBar.style.animation = '';
            }, 10);
        }

        // Reiniciar timer de auto-remover
        if (existingToast.removeTimer) {
            clearTimeout(existingToast.removeTimer);
        }
        if (duration > 0) {
            existingToast.removeTimer = setTimeout(() => removeToast(existingToast, toastId), duration);
        }

        return existingToast;
    }

    // Ícones para cada tipo
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    // Títulos para cada tipo
    const titles = {
        success: 'Success',
        error: 'Error',
        warning: 'Warning',
        info: 'Info'
    };

    // Criar toast
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    toast.innerHTML = `
        <div class="toast-close">×</div>
        <div class="toast-header">
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span>${titles[type] || titles.info}</span>
        </div>
        <div class="toast-message">${message}</div>
        ${duration > 0 ? '<div class="toast-progress"></div>' : ''}
    `;

    // Adicionar ao container
    container.appendChild(toast);

    // Armazenar referência se tem ID
    if (toastId) {
        activeToasts.set(toastId, toast);
    }

    // Botão de fechar
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => removeToast(toast, toastId));

    // Auto-remover após duração
    if (duration > 0) {
        toast.removeTimer = setTimeout(() => removeToast(toast, toastId), duration);
    }

    return toast;
}

function removeToast(toast, toastId = null) {
    if (!toast || toast.classList.contains('removing')) return;

    // Limpar timer se existir
    if (toast.removeTimer) {
        clearTimeout(toast.removeTimer);
    }

    // Remover do mapa de toasts ativos
    if (toastId && activeToasts.has(toastId)) {
        activeToasts.delete(toastId);
    }

    toast.classList.add('removing');

    setTimeout(() => {
        if (toast.parentElement) {
            toast.parentElement.removeChild(toast);
        }
    }, 300); // Tempo da animação
}

/* =======================
   ANDROID BRIDGE
======================= */


window.addEventListener("message", event => {
    const json = JSON.parse(event.data)
    console.error(event.data)
    if (json.type === "init") {
        androidPort = event.ports[0];
    }
});
function set_size(height, width) {
    if (androidPort)
        androidPort.postMessage(JSON.stringify({ "type": "size", height, width }));
}
function set_pos(x, y) {
    if (androidPort)
        androidPort.postMessage(JSON.stringify({ "type": "position", x, y }));
}
function set_is_drag(isdrag) {
    if (androidPort)
        androidPort.postMessage(JSON.stringify({ "type": "drag", isdrag }));
}
function send_data(data) {
    if (handle_data(data)) return;
    if (androidPort)
        androidPort.postMessage(JSON.stringify({ "type": "data", data }));
}
function open_link(url) {

    if (androidPort)
        androidPort.postMessage(JSON.stringify({ "type": "open_link", url }));
}

function handle_data(data) {
    switch (data.element) {
        case "disable_toast": {
            SetToasts(!data.value);
            return true;
        }
        case "hide_menu": {
            SetMenuVisibility(!data.value)
            return true;
        }
    }
    return false;
}
window.addEventListener("message", event => {
    if (event.data === "init") {
        androidPort = event.ports[0];
    }
});

/* =======================
   INIT
======================= */
function send_element_size_pos(element) {
    let load_interval = setInterval(() => {
        if (Native == null) return;
        const reacts = element.getBoundingClientRect();
        if (reacts.height == 0 && reacts.width == 0) return
        set_size(reacts.height, reacts.width);
        set_pos(reacts.left, reacts.top);
        clearInterval(load_interval);
    }, 500);
}
window.addEventListener('load', () => {
    restoreHotkeys();
    let load_interval = setInterval(() => {
        if (Native == null || androidPort == null) return;

        send_element_size_pos(menu);
        clearInterval(load_interval);
    });

    Native.init();
});

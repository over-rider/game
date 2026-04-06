// Enemy Types Configuration
const ENEMY_TYPES = [
    { type: 'normal', hp: 1, exp: 1, p: 0.70, className: '' },
    { type: 'tank', hp: 3, exp: 5, p: 0.20, className: 'tank' },
    { type: 'bonus', hp: 1, exp: 15, p: 0.10, className: 'bonus' }
];

// Game State
const GAME_STATE = {
    level: 1,
    currentExp: 0,
    nextExp: 10,
    baseClickRadius: 60, // Initial radius in pixels
    radiusGrowthPerLevel: 15,
    enemies: [],
    maxEnemies: 30,
    spawnRateMs: 800
};

// DOM Elements
const elements = {
    level: document.getElementById('player-level'),
    expBar: document.getElementById('exp-bar'),
    currentExp: document.getElementById('current-exp'),
    nextExp: document.getElementById('next-exp'),
    radiusDisplay: document.getElementById('click-radius-display'),
    container: document.getElementById('entities-container'),
    characterAvatar: document.querySelector('.character-avatar')
};

// Game Loop / Timers
let spawnTimer = null;

function initGame() {
    updateUI();
    startGameLoop();
    
    // Add click listener to the game area
    elements.container.addEventListener('mousedown', handleContainerClick);
}

function startGameLoop() {
    spawnTimer = setInterval(spawnEnemy, GAME_STATE.spawnRateMs);
}

function spawnEnemy() {
    const currentOnScreen = elements.container.querySelectorAll('.enemy:not(.dying)').length;
    if (currentOnScreen >= GAME_STATE.maxEnemies) return;

    const containerRect = elements.container.getBoundingClientRect();
    const padding = 32; 
    
    const x = Math.max(padding, Math.min(containerRect.width - padding, padding + Math.random() * (containerRect.width - padding * 2)));
    const y = Math.max(padding, Math.min(containerRect.height - padding, padding + Math.random() * (containerRect.height - padding * 2)));

    // Choose enemy type based on probability
    const rand = Math.random();
    let typeConfig = ENEMY_TYPES[0];
    let cumulative = 0;
    for (const config of ENEMY_TYPES) {
        cumulative += config.p;
        if (rand < cumulative) {
            typeConfig = config;
            break;
        }
    }

    const enemyData = {
        id: Date.now() + Math.random().toString(),
        x: x,
        y: y,
        hp: typeConfig.hp,
        exp: typeConfig.exp,
        type: typeConfig.type,
        element: null
    };

    const el = document.createElement('div');
    // Ensure className has space between 'enemy' and specific class if any
    el.className = `enemy ${typeConfig.className}`.trim();
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    
    enemyData.element = el;
    GAME_STATE.enemies.push(enemyData);
    elements.container.appendChild(el);
}

function calculateCurrentRadius() {
    return GAME_STATE.baseClickRadius + (GAME_STATE.level - 1) * GAME_STATE.radiusGrowthPerLevel;
}

function handleContainerClick(e) {
    initAudio();
    playClickSound();

    const rect = elements.container.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    
    const currentRadius = calculateCurrentRadius();
    createRipple(clickX, clickY, currentRadius);

    let hitCount = 0;

    // Check collision
    for (let i = GAME_STATE.enemies.length - 1; i >= 0; i--) {
        const enemy = GAME_STATE.enemies[i];
        
        const dx = clickX - enemy.x;
        const dy = clickY - enemy.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance <= currentRadius) {
            damageEnemy(enemy, i);
            hitCount++;
        }
    }
    
    // Character pulse
    elements.characterAvatar.style.transform = 'scale(1.05)';
    setTimeout(() => {
        elements.characterAvatar.style.transform = '';
    }, 100);
}

function createRipple(x, y, radius) {
    const ripple = document.createElement('div');
    ripple.className = 'ripple';
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    
    const diameter = radius * 2;
    ripple.style.width = `${diameter}px`;
    ripple.style.height = `${diameter}px`;
    
    elements.container.appendChild(ripple);
    
    setTimeout(() => {
        ripple.remove();
    }, 400);
}

function damageEnemy(enemy, index) {
    enemy.hp -= 1;
    const el = enemy.element;
    
    // Reset damage animation if clicked again quickly
    el.classList.remove('damage-flash');
    void el.offsetWidth; // Trigger reflow

    if (enemy.hp <= 0) {
        playDefeatSound();
        // Destroy
        GAME_STATE.enemies.splice(index, 1);
        el.classList.add('dying');
        
        createFloatingText(enemy.x, enemy.y, `+${enemy.exp}`);
    
        setTimeout(() => {
            el.remove();
        }, 300);
    
        addExp(enemy.exp);
    } else {
        // Just take damage
        el.classList.add('damage-flash');
    }
}

function createFloatingText(x, y, text) {
    const fl = document.createElement('div');
    fl.className = 'floating-text';
    fl.textContent = text;
    fl.style.left = `${x}px`;
    fl.style.top = `${y}px`;
    elements.container.appendChild(fl);
    
    setTimeout(() => {
        fl.remove();
    }, 800);
}

function addExp(amount) {
    GAME_STATE.currentExp += amount;
    
    if (GAME_STATE.currentExp >= GAME_STATE.nextExp) {
        levelUp();
    } else {
        updateUI();
    }
}

function levelUp() {
    GAME_STATE.currentExp = GAME_STATE.currentExp - GAME_STATE.nextExp;
    GAME_STATE.level++;
    
    GAME_STATE.nextExp = Math.floor(GAME_STATE.nextExp * 1.5);
    GAME_STATE.maxEnemies = Math.min(100, GAME_STATE.maxEnemies + 2);
    GAME_STATE.spawnRateMs = Math.max(200, GAME_STATE.spawnRateMs * 0.9);
    
    clearInterval(spawnTimer);
    startGameLoop();

    const overlay = document.createElement('div');
    overlay.className = 'level-up-overlay active';
    document.body.appendChild(overlay);
    setTimeout(() => overlay.remove(), 800);

    updateUI();
}

function updatePlayerImage() {
    let imgUrl = 'images/player_lv1.png';
    if (GAME_STATE.level >= 10) {
        imgUrl = 'images/player_lv10.png';
    } else if (GAME_STATE.level >= 5) {
        imgUrl = 'images/player_lv5.png';
    }
    
    const currentBg = elements.characterAvatar.style.backgroundImage;
    // Basic check to see if we need to update
    if (!currentBg.includes(imgUrl.split('/').pop())) {
        elements.characterAvatar.style.backgroundImage = `url('${imgUrl}')`;
        elements.characterAvatar.style.backgroundSize = 'contain';
        elements.characterAvatar.style.backgroundPosition = 'center';
        elements.characterAvatar.style.backgroundRepeat = 'no-repeat';
        
        // Add a flashy spin effect when evolving
        if (currentBg) { // Only animate if it's not the initial load
            elements.characterAvatar.style.transform = 'scale(1.2) rotate(360deg)';
            elements.characterAvatar.style.transition = 'transform 0.5s ease-out';
            setTimeout(() => {
                elements.characterAvatar.style.transform = '';
                setTimeout(() => {
                    elements.characterAvatar.style.transition = 'transform 0.1s';
                }, 100);
            }, 500);
        }
    }
}

function updateUI() {
    elements.level.textContent = GAME_STATE.level;
    elements.currentExp.textContent = GAME_STATE.currentExp;
    elements.nextExp.textContent = GAME_STATE.nextExp;
    
    const percentage = Math.min(100, (GAME_STATE.currentExp / GAME_STATE.nextExp) * 100);
    elements.expBar.style.width = `${percentage}%`;
    
    elements.radiusDisplay.textContent = `${calculateCurrentRadius()}px`;
    updatePlayerImage();
}

// Start game
window.addEventListener('load', initGame);

// --- AUDIO SYSTEM ---
let audioCtx = null;
let bgmGain = null;
let isBgmPlaying = false;

function initAudio() {
    if (audioCtx) return; // Already initialized
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    
    audioCtx = new AudioContext();
    
    // Master volume for BGM
    bgmGain = audioCtx.createGain();
    bgmGain.gain.value = 0.05; // Calm, quiet BGM
    bgmGain.connect(audioCtx.destination);
    
    startBGM();
}

function playClickSound() {
    if (!audioCtx) return;
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.05);
    
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
}

function playDefeatSound() {
    if (!audioCtx) return;
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.2);
    
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.2);
}

function startBGM() {
    if (isBgmPlaying || !audioCtx) return;
    isBgmPlaying = true;
    
    // Simple mysterious arpeggio melody
    const notes = [220.00, 261.63, 329.63, 261.63, 349.23, 329.63, 261.63, 220.00]; // A C E C F E C A
    let noteIndex = 0;
    
    function playNextNote() {
        if (!isBgmPlaying) return;
        
        const osc = audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = notes[noteIndex];
        
        const noteGain = audioCtx.createGain();
        noteGain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        noteGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
        
        osc.connect(noteGain);
        noteGain.connect(bgmGain);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.25);
        
        noteIndex = (noteIndex + 1) % notes.length;
        
        setTimeout(playNextNote, 250); // 240 BPM
    }
    
    playNextNote();
}

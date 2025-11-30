<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref, computed } from 'vue';
import * as THREE from 'three';

const apiKey = ""; // System provides this

const stats = reactive({
    hunger: 80, energy: 80, fun: 80, hygiene: 100
});
const isAlive = ref(true);
const deathReason = ref('');
const currentAction = ref<'eating'|'playing'|'cleaning'|null>(null);
const isSleeping = ref(false);
const poopCount = ref(0);
const poopObjects = new Array<THREE.Mesh>();

// LLM Features State
const showChat = ref(false);
const chatMessage = ref('');
const customResponse = ref(''); // Stores LLM response
const dreamText = ref('');      // Stores LLM dream
const isGenerating = ref(false);

let scene: THREE.Scene<THREE.Object3DEventMap>, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer, petGroup: THREE.Object3D<THREE.Object3DEventMap>, petBody: THREE.Object3D<THREE.Object3DEventMap>, leftEye, rightEye, zzzGroup: THREE.Object3D<THREE.Object3DEventMap>;
let time = 0;
let animationFrameId: number;

const isBusy = computed(() => currentAction.value !== null || isSleeping.value || isGenerating.value);

// Display Logic: Hierarchy of what text to show
const displayText = computed(() => {
    if (isSleeping.value && dreamText.value) return "Dreaming: " + dreamText.value;
    if (isSleeping.value) return "Zzzzz...";
    if (customResponse.value) return customResponse.value;
    
    switch(currentAction.value) {
        case 'eating': return "Nom nom nom!";
        case 'playing': return "Weeeeee!";
        case 'cleaning': return "Scrub scrub...";
        default: return null;
    }
});

const callGemini = async (systemPrompt: string, userPrompt: string) => {
    if (!apiKey) return "I can't speak right now (No API Key)";
    isGenerating.value = true;
    try {
        // Retry logic
        for (let i = 0; i < 3; i++) {
            try {
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: userPrompt }] }],
                        systemInstruction: { parts: [{ text: systemPrompt }] }
                    })
                });
                if (!response.ok) throw new Error('Network response was not ok');
                const data = await response.json();
                isGenerating.value = false;
                return data.candidates[0].content.parts[0].text;
            } catch (e) {
                await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
            }
        }
        throw new Error('Max retries reached');
    } catch (error) {
        isGenerating.value = false;
        console.error("Gemini Error:", error);
        return "...";
    }
};

const getStatColor = (val: number) => {
    if (val > 50) return '#66BB6A';
    if (val > 20) return '#FFCA28';
    return '#EF5350';
};

// --- 5. Actions (Depend on isBusy) ---

const sendMessage = async () => {
    if (!chatMessage.value.trim() || isGenerating.value) return;
    
    const msg = chatMessage.value;
    chatMessage.value = '';
    showChat.value = false; // Close chat to show bubble better
    customResponse.value = ''; // Clear old

    // Contextual Prompt
    const systemPrompt = `You are a cute, cartoonish virtual pet blob. 
    Your stats are: Hunger ${stats.hunger}/100 (Lower is hungrier), Energy ${stats.energy}/100, Fun ${stats.fun}/100.
    Personality: Simple, emoji-loving, speaks in short cute sentences.
    If hunger is low (<30), complain about food. If energy is low, yawn.
    Respond to the user's message in character. Max 15 words.`;
    
    const response = await callGemini(systemPrompt, `User said: "${msg}"`);
    customResponse.value = response;
    
    // Clear response after 5 seconds
    setTimeout(() => { if(customResponse.value === response) customResponse.value = ''; }, 5000);
};

const generateDream = async () => {
    const systemPrompt = `You are the narrator for a virtual pet. 
    The pet is sleeping. Stats: Fun ${stats.fun}, Hunger ${stats.hunger}.
    Describe a very brief, cute abstract dream it is having based on these stats. 
    (e.g. Dreaming of giant burgers if hungry). Max 8 words. Use emojis.`;
    
    const response = await callGemini(systemPrompt, "Generate dream");
    if(isSleeping.value) dreamText.value = response;
};

const toggleSleep = () => {
    if (currentAction.value) return;
    isSleeping.value = !isSleeping.value;
    
    if(isSleeping.value) {
        petBody.scale.set(1.1, 0.8, 1.1);
        // Move the entire group down
        petGroup.position.y = -0.4;
        showChat.value = false;
        customResponse.value = '';
        generateDream(); // ✨ Trigger Gemini Dream
    } else {
        petBody.scale.set(1, 1, 1);
        // Move the group back up
        petGroup.position.y = 0;
        dreamText.value = '';
    }
};

const die = (reason: string) => {
    isAlive.value = false;
    deathReason.value = reason;
    if (petGroup) petGroup.rotation.z = Math.PI / 2;
};

const startAction = (actionName: "eating" | "playing" | "cleaning" | null, duration: number | undefined) => {
    currentAction.value = actionName;
    customResponse.value = ''; // Clear any chat msg
    setTimeout(() => {
        currentAction.value = null;
    }, duration);
};

const feed = () => {
    if (isBusy.value) return;
    startAction('eating', 2000);
    stats.hunger = Math.min(100, stats.hunger + 30);
    if (Math.random() > 0.7) setTimeout(spawnPoop, 2000);
};

const play = () => {
    if (isBusy.value) return;
    startAction('playing', 3000);
    stats.fun = Math.min(100, stats.fun + 30);
    stats.energy = Math.max(0, stats.energy - 10);
    stats.hunger = Math.max(0, stats.hunger - 5);
};

const clean = () => {
    if (isBusy.value) return;
    startAction('cleaning', 1500);
    stats.hygiene = Math.min(100, stats.hygiene + 40);
    clearPoop();
};

const toggleChat = () => {
    showChat.value = !showChat.value;
    // Focus input if showing
    if (showChat.value) {
        setTimeout(() => (document.querySelector('.chat-input') as HTMLElement)?.focus(), 50);
    }
};

const createZTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d')!;
    context.font = 'Bold 40px "Fredoka One", sans-serif';
    context.fillStyle = '#333';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('Z', 32, 32);
    return new THREE.CanvasTexture(canvas);
};

const resetZSprite = (sprite: THREE.Sprite<THREE.Object3DEventMap>, i: number) => {
    sprite.position.set((Math.random() - 0.5) * 0.5, 2.5, (Math.random() - 0.5) * 0.5);
    sprite.material.opacity = 0;
    sprite.userData.delay = i * 40; // Stagger start
};

const initThreeJS = () => {
    const container = document.getElementById('canvas-container')!;
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#b2ebf2'); 
    scene.fog = new THREE.Fog('#b2ebf2', 10, 25);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 2, 8);
    camera.lookAt(0, 0.5, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 7);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const createToonMaterial = (color: string) => {
        return new THREE.MeshToonMaterial({
            color: color,
            gradientMap: null 
        });
    };

    // Ground
    const planeGeometry = new THREE.PlaneGeometry(100, 100);
    const planeMaterial = createToonMaterial('#81C784');
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    scene.add(plane);

    petGroup = new THREE.Group();
    
    // Body (Sphere)
    const bodyGeometry = new THREE.SphereGeometry(1, 32, 32);
    const bodyMaterial = createToonMaterial('#FF8A65');
    // Outline
    const outlineMaterial = new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.BackSide });
    const outlineMesh = new THREE.Mesh(bodyGeometry, outlineMaterial);
    outlineMesh.scale.set(1.03, 1.03, 1.03);
    
    petBody = new THREE.Mesh(bodyGeometry, bodyMaterial);
    petBody.position.y = 1;
    petBody.castShadow = true;
    petBody.add(outlineMesh);
    petGroup.add(petBody);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#000000' });
    const sparkleGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });

    leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.35, 1.3, 0.85);
    const leftSparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    leftSparkle.position.set(-0.05, 0.05, 0.1);
    leftEye.add(leftSparkle);
    petGroup.add(leftEye);

    rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.35, 1.3, 0.85);
    const rightSparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    rightSparkle.position.set(-0.05, 0.05, 0.1);
    rightEye.add(rightSparkle);
    petGroup.add(rightEye);

    // Blush
    const blushGeo = new THREE.CircleGeometry(0.15, 16);
    const blushMat = new THREE.MeshBasicMaterial({ color: '#FFAB91', transparent: true, opacity: 0.8 });
    const leftBlush = new THREE.Mesh(blushGeo, blushMat);
    leftBlush.position.set(-0.5, 1.1, 0.88);
    leftBlush.rotation.y = -0.3;
    petGroup.add(leftBlush);

    const rightBlush = new THREE.Mesh(blushGeo, blushMat);
    rightBlush.position.set(0.5, 1.1, 0.88);
    rightBlush.rotation.y = 0.3;
    petGroup.add(rightBlush);

    scene.add(petGroup);

    // Zzz Sprites
    zzzGroup = new THREE.Group();
    scene.add(zzzGroup);
    zzzGroup.visible = false;

    const zTexture = createZTexture();
    const zMaterial = new THREE.SpriteMaterial({ map: zTexture, color: 0x555555, transparent: true });

    for (let i = 0; i < 3; i++) {
        const zSprite = new THREE.Sprite(zMaterial.clone());
        zSprite.scale.set(0.5, 0.5, 1);
        zSprite.userData = { speed: 0.02 + Math.random() * 0.01 };
        resetZSprite(zSprite, i);
        zzzGroup.add(zSprite);
    }
};

const spawnPoop = () => {
    const poopGeo = new THREE.ConeGeometry(0.2, 0.4, 8);
    const poopMat = new THREE.MeshToonMaterial({ color: '#5D4037' });
    const poop = new THREE.Mesh(poopGeo, poopMat);
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.5 + Math.random();
    poop.position.set(Math.cos(angle) * radius, 0.2, Math.sin(angle) * radius);
    poop.castShadow = true;
    
    const outlineGeo = new THREE.ConeGeometry(0.2, 0.4, 8);
    const outlineMat = new THREE.MeshBasicMaterial({ color: '#222', side: THREE.BackSide });
    const outline = new THREE.Mesh(outlineGeo, outlineMat);
    outline.scale.set(1.1, 1.1, 1.1);
    poop.add(outline);

    scene.add(poop);
    poopObjects.push(poop);
    poopCount.value++;
};

const clearPoop = () => {
    poopObjects.forEach(obj => scene.remove(obj));
    poopObjects.length = 0;
    poopCount.value = 0;
};

// --- 7. Loops & Init ---

const animate = () => {
    animationFrameId = requestAnimationFrame(animate);
    time += 0.05;

    if (isAlive.value) {
        if (!isSleeping.value && !currentAction.value) {
            petBody.scale.y = 1 + Math.sin(time) * 0.03;
            petBody.scale.x = 1 - Math.sin(time) * 0.03;
            petBody.scale.z = 1 - Math.sin(time) * 0.03;
            petGroup.position.y = Math.sin(time * 2) * 0.1;
        }

        if (currentAction.value === 'eating') {
            petGroup.position.y = Math.abs(Math.sin(time * 5)) * 0.8;
            petBody.scale.set(1, 1, 1);
        } else if (currentAction.value === 'playing') {
            petGroup.rotation.y += 0.1;
            petGroup.position.y = Math.abs(Math.sin(time * 8)) * 1.5;
        } else if (currentAction.value === 'cleaning') {
            petGroup.rotation.z = Math.sin(time * 10) * 0.2;
            petGroup.position.y = 0;
        } else if (isSleeping.value) {
            petBody.scale.y = 0.8 + Math.sin(time * 0.5) * 0.02;
            petBody.scale.x = 1.1 - Math.sin(time * 0.5) * 0.02;
            petBody.scale.z = 1.1 - Math.sin(time * 0.5) * 0.02;
            // Position is handled in toggleSleep
            petGroup.rotation.y = 0;
            petGroup.rotation.z = 0;

            // Animate Zzz's
            zzzGroup.visible = true;
            zzzGroup.children.forEach((zSprite, i: number) => {
                if (zSprite.userData.delay > 0) {
                    zSprite.userData.delay--;
                } else {
                    zSprite.position.y += zSprite.userData.speed;
                    zSprite.position.x += Math.sin(time + i) * 0.01; // Wiggle
                    if (zSprite.position.y < 3.5) {
                        // @ts-ignore
                        zSprite.material.opacity = Math.min(1, zSprite.material.opacity + 0.05);
                    } else {
                        // @ts-ignore
                        zSprite.material.opacity -= 0.02; // Fade out
                    }
                    // @ts-ignore
                    if (zSprite.material.opacity <= 0 && zSprite.position.y > 3.5) {
                        // @ts-ignore
                        resetZSprite(zSprite, 0);
                    }
                }
            });
        } else {
            petGroup.rotation.y = THREE.MathUtils.lerp(petGroup.rotation.y, 0, 0.1);
            petGroup.rotation.z = THREE.MathUtils.lerp(petGroup.rotation.z, 0, 0.1);
            
            if (zzzGroup && zzzGroup.visible) {
                zzzGroup.visible = false;
                zzzGroup.children.forEach((z: any, i: any) => resetZSprite(z, i));
            }
        }
    }
    renderer.render(scene, camera);
};

const startGameLoop = () => {
    const loop = setInterval(() => {
        if (!isAlive.value) {
            clearInterval(loop);
            return;
        }
        if (isSleeping.value) {
            stats.energy = Math.min(100, stats.energy + 5);
            stats.hunger = Math.max(0, stats.hunger - 0.5);
        } else {
            stats.energy = Math.max(0, stats.energy - 0.2);
            stats.hunger = Math.max(0, stats.hunger - 0.5);
            stats.fun = Math.max(0, stats.fun - 0.3);
        }
        
        if (poopCount.value > 0) stats.hygiene = Math.max(0, stats.hygiene - (0.5 * poopCount.value));

        if (!isSleeping.value && currentAction.value === null && poopCount.value < 5) {
            const chance = 0.005 + (stats.hunger > 80 ? 0.005 : 0);
            if (Math.random() < chance) spawnPoop();
        }

        if (stats.hunger <= 0) die('starvation');
        if (stats.energy <= 0) die('exhaustion');
        if (stats.fun <= 0) die('sadness');
        if (stats.hygiene <= 0) die('poor hygiene');
    }, 500);
    return loop;
};
let gameInterval: number | undefined = undefined;

const restartGame = () => {
    Object.assign(stats, { hunger: 80, energy: 80, fun: 80, hygiene: 100 });
    isAlive.value = true;
    isSleeping.value = false;
    currentAction.value = null;
    customResponse.value = '';
    dreamText.value = '';
    clearPoop();
    deathReason.value = '';
    if (petGroup) petGroup.rotation.z = 0;
    clearInterval(gameInterval);
    gameInterval = startGameLoop();
};

const onWindowResize = () => {
    if(camera && renderer) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }
};

onMounted(() => {
    initThreeJS();
    animate();
    gameInterval = startGameLoop();
    window.addEventListener('resize', onWindowResize);
});

onUnmounted(() => {
    window.removeEventListener('resize', onWindowResize);
    cancelAnimationFrame(animationFrameId);
    clearInterval(gameInterval);
});
</script>
<template>
    <div id="canvas-container"></div>
    <div id="app">
        <div class="night-overlay" :class="{ active: isSleeping }"></div>

        <div class="ui-container">
            <!-- Stats -->
            <div class="stats-bar" v-if="isAlive">
                <div class="stat-item">
                    <span class="stat-label">Hunger</span>
                    <div class="progress-bg">
                        <div class="progress-fill" :style="{ width: stats.hunger + '%', backgroundColor: getStatColor(stats.hunger) }"></div>
                    </div>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Energy</span>
                    <div class="progress-bg">
                        <div class="progress-fill" :style="{ width: stats.energy + '%', backgroundColor: getStatColor(stats.energy) }"></div>
                    </div>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Fun</span>
                    <div class="progress-bg">
                        <div class="progress-fill" :style="{ width: stats.fun + '%', backgroundColor: getStatColor(stats.fun) }"></div>
                    </div>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Hygiene</span>
                    <div class="progress-bg">
                        <div class="progress-fill" :style="{ width: stats.hygiene + '%', backgroundColor: getStatColor(stats.hygiene) }"></div>
                    </div>
                </div>
            </div>

            <!-- Speech Bubble -->
            <div class="status-message" v-if="displayText && isAlive">
                {{ displayText }}
            </div>
            <div class="status-message" v-else-if="isGenerating" style="font-size: 16px; color: #666;">
                <span class="loading-dots">Thinking</span>
            </div>
            <div class="status-message" v-else-if="poopCount > 0 && isAlive" style="color: #5D4037;">
                It smells in here! 💩
            </div>

            <!-- Chat Interface -->
            <div class="chat-interface" v-if="showChat && isAlive && !isSleeping">
                <input type="text" class="chat-input" v-model="chatMessage" @keyup.enter="sendMessage" placeholder="Say something..." maxlength="30">
                <button class="btn-send" @click="sendMessage">Send</button>
            </div>

            <!-- Controls -->
            <div class="controls" v-if="isAlive">
                <button @click="feed" :disabled="isBusy" class="btn-feed">
                    🍖 Feed
                </button>
                <button @click="play" :disabled="isBusy || isSleeping" class="btn-play">
                    🎾 Play
                </button>
                <button @click="toggleSleep" :disabled="isBusy && !isSleeping" class="btn-sleep">
                    <span v-if="!isSleeping">💤 Sleep</span>
                    <span v-else>☀️ Wake Up</span>
                </button>
                <button @click="clean" :disabled="isBusy || poopCount === 0 || isSleeping" class="btn-clean">
                    🧹 Clean
                </button>
                <button @click="toggleChat" :disabled="isSleeping" class="btn-chat">
                    ✨ Chat
                </button>
            </div>
        </div>

        <!-- Game Over -->
        <div class="modal-overlay" v-if="!isAlive">
            <div class="modal">
                <h1>Oh no!</h1>
                <p>Your pet has run away due to {{ deathReason }}.</p>
                <button class="btn-restart" @click="restartGame">Try Again</button>
            </div>
        </div>
    </div>
</template>
<style scoped>
#canvas-container {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
}

.ui-container {
    position: relative;
    z-index: 10;
    padding: 20px;
    display: flex;
    flex-direction: column;
    height: 100%;
    box-sizing: border-box;
    pointer-events: none;
}

.stats-bar {
    display: flex;
    gap: 15px;
    background: rgba(255, 255, 255, 0.9);
    padding: 15px;
    border-radius: 20px;
    border: 3px solid #333; /* Cartoon outline */
    box-shadow: 5px 5px 0px rgba(0,0,0,0.2);
    max-width: 600px;
    margin: 0 auto;
    pointer-events: auto;
    flex-wrap: wrap;
    justify-content: center;
}

.stat-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 80px;
}

.stat-label {
    font-weight: bold;
    font-size: 14px;
    color: #333;
    font-family: 'Fredoka One', cursive;
    margin-bottom: 5px;
    text-transform: uppercase;
}

.progress-bg {
    width: 100%;
    height: 12px;
    background: #333;
    border-radius: 6px;
    overflow: hidden;
    border: 2px solid #333;
}

.progress-fill {
    height: 100%;
    transition: width 0.5s ease, background-color 0.5s ease;
}

.controls {
    margin-top: auto;
    display: flex;
    justify-content: center;
    gap: 15px;
    padding-bottom: 30px;
    pointer-events: auto;
    flex-wrap: wrap;
}

button {
    background: white;
    border: 3px solid #333;
    padding: 12px 20px;
    border-radius: 15px;
    font-family: 'Fredoka One', cursive;
    font-size: 16px;
    color: #333;
    box-shadow: 4px 4px 0px #333;
    cursor: pointer;
    transition: transform 0.1s, box-shadow 0.1s;
    display: flex;
    align-items: center;
    gap: 8px;
}

button:active {
    transform: translate(2px, 2px);
    box-shadow: 2px 2px 0px #333;
}

button:disabled {
    opacity: 0.6;
    filter: grayscale(1);
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
    background: #eee;
}

.btn-feed:hover { background-color: #FFCCBC; }
.btn-play:hover { background-color: #BBDEFB; }
.btn-sleep:hover { background-color: #D1C4E9; }
.btn-clean:hover { background-color: #C8E6C9; }
.btn-chat { color: #E91E63; }
.btn-chat:hover { background-color: #F8BBD0; }

.status-message {
    position: absolute;
    top: 140px;
    left: 50%;
    transform: translateX(-50%);
    background: white;
    padding: 15px 25px;
    border-radius: 30px;
    border: 3px solid #333;
    font-family: 'Fredoka One', cursive;
    font-size: 20px;
    color: #333;
    box-shadow: 5px 5px 0 rgba(0,0,0,0.1);
    pointer-events: none;
    max-width: 80%;
    text-align: center;
    z-index: 20;
}

.status-message::after {
    content: '';
    position: absolute;
    bottom: -15px;
    left: 50%;
    transform: translateX(-50%);
    border-width: 15px 15px 0;
    border-style: solid;
    border-color: #333 transparent transparent transparent;
}
.status-message::before {
    content: '';
    position: absolute;
    bottom: -10px;
    left: 50%;
    transform: translateX(-50%);
    border-width: 12px 12px 0;
    border-style: solid;
    border-color: white transparent transparent transparent;
    z-index: 1;
}

.chat-interface {
    position: absolute;
    bottom: 100px;
    left: 50%;
    transform: translateX(-50%);
    width: 300px;
    display: flex;
    gap: 10px;
    pointer-events: auto;
    background: rgba(255, 255, 255, 0.9);
    padding: 10px;
    border-radius: 15px;
    border: 3px solid #333;
    box-shadow: 4px 4px 0 rgba(0,0,0,0.2);
}

.chat-input {
    flex: 1;
    padding: 8px;
    border: 2px solid #ccc;
    border-radius: 8px;
    font-family: 'Nunito', sans-serif;
    font-weight: bold;
    outline: none;
}
.chat-input:focus {
    border-color: #E91E63;
}

.btn-send {
    padding: 5px 15px;
    font-size: 14px;
    background: #E91E63;
    color: white;
    box-shadow: 2px 2px 0 #333;
}

.modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0,0,0,0.8);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 100;
    pointer-events: auto;
}

.modal {
    background: white;
    padding: 40px;
    border-radius: 20px;
    text-align: center;
    max-width: 400px;
    border: 4px solid #333;
    box-shadow: 10px 10px 0 #333;
}

.modal h1 {
    font-family: 'Fredoka One', cursive;
    color: #FF7043;
    margin-top: 0;
    text-transform: uppercase;
    letter-spacing: 2px;
}

.night-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(10, 10, 50, 0.7);
    pointer-events: none;
    opacity: 0;
    transition: opacity 1s;
    z-index: 5;
}
.night-overlay.active {
    opacity: 1;
}

.loading-dots::after {
    content: ' .';
    animation: dots 1s steps(5, end) infinite;
}
@keyframes dots {
    0%, 20% { content: ' .'; }
    40% { content: ' ..'; }
    60% { content: ' ...'; }
    80%, 100% { content: ''; }
}
</style>

import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import * as THREE from 'three';

export type PetStats = {
  hunger: number;
  energy: number;
  fun: number;
  hygiene: number;
};

export type PetAction = 'eating' | 'playing' | 'cleaning' | null;

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent';
const MAX_RETRIES = 3;
const RETRY_BASE_DELAY = 1000;

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

export const usePetGame = (apiKey = '') => {
  const stats = reactive<PetStats>({ hunger: 80, energy: 80, fun: 80, hygiene: 100 });
  const isAlive = ref(true);
  const deathReason = ref('');
  const currentAction = ref<PetAction>(null);
  const isSleeping = ref(false);
  const poopCount = ref(0);
  const poopObjects: THREE.Mesh[] = [];

  const showChat = ref(false);
  const chatMessage = ref('');
  const customResponse = ref('');
  const dreamText = ref('');
  const isGenerating = ref(false);

  const isBusy = computed(() => Boolean(currentAction.value) || isSleeping.value || isGenerating.value);

  const displayText = computed(() => {
    if (isSleeping.value && dreamText.value) return `Dreaming: ${dreamText.value}`;
    if (isSleeping.value) return 'Zzzzz...';
    if (customResponse.value) return customResponse.value;

    switch (currentAction.value) {
      case 'eating':
        return 'Nom nom nom!';
      case 'playing':
        return 'Weeeeee!';
      case 'cleaning':
        return 'Scrub scrub...';
      default:
        return null;
    }
  });

  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let renderer: THREE.WebGLRenderer;
  let petGroup: THREE.Object3D;
  let petBody: THREE.Mesh;
  let leftEye: THREE.Mesh;
  let rightEye: THREE.Mesh;
  let zzzGroup: THREE.Object3D;
  let animationFrameId = 0;
  let gameInterval: ReturnType<typeof setInterval> | undefined;
  let actionTimeout: ReturnType<typeof setTimeout> | undefined;
  let time = 0;

  const adjustStats = (deltas: Partial<Record<keyof PetStats, number>>) => {
    (Object.keys(deltas) as (keyof PetStats)[]).forEach((key) => {
      const delta = deltas[key] ?? 0;
      stats[key] = clamp(stats[key] + delta);
    });
  };

  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const callGemini = async (systemPrompt: string, userPrompt: string) => {
    if (!apiKey) return "I can't speak right now (No API Key)";

    isGenerating.value = true;
    try {
      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          const response = await fetch(`${GEMINI_ENDPOINT}?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: userPrompt }] }],
              systemInstruction: { parts: [{ text: systemPrompt }] },
            }),
          });

          if (!response.ok) throw new Error('Gemini API error');

          const data = await response.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          return text || '...';
        } catch (error) {
          const isLastAttempt = attempt === MAX_RETRIES - 1;
          if (isLastAttempt) throw error;
          await delay(RETRY_BASE_DELAY * 2 ** attempt);
        }
      }
    } catch (error) {
      console.error('Gemini Error:', error);
      return '...';
    } finally {
      isGenerating.value = false;
    }
  };

  const clearActionTimeout = () => {
    if (actionTimeout) {
      clearTimeout(actionTimeout);
      actionTimeout = undefined;
    }
  };

  const sendMessage = async () => {
    if (!chatMessage.value.trim() || isGenerating.value) return;

    const message = chatMessage.value;
    chatMessage.value = '';
    showChat.value = false;
    customResponse.value = '';

    const systemPrompt = `You are a cute, cartoonish virtual pet blob.\n` +
      `Stats — Hunger ${stats.hunger}/100 (lower is hungrier), Energy ${stats.energy}/100, Fun ${stats.fun}/100.\n` +
      'Personality: simple, emoji-loving, short sentences.\n' +
      'If hunger < 30 complain about food. If energy is low, yawn. Max 15 words.';

    const response = await callGemini(systemPrompt, `User said: "${message}"`);
    customResponse.value = response;

    setTimeout(() => {
      if (customResponse.value === response) customResponse.value = '';
    }, 5000);
  };

  const generateDream = async () => {
    const systemPrompt = `You are the narrator for a virtual pet.\n` +
      `The pet is sleeping. Stats: Fun ${stats.fun}, Hunger ${stats.hunger}.\n` +
      'Describe a very brief, cute abstract dream based on the stats.\n' +
      'Example: Dreaming of giant burgers if hungry. Max 8 words. Use emojis.';

    const response = await callGemini(systemPrompt, 'Generate dream');
    if (isSleeping.value) dreamText.value = response;
  };

  const toggleSleep = () => {
    if (currentAction.value) return;
    isSleeping.value = !isSleeping.value;

    if (!petBody || !petGroup) return;

    if (isSleeping.value) {
      petBody.scale.set(1.1, 0.8, 1.1);
      petGroup.position.y = -0.4;
      showChat.value = false;
      customResponse.value = '';
      dreamText.value = '';
      generateDream();
    } else {
      petBody.scale.set(1, 1, 1);
      petGroup.position.y = 0;
      dreamText.value = '';
    }
  };

  const die = (reason: string) => {
    isAlive.value = false;
    deathReason.value = reason;
    if (petGroup) petGroup.rotation.z = Math.PI / 2;
  };

  const startAction = (actionName: Exclude<PetAction, null>, duration: number) => {
    if (isBusy.value) return;
    clearActionTimeout();
    currentAction.value = actionName;
    customResponse.value = '';

    actionTimeout = setTimeout(() => {
      currentAction.value = null;
      actionTimeout = undefined;
    }, duration);
  };

  const feed = () => {
    if (isBusy.value) return;
    startAction('eating', 2000);
    adjustStats({ hunger: 30 });
    if (Math.random() > 0.7) setTimeout(spawnPoop, 2000);
  };

  const play = () => {
    if (isBusy.value) return;
    startAction('playing', 3000);
    adjustStats({ fun: 30, energy: -10, hunger: -5 });
  };

  const clean = () => {
    if (isBusy.value) return;
    startAction('cleaning', 1500);
    adjustStats({ hygiene: 40 });
    clearPoop();
  };

  const toggleChat = () => {
    showChat.value = !showChat.value;
    if (showChat.value && typeof document !== 'undefined') {
      setTimeout(() => {
        const el = document.querySelector('.chat-input') as HTMLElement | null;
        el?.focus();
      }, 50);
    }
  };

  const createZTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    if (!context) return new THREE.CanvasTexture(canvas);
    context.font = 'bold 40px "Fredoka One", sans-serif';
    context.fillStyle = '#333';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('Z', 32, 32);
    return new THREE.CanvasTexture(canvas);
  };

  const resetZSprite = (sprite: THREE.Sprite, index: number) => {
    sprite.position.set((Math.random() - 0.5) * 0.5, 2.5, (Math.random() - 0.5) * 0.5);
    sprite.material.opacity = 0;
    sprite.userData.delay = index * 40;
  };

  const initThreeJS = () => {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('canvas-container');
    if (!container) return;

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

    const createToonMaterial = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: null });

    const planeGeometry = new THREE.PlaneGeometry(100, 100);
    const planeMaterial = createToonMaterial('#81C784');
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    scene.add(plane);

    petGroup = new THREE.Group();

    const bodyGeometry = new THREE.SphereGeometry(1, 32, 32);
    const bodyMaterial = createToonMaterial('#FF8A65');
    const outlineMaterial = new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.BackSide });
    const outlineMesh = new THREE.Mesh(bodyGeometry, outlineMaterial);
    outlineMesh.scale.set(1.03, 1.03, 1.03);

    petBody = new THREE.Mesh(bodyGeometry, bodyMaterial);
    petBody.position.y = 1;
    petBody.castShadow = true;
    petBody.add(outlineMesh);
    petGroup.add(petBody);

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
    if (!scene) return;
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
    if (!scene) return;
    poopObjects.forEach((obj) => scene.remove(obj));
    poopObjects.length = 0;
    poopCount.value = 0;
  };

  const animate = () => {
    animationFrameId = requestAnimationFrame(animate);
    time += 0.05;

    if (isAlive.value && petBody && petGroup) {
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
        petGroup.rotation.y = 0;
        petGroup.rotation.z = 0;

        if (zzzGroup) {
          zzzGroup.visible = true;
          zzzGroup.children.forEach((zSprite: THREE.Sprite, index: number) => {
            if (zSprite.userData.delay > 0) {
              zSprite.userData.delay--;
            } else {
              zSprite.position.y += zSprite.userData.speed;
              zSprite.position.x += Math.sin(time + index) * 0.01;
              const material = zSprite.material as THREE.SpriteMaterial;
              if (zSprite.position.y < 3.5) {
                material.opacity = Math.min(1, material.opacity + 0.05);
              } else {
                material.opacity -= 0.02;
              }

              if (material.opacity <= 0 && zSprite.position.y > 3.5) {
                resetZSprite(zSprite, 0);
              }
            }
          });
        }
      } else if (zzzGroup && zzzGroup.visible) {
        zzzGroup.visible = false;
        zzzGroup.children.forEach((sprite: THREE.Sprite, index: number) => resetZSprite(sprite, index));
      }
    }

    if (renderer && camera && scene) renderer.render(scene, camera);
  };

  const startGameLoop = () => {
    gameInterval = setInterval(() => {
      if (!isAlive.value) {
        if (gameInterval) clearInterval(gameInterval);
        return;
      }

      if (isSleeping.value) {
        adjustStats({ energy: 5, hunger: -0.5 });
      } else {
        adjustStats({ energy: -0.2, hunger: -0.5, fun: -0.3 });
      }

      if (poopCount.value > 0) adjustStats({ hygiene: -(0.5 * poopCount.value) });

      if (!isSleeping.value && !currentAction.value && poopCount.value < 5) {
        const chance = 0.005 + (stats.hunger > 80 ? 0.005 : 0);
        if (Math.random() < chance) spawnPoop();
      }

      if (stats.hunger <= 0) die('starvation');
      if (stats.energy <= 0) die('exhaustion');
      if (stats.fun <= 0) die('sadness');
      if (stats.hygiene <= 0) die('poor hygiene');
    }, 500);
  };

  const restartGame = () => {
    Object.assign(stats, { hunger: 80, energy: 80, fun: 80, hygiene: 100 });
    isAlive.value = true;
    isSleeping.value = false;
    currentAction.value = null;
    customResponse.value = '';
    dreamText.value = '';
    showChat.value = false;
    deathReason.value = '';
    clearPoop();
    clearActionTimeout();
    if (petGroup) petGroup.rotation.z = 0;
    if (gameInterval) clearInterval(gameInterval);
    startGameLoop();
  };

  const onWindowResize = () => {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  onMounted(() => {
    initThreeJS();
    animate();
    startGameLoop();
    window.addEventListener('resize', onWindowResize);
  });

  onUnmounted(() => {
    window.removeEventListener('resize', onWindowResize);
    clearInterval(gameInterval);
    cancelAnimationFrame(animationFrameId);
    clearActionTimeout();
  });

  return {
    stats,
    isAlive,
    deathReason,
    currentAction,
    isSleeping,
    poopCount,
    showChat,
    chatMessage,
    customResponse,
    dreamText,
    isGenerating,
    isBusy,
    displayText,
    feed,
    play,
    clean,
    toggleSleep,
    toggleChat,
    sendMessage,
    restartGame,
  };
};

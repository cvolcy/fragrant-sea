import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { createPetRenderer } from './usePetRenderer';
import type { PetAction, PetStats } from '~/types/pet';

export type { PetAction, PetStats } from '~/types/pet';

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

  const showChat = ref(false);
  const chatMessage = ref('');
  const customResponse = ref('');
  const dreamText = ref('');
  const isGenerating = ref(false);

  const renderer = createPetRenderer();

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

  let gameInterval: ReturnType<typeof setInterval> | undefined;
  let actionTimeout: ReturnType<typeof setTimeout> | undefined;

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
    if (isSleeping.value) {
      showChat.value = false;
      customResponse.value = '';
      dreamText.value = '';
      generateDream();
    } else {
      dreamText.value = '';
    }
    renderer.setSleeping(isSleeping.value);
  };

  const die = (reason: string) => {
    isAlive.value = false;
    deathReason.value = reason;
    renderer.setAlive(false);
  };

  const startAction = (actionName: Exclude<PetAction, null>, duration: number) => {
    if (isBusy.value) return;
    clearActionTimeout();
    currentAction.value = actionName;
    renderer.setAction(actionName);
    customResponse.value = '';

    actionTimeout = setTimeout(() => {
      currentAction.value = null;
      renderer.setAction(null);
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

  const spawnPoop = () => {
    if (renderer.spawnPoop()) poopCount.value++;
  };

  const clearPoop = () => {
    renderer.clearPoop();
    poopCount.value = 0;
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
    renderer.resetPose();
    if (gameInterval) clearInterval(gameInterval);
    startGameLoop();
  };

  onMounted(() => {
    renderer.mount();
    renderer.setSleeping(isSleeping.value);
    renderer.setAction(currentAction.value);
    renderer.setAlive(isAlive.value);
    startGameLoop();
  });

  onUnmounted(() => {
    clearInterval(gameInterval);
    clearActionTimeout();
    renderer.unmount();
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

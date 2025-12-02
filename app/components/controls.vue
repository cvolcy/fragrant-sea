<script setup lang="ts">
defineProps<{
    isAlive: boolean;
    isBusy: boolean;
    isSleeping: boolean;
    poopCount: number;
}>();
defineEmits<{
    (e: 'feed'): void;
    (e: 'play'): void;
    (e: 'toggleSleep'): void;
    (e: 'clean'): void;
    (e: 'toggleChat'): void;
}>();
</script>
<template>
    <div class="controls" v-if="isAlive">
        <button @click="$emit('feed')" :disabled="isBusy" class="btn-feed">
            🍖 Feed
        </button>
        <button @click="$emit('play')" :disabled="isBusy || isSleeping" class="btn-play">
            🎾 Play
        </button>
        <button @click="$emit('toggleSleep')" :disabled="isBusy && !isSleeping" class="btn-sleep">
            <span v-if="!isSleeping">💤 Sleep</span>
            <span v-else>☀️ Wake Up</span>
        </button>
        <button @click="$emit('clean')" :disabled="isBusy || poopCount === 0 || isSleeping" class="btn-clean">
            🧹 Clean
        </button>
        <button @click="$emit('toggleChat')" :disabled="isSleeping" class="btn-chat">
            ✨ Chat
        </button>
    </div>
</template>
<style scoped>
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

</style>
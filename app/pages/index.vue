<script setup lang="ts">
const apiKey = '';
const {
    stats,
    isAlive,
    deathReason,
    isSleeping,
    poopCount,
    showChat,
    chatMessage,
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
} = usePetGame(apiKey);
</script>
<template>
    <div id="app">
        <div id="canvas-container"></div>
        <div class="night-overlay" :class="{ active: isSleeping }"></div>

        <div class="ui-container">
            <!-- Stats -->
             <Stats
                :isAlive="isAlive"
                :hunger="stats.hunger"
                :energy="stats.energy"
                :fun="stats.fun"
                :hygiene="stats.hygiene"
            />

            <!-- Speech Bubble -->
             <StatusMessage v-if="displayText || isGenerating || (poopCount > 0 && isAlive)">
                 <div class="message" v-if="displayText && isAlive">
                     {{ displayText }}
                 </div>
                 <div class="message" v-else-if="isGenerating" style="font-size: 16px; color: #666;">
                     <span class="loading-dots">Thinking</span>
                 </div>
                 <div class="message" v-else-if="poopCount > 0 && isAlive" style="color: #5D4037;">
                     It smells in here! 💩
                 </div>
             </StatusMessage>

            <!-- Chat Interface -->
            <div class="chat-interface" v-if="showChat && isAlive && !isSleeping">
                <input type="text" class="chat-input" v-model="chatMessage" @keyup.enter="sendMessage" placeholder="Say something..." maxlength="30">
                <button class="btn-send" @click="sendMessage">Send</button>
            </div>

            <!-- Controls -->
             <Controls
                :isAlive="isAlive"
                :isBusy="isBusy"
                :isSleeping="isSleeping"
                :poopCount="poopCount"
                @feed="feed"
                @play="play"
                @toggleSleep="toggleSleep"
                @clean="clean"
                @toggleChat="toggleChat"
            />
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
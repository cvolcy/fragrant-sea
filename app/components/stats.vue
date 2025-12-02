<script setup lang="ts">
defineProps<{
    isAlive: boolean;
    hunger: number;
    energy: number;
    fun: number;
    hygiene: number;
}>();

const getStatColor = (val: number) => {
    if (val > 50) return '#66BB6A';
    if (val > 20) return '#FFCA28';
    return '#EF5350';
};
</script>
<template>
    <div class="stats-bar" v-if="isAlive">
        <div class="stat-item">
            <span class="stat-label">Hunger</span>
            <div class="progress-bg">
                <div class="progress-fill"
                    :style="{ width: hunger + '%', backgroundColor: getStatColor(hunger) }"></div>
            </div>
        </div>
        <div class="stat-item">
            <span class="stat-label">Energy</span>
            <div class="progress-bg">
                <div class="progress-fill"
                    :style="{ width: energy + '%', backgroundColor: getStatColor(energy) }"></div>
            </div>
        </div>
        <div class="stat-item">
            <span class="stat-label">Fun</span>
            <div class="progress-bg">
                <div class="progress-fill"
                    :style="{ width: fun + '%', backgroundColor: getStatColor(fun) }"></div>
            </div>
        </div>
        <div class="stat-item">
            <span class="stat-label">Hygiene</span>
            <div class="progress-bg">
                <div class="progress-fill"
                    :style="{ width: hygiene + '%', backgroundColor: getStatColor(hygiene) }"></div>
            </div>
        </div>
    </div>
</template>
<style scoped>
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
</style>
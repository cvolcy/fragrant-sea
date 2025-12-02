<script>
</script>
<template>
    <div class="status-message">
        <slot></slot>
    </div>
</template>
<style scoped>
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
</style>
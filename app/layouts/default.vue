<template>
    <slot />
</template>
<style>
body, html {
  margin: 0;
  padding: 0;
  overflow: hidden;
  font-family: 'Nunito', sans-serif;
  background-color: #b2ebf2;
  /* Comic book style dot pattern background */
  background-image: radial-gradient(#80deea 15%, transparent 16%), radial-gradient(#80deea 15%, transparent 16%);
  background-size: 20px 20px;
  background-position: 0 0, 10px 10px;
}

#app {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
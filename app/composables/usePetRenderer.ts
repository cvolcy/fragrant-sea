import * as THREE from 'three';
import type { PetAction } from '~/types/pet';

type RendererOptions = {
  containerId?: string;
};

type RendererState = {
  action: PetAction;
  isSleeping: boolean;
  isAlive: boolean;
};

const DEFAULT_CONTAINER_ID = 'canvas-container';

export const createPetRenderer = (options: RendererOptions = {}) => {
  const containerId = options.containerId ?? DEFAULT_CONTAINER_ID;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let petGroup: THREE.Group | null = null;
  let petBody: THREE.Mesh | null = null;
  let zzzGroup: THREE.Group | null = null;
  let animationFrameId = 0;
  let time = 0;
  const poopObjects: THREE.Mesh[] = [];

  const state: RendererState = {
    action: null,
    isSleeping: false,
    isAlive: true,
  };

  const resetZSprite = (sprite: THREE.Sprite, index: number) => {
    sprite.position.set((Math.random() - 0.5) * 0.5, 2.5, (Math.random() - 0.5) * 0.5);
    sprite.material.opacity = 0;
    sprite.userData.delay = index * 40;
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

  const applySleepPose = () => {
    if (!petBody || !petGroup) return;
    if (state.isSleeping) {
      petBody.scale.set(1.1, 0.8, 1.1);
      petGroup.position.y = -0.4;
    } else {
      petBody.scale.set(1, 1, 1);
      petGroup.position.y = 0;
    }
  };

  const applyAlivePose = () => {
    if (!petGroup) return;
    petGroup.rotation.z = state.isAlive ? 0 : Math.PI / 2;
  };

  const createPetMesh = () => {
    if (!scene) return;
    petGroup = new THREE.Group();

    const createToonMaterial = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: null });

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

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.35, 1.3, 0.85);
    const leftSparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    leftSparkle.position.set(-0.05, 0.05, 0.1);
    leftEye.add(leftSparkle);
    petGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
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
    applySleepPose();
    applyAlivePose();
  };

  const initScene = () => {
    if (typeof document === 'undefined') return;
    const container = document.getElementById(containerId);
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

    const planeGeometry = new THREE.PlaneGeometry(100, 100);
    const planeMaterial = new THREE.MeshToonMaterial({ color: '#81C784', gradientMap: null });
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    scene.add(plane);

    createPetMesh();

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

  const animate = () => {
    animationFrameId = requestAnimationFrame(animate);
    time += 0.05;

    if (state.isAlive && petBody && petGroup) {
      if (!state.isSleeping && !state.action) {
        petBody.scale.y = 1 + Math.sin(time) * 0.03;
        petBody.scale.x = 1 - Math.sin(time) * 0.03;
        petBody.scale.z = 1 - Math.sin(time) * 0.03;
        petGroup.position.y = Math.sin(time * 2) * 0.1;
      }

      if (state.action === 'eating') {
        petGroup.position.y = Math.abs(Math.sin(time * 5)) * 0.8;
        petBody.scale.set(1, 1, 1);
      } else if (state.action === 'playing') {
        petGroup.rotation.y += 0.1;
        petGroup.position.y = Math.abs(Math.sin(time * 8)) * 1.5;
      } else if (state.action === 'cleaning') {
        petGroup.rotation.z = Math.sin(time * 10) * 0.2;
        petGroup.position.y = 0;
      } else if (state.isSleeping) {
        petBody.scale.y = 0.8 + Math.sin(time * 0.5) * 0.02;
        petBody.scale.x = 1.1 - Math.sin(time * 0.5) * 0.02;
        petBody.scale.z = 1.1 - Math.sin(time * 0.5) * 0.02;
        petGroup.rotation.y = 0;
        petGroup.rotation.z = 0;

        if (zzzGroup) {
          zzzGroup.visible = true;
          zzzGroup.children.forEach((sprite: THREE.Sprite, index: number) => {
            if (sprite.userData.delay > 0) {
              sprite.userData.delay--;
            } else {
              sprite.position.y += sprite.userData.speed;
              sprite.position.x += Math.sin(time + index) * 0.01;
              const material = sprite.material as THREE.SpriteMaterial;
              if (sprite.position.y < 3.5) {
                material.opacity = Math.min(1, material.opacity + 0.05);
              } else {
                material.opacity -= 0.02;
              }

              if (material.opacity <= 0 && sprite.position.y > 3.5) {
                resetZSprite(sprite, 0);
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

  const handleResize = () => {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  const mount = () => {
    if (typeof document === 'undefined') return;
    initScene();
    animate();
    window.addEventListener('resize', handleResize);
  };

  const unmount = () => {
    window.removeEventListener('resize', handleResize);
    cancelAnimationFrame(animationFrameId);
    clearPoop();
    if (renderer) {
      renderer.dispose();
      renderer.domElement.remove();
    }
    scene = null;
    camera = null;
    renderer = null;
    petGroup = null;
    petBody = null;
    zzzGroup = null;
    poopObjects.length = 0;
  };

  const spawnPoop = () => {
    if (!scene) return false;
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
    return true;
  };

  const clearPoop = () => {
    if (!scene) return;
    poopObjects.forEach((obj) => scene && scene.remove(obj));
    poopObjects.length = 0;
  };

  const setSleeping = (value: boolean) => {
    state.isSleeping = value;
    applySleepPose();
  };

  const setAction = (action: PetAction) => {
    state.action = action;
    if (!action && petGroup) petGroup.rotation.y = THREE.MathUtils.lerp(petGroup.rotation.y, 0, 1);
  };

  const setAlive = (value: boolean) => {
    state.isAlive = value;
    applyAlivePose();
  };

  const resetPose = () => {
    state.action = null;
    setSleeping(false);
    setAlive(true);
  };

  return {
    mount,
    unmount,
    spawnPoop,
    clearPoop,
    setSleeping,
    setAction,
    setAlive,
    resetPose,
  };
};

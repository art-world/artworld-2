// The first release, as it was. This is release 1's own script.js, moved
// into a module so it can sit beside the bridge and be switched to: the
// same model, scale, lights, environment, camera and controls, the same
// buttons doing the same things, the same videos on the screen, the same
// loading screen and now playing bar. Nothing is graded or added.
//
// What changed, and only so it can live here: it draws into its own
// container rather than the page body, its assets are local paths, Three
// and the loaders come from vendor/ rather than jsDelivr, and it only runs
// and listens while it is the one shown.
//
// The videos still stream from Cloudflare, as they do on the live release:
// they exist nowhere else.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";

export function createOne(root) {
  let scene, camera, renderer, model, controls, videoTexture, videoPlane;
  let userInteracting = false;
  let active = false;
  let started = false;

  const container = root.querySelector(".container");
  const loadingScreen = root.querySelector(".loadingScreen");
  const nowPlayingContainer = root.querySelector(".nowPlayingContainer");
  const nowPlayingText = root.querySelector(".nowPlayingText");
  const progressBar = root.querySelector(".progressBar");
  const downloadAudioLink = root.querySelector(".downloadAudio");

  // Loading overlay text + %
  const loadingText = document.createElement("div");
  loadingText.innerText = "Zoom in on the Walkman and hit the 'Play' button...";
  loadingText.style.textAlign = "center";
  loadingScreen.appendChild(loadingText);

  const loadingPercentage = document.createElement("div");
  loadingPercentage.className = "loadingPercentage";
  loadingScreen.appendChild(loadingPercentage);

  // Video / playback state
  let video;
  let hlsInstance = null;
  let currentVideoIndex = 0;

  const MIN_DISPLAY_TIME = 5000;
  let loadingStartTime = 0;

  // =========================
  // MULTI VIDEO STATE
  // =========================
  const videosData = [
    {
      hlsUrl:
        "https://customer-2qqx87orhla11tfu.cloudflarestream.com/b7423142323ade1585dc51bd498de56c/manifest/video.m3u8",
      label: "[1/2] Now Playing: Artworld - M4",
    },
    {
      hlsUrl:
        "https://customer-2qqx87orhla11tfu.cloudflarestream.com/45d54a2b3ec8f752c672d8f727ca8a0a/manifest/video.m3u8",
      label: "[2/2] Now Playing: Artworld - Alpina",
    },
  ];

  // =========================
  // LOADING MANAGER
  // =========================
  const manager = new THREE.LoadingManager();
  manager.onProgress = function (url, itemsLoaded, itemsTotal) {
    const progress = Math.round((itemsLoaded / itemsTotal) * 100);
    loadingPercentage.innerText = `${progress}%`;
  };
  manager.onLoad = function () {
    const elapsed = Date.now() - loadingStartTime;
    const remaining = Math.max(MIN_DISPLAY_TIME - elapsed, 0);
    setTimeout(() => {
      loadingScreen.style.display = "none";
      container.style.display = "block";
    }, remaining);
  };

  function animate() {
    if (!active) return;
    requestAnimationFrame(animate);
    controls.update();
    updateNowPlayingProgress();
    renderer.render(scene, camera);
  }

  function init() {
    loadingStartTime = Date.now();

    // iOS audio unlock
    document.body.addEventListener(
      "touchstart",
      () => {
        if (THREE.AudioContext.getContext().state === "suspended") {
          THREE.AudioContext.getContext().resume();
        }
      },
      { once: true }
    );

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    // Camera
    camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      10000
    );
    camera.position.set(0, 60, 50);
    camera.up.set(0, 1, 0);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setClearColor(0xffffff);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMappingExposure = 1.5;
    container.appendChild(renderer.domElement);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 3);
    scene.add(ambientLight);

    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x444444, 2);
    hemisphereLight.position.set(0, 200, 0);
    scene.add(hemisphereLight);

    const directionalLight1 = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight1.position.set(1, 1, 1).normalize();
    scene.add(directionalLight1);

    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight2.position.set(-1, -1, -1).normalize();
    scene.add(directionalLight2);

    // HDR environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    new RGBELoader()
      .setDataType(THREE.HalfFloatType)
      .load("../assets/env/little_paris_under_tower_1k.hdr", function (texture) {
        const envMap = pmremGenerator.fromEquirectangular(texture).texture;
        scene.environment = envMap;
        texture.dispose();
        pmremGenerator.dispose();
      });

    // Orbit Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.25;
    controls.screenSpacePanning = false;
    controls.maxPolarAngle = Math.PI / 2;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.0;

    // Mouse / wheel interaction stops auto rotate
    renderer.domElement.addEventListener("mousedown", onUserInteractionStart, false);
    renderer.domElement.addEventListener("mousemove", onUserInteractionStart, false);
    renderer.domElement.addEventListener("mouseup", onUserInteractionEnd, false);
    renderer.domElement.addEventListener("wheel", onUserInteractionStart, false);

    setupTouchEvents();

    // Load model
    const loader = new GLTFLoader(manager);
    loader.load("../assets/models/walkman/model.gltf", function (gltf) {
      model = gltf.scene;
      model.position.set(0, 0, 0);
      model.scale.set(200, 200, 200);
      scene.add(model);

      controls.target.set(0, 0, 0);
      controls.update();

      // give shiny feel on meshes
      model.traverse((child) => {
        if (child.isMesh) {
          child.material.envMapIntensity = 2;
        }
      });

      // setup clickable Walkman areas
      setupModelControls();

      // if videoTexture already exists, we can overlay it now
      if (videoTexture) createVideoPlaneOverlay();
    });

    window.addEventListener("resize", onWindowResize, false);

    initVideoSystem();
  }

  // =========================
  // TOUCH EVENTS
  // =========================
  function setupTouchEvents() {
    renderer.domElement.addEventListener("touchstart", onUserInteractionStart, false);
    renderer.domElement.addEventListener("touchmove", onUserInteractionStart, false);
    renderer.domElement.addEventListener("touchend", onUserInteractionEnd, false);
  }

  // =========================
  // VIDEO SYSTEM
  // =========================
  function initVideoSystem() {
    video = document.createElement("video");
    video.setAttribute("playsinline", "");
    video.setAttribute("controls", "");
    video.crossOrigin = "anonymous";
    video.loop = true;

    videoTexture = new THREE.VideoTexture(video);
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;
    videoTexture.format = THREE.RGBFormat;
    videoTexture.encoding = THREE.sRGBEncoding;
    videoTexture.repeat.set(1, 1);
    videoTexture.offset.set(0, 0);
    videoTexture.flipY = false;

    if (model) {
      createVideoPlaneOverlay();
    }

    loadVideoByIndex(currentVideoIndex);
  }

  function loadVideoByIndex(index) {
    currentVideoIndex = index;

    const { hlsUrl, label } = videosData[currentVideoIndex];

    if (nowPlayingText) {
      nowPlayingText.textContent = label;
    }

    if (hlsInstance) {
      hlsInstance.destroy();
      hlsInstance = null;
    }

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = hlsUrl;
      video.load();
    } else if (window.Hls && window.Hls.isSupported()) {
      hlsInstance = new Hls();
      hlsInstance.loadSource(hlsUrl);
      hlsInstance.attachMedia(video);
    } else {
      console.error("HLS not supported in this browser");
    }

    video.onended = async () => {
      const nextIndex = (currentVideoIndex + 1) % videosData.length;
      loadVideoByIndex(nextIndex);

      try {
        await video.play();
        video.muted = false;
        video.volume = 1;

        nowPlayingContainer.style.display = "block";
        focusOnVideoPlane();

        if (videoPlane) {
          videoPlane.visible = true;
        }
      } catch (err) {
        console.error("Auto-play failed:", err);
      }
    };
  }

  // =========================
  // USER INTERACTION STATE
  // =========================
  function onUserInteractionStart() {
    userInteracting = true;
    controls.autoRotate = false;
  }

  function onUserInteractionEnd() {
    userInteracting = false;
    if (video && video.paused) {
      controls.autoRotate = true;
    }
  }

  function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // =========================
  // CAMERA FOCUS / ZOOM IN
  // =========================
  function focusOnVideoPlane() {
    if (!model) return;
    const glass = model.getObjectByName("Glass2");
    if (!glass) return;

    const targetPosition = new THREE.Vector3();
    glass.getWorldPosition(targetPosition);
    targetPosition.y -= 7.5;

    const normal = new THREE.Vector3(0, 1, 1);
    normal.applyQuaternion(glass.quaternion);
    normal.normalize();

    const newCameraPos = targetPosition.clone().add(normal.multiplyScalar(19));

    const duration = 1000;
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const startTime = performance.now();

    function animateFocus() {
      const elapsed = performance.now() - startTime;
      const t = Math.min(elapsed / duration, 1);

      camera.position.lerpVectors(startPos, newCameraPos, t);
      controls.target.lerpVectors(startTarget, targetPosition, t);

      camera.up.set(0, 1, 0);
      controls.update();

      if (t < 1) requestAnimationFrame(animateFocus);
    }

    animateFocus();
  }

  // =========================
  // MODEL BUTTON LOGIC / RAYCAST
  // =========================
  function setupModelControls() {
    if (!model) return;

    const playButton = model.getObjectByName("PlayButton");
    const pauseButton = model.getObjectByName("PauseButton");
    const forwardButton = model.getObjectByName("ForwardButton");
    const backwardButton = model.getObjectByName("BackwardButton");

    const glass2 = model.getObjectByName("Glass2");
    const glass2Glass1_0 = model.getObjectByName("Glass2_Glass1_0");

    const downloadButton = model.getObjectByName("pCube3_Case1_0");

    if (
      !playButton ||
      !pauseButton ||
      !forwardButton ||
      !backwardButton ||
      !glass2 ||
      !glass2Glass1_0 ||
      !downloadButton
    )
      return;

    playButton.userData = {
      action: async () => {
        controls.autoRotate = false;
        try {
          await video.play();
          video.muted = false;
          video.volume = 1;

          nowPlayingContainer.style.display = "block";

          focusOnVideoPlane();

          if (videoPlane) {
            videoPlane.visible = true;
          }
        } catch (err) {
          console.error("Video play failed:", err);
        }
      },
    };

    pauseButton.userData = {
      action: () => {
        if (video) video.pause();
      },
    };

    forwardButton.userData = {
      action: async () => {
        const nextIndex = (currentVideoIndex + 1) % videosData.length;

        try {
          video.pause();
        } catch (e) {
          // ignore
        }

        loadVideoByIndex(nextIndex);

        try {
          await video.play();
          video.muted = false;
          video.volume = 1;

          nowPlayingContainer.style.display = "block";

          focusOnVideoPlane();

          if (videoPlane) {
            videoPlane.visible = true;
          }
        } catch (err) {
          console.error("Video play failed after forward switch:", err);
        }
      },
    };

    backwardButton.userData = {
      action: async () => {
        const prevIndex =
          (currentVideoIndex - 1 + videosData.length) % videosData.length;

        try {
          video.pause();
        } catch (e) {
          // ignore
        }

        loadVideoByIndex(prevIndex);

        try {
          await video.play();
          video.muted = false;
          video.volume = 1;

          nowPlayingContainer.style.display = "block";

          focusOnVideoPlane();

          if (videoPlane) {
            videoPlane.visible = true;
          }
        } catch (err) {
          console.error("Video play failed after backward switch:", err);
        }
      },
    };

    downloadButton.userData = {
      action: () => {
        if (downloadAudioLink) {
          downloadAudioLink.click();
        }
      },
    };

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    function onDocumentMouseDown(event) {
      // Only while this world is the one shown, and not on the switch.
      if (!active || !container.contains(event.target)) return;
      event.preventDefault();

      mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(model.children, true);

      if (intersects.length > 0) {
        const object = intersects[0].object;
        if (object.userData && object.userData.action) {
          object.userData.action();
        }
      }
    }

    window.addEventListener("mousedown", onDocumentMouseDown, false);
  }

  // =========================
  // VIDEO PLANE OVERLAY
  // =========================
  function createVideoPlaneOverlay() {
    if (!videoTexture || !model) return;

    const glass2 = model.getObjectByName("Glass2");
    if (!glass2) return;

    const screenWorldPosition = new THREE.Vector3();
    const screenWorldQuaternion = new THREE.Quaternion();
    glass2.getWorldPosition(screenWorldPosition);
    glass2.getWorldQuaternion(screenWorldQuaternion);

    const parent = glass2.parent;
    const localPosition = new THREE.Vector3();
    parent.worldToLocal(localPosition.copy(screenWorldPosition));

    const videoGeometry = new THREE.PlaneGeometry(16, 9);
    const videoMaterial = new THREE.MeshBasicMaterial({
      map: videoTexture,
      side: THREE.DoubleSide,
    });

    videoPlane = new THREE.Mesh(videoGeometry, videoMaterial);
    videoPlane.visible = false;

    videoPlane.position
      .copy(localPosition)
      .add(new THREE.Vector3(-0.5, 0.06, 0.05));
    videoPlane.quaternion.copy(screenWorldQuaternion);

    videoPlane.scale.set(-0.29, 0.29, 0.29);
    videoPlane.rotateY(Math.PI);
    videoPlane.rotation.x += 0.6;

    parent.add(videoPlane);
  }

  function updateNowPlayingProgress() {
    if (!video || video.paused || video.ended || !video.duration) return;
    const percent = (video.currentTime / video.duration) * 100;
    progressBar.style.width = `${percent}%`;
  }

  // ======================================================== here and gone
  // Shown: built the first time, as the release builds itself on load,
  // then running. Gone: its music stops and it stops drawing.
  function enter() {
    root.hidden = false;
    active = true;
    if (!started) {
      started = true;
      init();
    } else {
      onWindowResize();
    }
    animate();
  }

  function leave() {
    active = false;
    if (video) video.pause();
    root.hidden = true;
  }

  return { enter, leave };
}

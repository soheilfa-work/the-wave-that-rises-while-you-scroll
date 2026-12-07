import gsap from "gsap";
import * as THREE from "three";
import { fragmentShader, vertexShader } from "@/lib/shaders";

const FILMS = [
  { src: "/images/01.jpg", wallpaper: "/modal/01.jpg", title: "Avengers: Doomsday" },
  { src: "/images/02.jpg", wallpaper: "/modal/02.jpg", title: "Spider-Man: Brand New Day" },
  { src: "/images/03.jpg", wallpaper: "/modal/03.jpg", title: "The Debut" },
  { src: "/images/04.jpg", wallpaper: "/modal/04.jpg", title: "Dune: Part Three" },
  { src: "/images/05.jpg", wallpaper: "/modal/05.jpg", title: "Supergirl" },
  { src: "/images/06.jpg", wallpaper: "/modal/06.jpg", title: "The Super Mario Galaxy Movie" },
  { src: "/images/07.jpg", wallpaper: "/modal/07.jpg", title: "Toy Story 5" },
  { src: "/images/08.jpg", wallpaper: "/modal/08.jpg", title: "Shrek 5" },
  { src: "/images/09.jpg", wallpaper: "/modal/09.jpg", title: "Moana" },
  { src: "/images/10.jpg", wallpaper: "/modal/10.jpg", title: "Minions & Monsters" },
  { src: "/images/11.jpg", wallpaper: "/modal/11.jpg", title: "The Mandalorian and Grogu" },
  { src: "/images/12.jpg", wallpaper: "/modal/12.jpg", title: "Project Hail Mary" },
  { src: "/images/13.jpg", wallpaper: "/modal/13.jpg", title: "The Devil Wears Prada 2" },
  { src: "/images/14.jpg", wallpaper: "/modal/14.jpg", title: "Scream 7" },
  { src: "/images/15.jpg", wallpaper: "/modal/15.jpg", title: "Mortal Kombat II" },
  { src: "/images/16.jpg", wallpaper: "/modal/16.jpg", title: "Street Fighter" },
  { src: "/images/17.jpg", wallpaper: "/modal/17.jpg", title: "Clayface" },
  { src: "/images/18.jpg", wallpaper: "/modal/18.jpg", title: "Masters of the Universe" },
  { src: "/images/19.jpg", wallpaper: "/modal/19.jpg", title: "The Hunger Games: Sunrise on the Reaping" },
  { src: "/images/20.jpg", wallpaper: "/modal/20.jpg", title: "28 Years Later: The Bone Temple" },
];

const CONFIG = {
  count: FILMS.length,
  planeWidth: 320,
  planeHeight: 480,
  gap: 18,
  cameraZ: 600,
  highlightExpand: 0.25,
  highlightEdge: 0.1,
  bumpCenter: 0.15,
  bumpSpan: 0.5,
  bumpMaxHeight: 250,
  bumpFullSpeed: 2200,
  bumpSmoothing: 0.075,
  scrollFollow: 3.2,
};

const IMAGES = FILMS.map((film) => film.src);

type Uniform<T> = { value: T };

type PlaneUniforms = {
  uBumpY: Uniform<number>;
  uBumpRadius: Uniform<number>;
  uBumpHeight: Uniform<number>;
  uMaxWidthScale: Uniform<number>;
  uTexture: Uniform<THREE.Texture>;
  uCoverScale: Uniform<THREE.Vector2>;
  uWidthScale: Uniform<number>;
  uSaturation: Uniform<number>;
};

type Plane = {
  mesh: THREE.Mesh;
  uniforms: PlaneUniforms;
  imageWidth: number;
  imageHeight: number;
  src: string;
  wallpaper: string;
  title: string;
  index: number;
};

function required<T extends Element>(root: ParentNode, selector: string) {
  const element = root.querySelector(selector);
  if (!element) {
    throw new Error(`Missing ${selector}`);
  }
  return element as T;
}

function smoothstep(edge0: number, edge1: number, value: number) {
  const delta = edge1 - edge0;
  if (delta === 0) return value >= edge1 ? 1 : 0;
  const t = Math.min(1, Math.max(0, (value - edge0) / delta));
  return t * t * (3 - 2 * t);
}

function getCoverScale(
  imageWidth: number,
  imageHeight: number,
  planeWidth: number,
  planeHeight: number,
) {
  const planeAspect = planeWidth / planeHeight;
  const imageAspect = imageWidth / imageHeight;
  if (planeAspect > imageAspect) {
    return new THREE.Vector2(1, imageAspect / planeAspect);
  }
  return new THREE.Vector2(planeAspect / imageAspect, 1);
}

export function createIntro(root: HTMLElement) {
  let alive = true;
  const disposers: Array<() => void> = [];

  const dispose = () => {
    alive = false;
    for (const disposer of disposers) disposer();
    disposers.length = 0;
  };

  void boot();
  return dispose;

  function boot() {
    const hero = root;
    const canvas = required<HTMLCanvasElement>(root, "canvas.webgl");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 5000);
    camera.position.z = CONFIG.cameraZ;

    const strip = new THREE.Group();
    scene.add(strip);

    const shared = {
      uBumpY: { value: 0 },
      uBumpRadius: { value: 1 },
      uBumpHeight: { value: 0 },
      uMaxWidthScale: { value: 1 + CONFIG.highlightExpand },
    };

    const placeholder = new THREE.DataTexture(new Uint8Array([12, 12, 12, 255]), 1, 1);
    placeholder.colorSpace = THREE.SRGBColorSpace;
    placeholder.needsUpdate = true;

    const geometry = new THREE.PlaneGeometry(1, 1, 32, 32);
    const textures = new Set<THREE.Texture>([placeholder]);
    const materials: THREE.ShaderMaterial[] = [];
    const planes: Plane[] = [];
    const textureLoader = new THREE.TextureLoader();

    for (let index = 0; index < CONFIG.count; index += 1) {
      const uniforms: PlaneUniforms = {
        uBumpY: shared.uBumpY,
        uBumpRadius: shared.uBumpRadius,
        uBumpHeight: shared.uBumpHeight,
        uMaxWidthScale: shared.uMaxWidthScale,
        uTexture: { value: placeholder },
        uCoverScale: { value: new THREE.Vector2(1, 1) },
        uWidthScale: { value: 1 },
        uSaturation: { value: 0 },
      };

      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        toneMapped: false,
      });
      materials.push(material);

      const mesh = new THREE.Mesh(geometry, material);
      strip.add(mesh);

      const plane: Plane = {
        mesh,
        uniforms,
        imageWidth: 0,
        imageHeight: 0,
        src: IMAGES[index] ?? IMAGES[0],
        wallpaper: FILMS[index]?.wallpaper ?? IMAGES[index] ?? IMAGES[0],
        title: FILMS[index]?.title ?? `Film ${index + 1}`,
        index,
      };
      planes.push(plane);
      mesh.userData.planeIndex = index;

      textureLoader.load(IMAGES[index] ?? IMAGES[0], (texture) => {
        if (!alive) {
          texture.dispose();
          return;
        }
        const image = texture.image as HTMLImageElement;
        const sourceWidth = image.naturalWidth || image.width;
        const sourceHeight = image.naturalHeight || image.height;
        const maxEdge = 1280;
        const longEdge = Math.max(sourceWidth, sourceHeight);
        if (longEdge > maxEdge && sourceWidth && sourceHeight) {
          const scale = maxEdge / longEdge;
          const bitmap = document.createElement("canvas");
          bitmap.width = Math.max(1, Math.round(sourceWidth * scale));
          bitmap.height = Math.max(1, Math.round(sourceHeight * scale));
          bitmap.getContext("2d")?.drawImage(image, 0, 0, bitmap.width, bitmap.height);
          texture.image = bitmap as unknown as HTMLImageElement;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        texture.needsUpdate = true;
        uniforms.uTexture.value = texture;
        textures.add(texture);
        plane.imageWidth = sourceWidth;
        plane.imageHeight = sourceHeight;
        updateCover(plane);
      }, undefined, () => {
        // A missing still stays on the dark placeholder.
      });
    }

    const spacer = document.querySelector<HTMLElement>(".scroll-spacer");
    const layout = {
      planeWidth: CONFIG.planeWidth,
      planeHeight: CONFIG.planeHeight,
      scrollStart: 0,
      scrollEnd: 0,
      highlight: { start: 0, peak: 0, end: 0 },
    };
    let scrollEnabled = false;
    let modalOpen = false;
    let targetScroll = 0;
    let smoothScroll = 0;
    let writingScroll = false;
    let followNative = false;

    let bumpHeight = 0;
    let previousY = 0;
    let hasPreviousY = false;

    function updateCover(plane: Plane) {
      if (!plane.imageWidth || !plane.imageHeight) return;
      plane.uniforms.uCoverScale.value.copy(
        getCoverScale(
          plane.imageWidth,
          plane.imageHeight,
          layout.planeWidth * (1 + CONFIG.highlightExpand),
          layout.planeHeight,
        ),
      );
    }

    function updateLayout() {
      const width = hero.clientWidth;
      const height = hero.clientHeight;
      if (!width || !height) return;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);

      camera.fov = (2 * Math.atan(height / 2 / CONFIG.cameraZ) * 180) / Math.PI;
      camera.aspect = width / height;
      camera.position.z = CONFIG.cameraZ;
      camera.updateProjectionMatrix();

      const planeWidth = Math.min(CONFIG.planeWidth, Math.max(180, width * 0.72));
      const planeHeight = planeWidth * (CONFIG.planeHeight / CONFIG.planeWidth);
      const gap = CONFIG.gap * (planeWidth / CONFIG.planeWidth);
      const stride = planeHeight + gap;

      layout.planeWidth = planeWidth;
      layout.planeHeight = planeHeight;

      const keptProgress = scrollEnabled ? scrollProgress() : 0;
      const maxStrip = (CONFIG.count - 1) * stride;

      const reach = Math.min(height * (0.5 - CONFIG.highlightEdge), stride * 0.72);
      layout.highlight.start = -reach;
      layout.highlight.end = reach;
      layout.highlight.peak = 0;
      layout.scrollStart = 0;
      layout.scrollEnd = maxStrip;

      if (scrollEnabled && spacer) {
        const span = scrollSpan();
        const next = keptProgress * span;
        spacer.style.height = `${height + span}px`;
        targetScroll = next;
        smoothScroll = next;
        writingScroll = true;
        window.scrollTo(0, next);
        writingScroll = false;
      }

      shared.uBumpY.value = -CONFIG.bumpCenter * height;
      shared.uBumpRadius.value = height * CONFIG.bumpSpan * 0.5;

      planes.forEach((plane, index) => {
        plane.mesh.position.y = -index * stride;
        updateCover(plane);
      });
    }

    function updateHighlights() {
      const { start, peak, end } = layout.highlight;
      for (const plane of planes) {
        const y = strip.position.y + plane.mesh.position.y;
        const grow = smoothstep(start, peak, y);
        const shrink = smoothstep(end, peak, y);
        const amount = Math.min(grow, shrink);
        const widthScale = 1 + amount * CONFIG.highlightExpand;
        plane.uniforms.uWidthScale.value = widthScale;
        plane.uniforms.uSaturation.value = amount;
        plane.mesh.scale.set(layout.planeWidth * widthScale, layout.planeHeight, 1);
      }
    }

    function scrollSpan() {
      return Math.max(layout.scrollEnd - layout.scrollStart, 1);
    }

    function scrollProgress() {
      return Math.min(Math.max(window.scrollY / scrollSpan(), 0), 1);
    }

    function clampScroll(value: number) {
      const max = Math.max(layout.scrollEnd - layout.scrollStart, 0);
      return Math.min(Math.max(value, 0), max);
    }

    function enableScroll() {
      if (!alive || scrollEnabled) return;
      const span = Math.max(layout.scrollEnd - layout.scrollStart, 0);
      if (spacer) spacer.style.height = `${hero.clientHeight + span}px`;
      document.documentElement.classList.add("is-scrollable");
      targetScroll = 0;
      smoothScroll = 0;
      writingScroll = true;
      window.scrollTo(0, 0);
      writingScroll = false;
      scrollEnabled = true;
    }

    function wheelDistance(event: WheelEvent) {
      if (event.deltaMode === 1) return event.deltaY * 16;
      if (event.deltaMode === 2) return event.deltaY * window.innerHeight;
      return event.deltaY;
    }

    function onWheel(event: WheelEvent) {
      if (!scrollEnabled) return;
      followNative = false;
      targetScroll = clampScroll(targetScroll + wheelDistance(event));
      event.preventDefault();
    }

    let touchStartY = 0;
    function onTouchStart(event: TouchEvent) {
      touchStartY = event.touches[0]?.clientY ?? 0;
    }

    function onTouchMove(event: TouchEvent) {
      if (!scrollEnabled) return;
      const nextY = event.touches[0]?.clientY ?? touchStartY;
      followNative = false;
      targetScroll = clampScroll(targetScroll + (touchStartY - nextY));
      touchStartY = nextY;
      event.preventDefault();
    }

    function onNativeScroll() {
      if (!scrollEnabled || writingScroll) return;
      if (!followNative && Math.abs(window.scrollY - smoothScroll) < 1.5) return;
      followNative = true;
      targetScroll = clampScroll(window.scrollY);
    }

    function frame(_time: number, delta: number) {
      const dt = Math.min(Math.max(delta / 1000, 1 / 240), 0.05);
      const scrollTarget = followNative ? clampScroll(window.scrollY) : targetScroll;
      const follow = 1 - Math.exp(-CONFIG.scrollFollow * dt);
      smoothScroll += (scrollTarget - smoothScroll) * follow;
      if (Math.abs(scrollTarget - smoothScroll) < 0.2) smoothScroll = scrollTarget;
      if (!followNative) {
        writingScroll = true;
        window.scrollTo(0, smoothScroll);
        writingScroll = false;
      }
      const span = scrollSpan();
      const y = layout.scrollStart + (smoothScroll / span) * (layout.scrollEnd - layout.scrollStart);

      strip.position.y = y;
      if (!hasPreviousY) {
        previousY = y;
        hasPreviousY = true;
      }
      const speed = Math.abs(y - previousY) / dt;
      previousY = y;
      const target = Math.min(speed / CONFIG.bumpFullSpeed, 1) * CONFIG.bumpMaxHeight;
      const frameScale = delta / (1000 / 60);
      const smoothing = 1 - Math.pow(1 - CONFIG.bumpSmoothing, frameScale);
      bumpHeight += (target - bumpHeight) * smoothing;
      shared.uBumpHeight.value = bumpHeight;

      updateHighlights();
      renderer.render(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const planeCenter = new THREE.Vector3();
    const projected = new THREE.Vector3();
    let modalTimeline: gsap.core.Timeline | null = null;
    let modalClosing = false;
    let openPlane: Plane | null = null;
    const modal = required<HTMLElement>(root, ".image-modal");
    const modalFrame = required<HTMLElement>(root, ".image-modal-frame");
    const modalImage = required<HTMLImageElement>(root, ".image-modal-poster");
    const modalWallpaper = required<HTMLImageElement>(root, ".image-modal-wallpaper");
    const modalBackdrop = required<HTMLElement>(root, ".image-modal-backdrop");
    const modalClose = required<HTMLButtonElement>(root, ".image-modal-close");

    function clientFromWorld(x: number, y: number, z: number) {
      projected.set(x, y, z).project(camera);
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-projected.y * 0.5 + 0.5) * rect.height,
        visible: projected.z < 1,
      };
    }

    function planeClientRect(mesh: THREE.Mesh) {
      mesh.getWorldPosition(planeCenter);
      const halfW = mesh.scale.x / 2;
      const halfH = mesh.scale.y / 2;
      const topLeft = clientFromWorld(planeCenter.x - halfW, planeCenter.y + halfH, planeCenter.z);
      const bottomRight = clientFromWorld(
        planeCenter.x + halfW,
        planeCenter.y - halfH,
        planeCenter.z,
      );
      return {
        left: topLeft.x,
        top: topLeft.y,
        width: bottomRight.x - topLeft.x,
        height: bottomRight.y - topLeft.y,
        visible: topLeft.visible && bottomRight.visible,
      };
    }

    function planeAt(event: MouseEvent) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return undefined;
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(
        planes.map((plane) => plane.mesh),
        false,
      )[0];
      const index = hit?.object.userData.planeIndex;
      return typeof index === "number" ? planes[index] : undefined;
    }

    function pointerOnChrome(event: Event) {
      return (
        event.target instanceof Element &&
        Boolean(event.target.closest(".side-copy, .image-modal"))
      );
    }

    function finishModalClose() {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      modalImage.removeAttribute("src");
      modalWallpaper.removeAttribute("src");
      gsap.set(modalWallpaper, { opacity: 0 });
      hero.classList.remove("is-hovering-image");
      modalOpen = false;
      modalClosing = false;
      openPlane = null;
    }

    function openModal(plane: Plane) {
      if (!scrollEnabled || modalOpen) return;
      const from = planeClientRect(plane.mesh);
      if (!from.visible || from.width < 8 || from.height < 8) return;

      modalOpen = true;
      openPlane = plane;
      modalImage.src = plane.wallpaper;
      modalImage.alt = plane.title;
      gsap.set(modalWallpaper, { opacity: 0 });
      modalWallpaper.removeAttribute("src");
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      modalTimeline?.kill();

      const full = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      gsap.set(modalFrame, {
        autoAlpha: 1,
        left: from.left,
        top: from.top,
        width: from.width,
        height: from.height,
      });
      gsap.set(modalBackdrop, { opacity: 0 });
      gsap.set(modalClose, { autoAlpha: 0 });

      if (reduceMotion) {
        gsap.set(modalFrame, full);
        gsap.set(modalBackdrop, { opacity: 1 });
        gsap.set(modalClose, { autoAlpha: 1 });
        modalClose.focus();
        return;
      }

      modalTimeline = gsap.timeline();
      modalTimeline.to(modalBackdrop, { opacity: 1, duration: 0.32, ease: "power2.out" }, 0);
      modalTimeline.to(modalClose, { autoAlpha: 1, duration: 0.2, ease: "power2.out" }, 0.12);
      modalTimeline.to(
        modalFrame,
        { ...full, duration: 0.42, ease: "power3.out" },
        0,
      );
      modalClose.focus();
    }

    function closeModal() {
      if (!modalOpen || modalClosing) return;
      modalClosing = true;
      modalTimeline?.kill();
      const back = openPlane ? planeClientRect(openPlane.mesh) : null;

      const complete = () => finishModalClose();
      if (reduceMotion || !back?.visible) {
        complete();
        return;
      }

      modalTimeline = gsap.timeline({ onComplete: complete });
      modalTimeline.to(modalClose, { autoAlpha: 0, duration: 0.14, ease: "power2.out" }, 0);
      modalTimeline.to(modalBackdrop, { opacity: 0, duration: 0.28, ease: "power2.in" }, 0.04);
      modalTimeline.to(
        modalFrame,
        {
          left: back.left,
          top: back.top,
          width: back.width,
          height: back.height,
          duration: 0.34,
          ease: "power3.in",
        },
        0,
      );
    }

    function onPointerMove(event: PointerEvent) {
      if (!scrollEnabled || modalOpen || pointerOnChrome(event)) {
        hero.classList.remove("is-hovering-image");
        return;
      }
      hero.classList.toggle("is-hovering-image", Boolean(planeAt(event)));
    }

    function onClick(event: MouseEvent) {
      if (!scrollEnabled || modalOpen || pointerOnChrome(event)) return;
      const plane = planeAt(event);
      if (plane) openModal(plane);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeModal();
    }

    modalBackdrop.addEventListener("click", closeModal);
    modalClose.addEventListener("click", closeModal);

    updateLayout();
    enableScroll();

    const onResize = () => updateLayout();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    hero.addEventListener("wheel", onWheel, { passive: false });
    hero.addEventListener("touchstart", onTouchStart, { passive: true });
    hero.addEventListener("touchmove", onTouchMove, { passive: false });
    hero.addEventListener("pointermove", onPointerMove);
    hero.addEventListener("click", onClick);
    window.addEventListener("keydown", onKeyDown);
    gsap.ticker.add(frame);

    disposers.push(() => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("keydown", onKeyDown);
      hero.removeEventListener("wheel", onWheel);
      hero.removeEventListener("touchstart", onTouchStart);
      hero.removeEventListener("touchmove", onTouchMove);
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("click", onClick);
      modalBackdrop.removeEventListener("click", closeModal);
      modalClose.removeEventListener("click", closeModal);
      modalTimeline?.kill();
      document.documentElement.classList.remove("is-scrollable");
      gsap.ticker.remove(frame);
      geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      renderer.dispose();
    });
  }
}

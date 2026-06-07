/**
 * 姑苏繁华图（丐版）— 主逻辑
 * GSAP 横向滚动 + 场景叙事 + 文化热点 + 放大叠加层
 */
(function () {
  'use strict';
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // ─── 全局状态 ─────────────────────────────────────
  let currentPerspective = 'scholar';
  let currentScene = null;

  // 缩放叠加层拖拽状态
  let overlayDrag = { active: false, lastX: 0, lastY: 0, tx: 0, ty: 0 };

  // 弹窗状态
  let modalScene = null;

  // ─── DOM 缓存 ─────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const dom = {};

  function cacheDom() {
    dom.paintingSection = $('#painting-section');
    dom.paintingContainer = $('#paintingContainer');
    dom.zoomWrapper = $('#zoom-wrapper');
    dom.hotspotsContainer = $('#hotspotsContainer');
    dom.progressTrack = $('#progressTrack');
    dom.progressFill = $('#progressFill');
    dom.sceneMarkers = $('#sceneMarkers');
    dom.sceneLabel = $('#sceneLabel');
    dom.sceneLabelText = $('#sceneLabelText');
    dom.sceneLabelTag = $('#sceneLabelTag');
    dom.narrativeCard = $('#narrative-card');
    dom.narrativeSceneName = $('#narrativeSceneName');
    dom.narrativeText = $('#narrativeText');
    dom.detailModal = $('#detail-modal');
    dom.modalBackdrop = $('#modalBackdrop');
    dom.modalClose = $('#modalClose');
    dom.modalTitle = $('#modalTitle');
    dom.modalTag = $('#modalTag');
    dom.modalNarrative = $('#modalNarrative');
    dom.modalNarrativeText = $('#modalNarrativeText');
    dom.modalStats = $('#modalStats');
    dom.modalCommerce = $('#modalCommerce');
    dom.modalCultural = $('#modalCultural');
    dom.modalJump = $('#modalJump');
    dom.zoomOverlay = $('#zoom-overlay');
    dom.zoomOverlayBackdrop = $('#zoomOverlayBackdrop');
    dom.zoomOverlayClose = $('#zoomOverlayClose');
    dom.zoomOverlayContent = $('#zoomOverlayContent');
    dom.zoomOverlaySceneName = $('#zoomOverlaySceneName');
    dom.zoomOverlayStory = $('#zoomOverlayStory');
  }

  // ─── 背景音乐控制 ────────────────────────────────
  function initBgmToggle() {
    const btn = document.getElementById('bgm-toggle');
    const bgm = document.getElementById('bgm');
    const iconOn = document.getElementById('bgm-icon-on');
    const iconOff = document.getElementById('bgm-icon-off');
    if (!btn || !bgm) return;

    btn.addEventListener('click', () => {
      if (bgm.paused) {
        bgm.play().catch(() => {});
        iconOn.style.display = '';
        iconOff.style.display = 'none';
      } else {
        bgm.pause();
        iconOn.style.display = 'none';
        iconOff.style.display = '';
      }
    });
  }

  // ═══════════════════════════════════════════════════
  //  1. GSAP 横向滚动
  // ═══════════════════════════════════════════════════
  function initScroll() {
    gsap.registerPlugin(ScrollTrigger);

    const container = dom.paintingContainer;
    const images = container.querySelectorAll('img');
    let loaded = 0;
    const total = images.length;

    function onReady() {
      window.scrollTo(0, 0);

      const totalWidth = dom.zoomWrapper.scrollWidth;
      const viewportWidth = window.innerWidth;
      const scrollDistance = totalWidth - viewportWidth;

      // 从右侧太湖开始滚动
      gsap.fromTo(container,
        { x: -scrollDistance },
        {
          x: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: dom.paintingSection,
            start: 'top top',
            end: () => '+=' + scrollDistance,
            pin: true,
            scrub: 0.5,
            anticipatePin: 1,
            onUpdate: (self) => {
              updateProgress(self.progress);
              updateScene(self.progress);
            },
          },
        }
      );

      renderHotspots();
      renderSceneMarkers();

      // 画面就绪，刷新后延迟隐藏加载遮罩
      ScrollTrigger.refresh();
      setTimeout(() => {
        const loader = document.getElementById('loading-screen');
        if (loader) loader.classList.add('done');
      }, 100);
    }

    images.forEach((img) => {
      if (img.complete) { loaded++; }
      else {
        img.addEventListener('load', () => { loaded++; check(); });
        img.addEventListener('error', () => { loaded++; check(); });
      }
    });
    check();

    function check() { if (loaded >= total) onReady(); }
    setTimeout(() => { if (loaded < total) onReady(); }, 5000);
  }

  // ═══════════════════════════════════════════════════
  //  2. 放大叠加层（画卷放大 + 拖拽）
  // ═══════════════════════════════════════════════════
  const TILE_NAMES = ['10OK.jpg','09OK.jpg','08OK.jpg','07OK.jpg','06OK.jpg','05OK.jpg','04OK.jpg','03OK.jpg','02OK.jpg','01OK.jpg'];

  function showZoomOverlay(scene, culturalName) {
    const content = dom.zoomOverlayContent;
    content.innerHTML = '';

    const frame = content.closest('.zoom-overlay-frame');
    frame.classList.remove('video-mode');

    const strip = document.createElement('div');
    strip.className = 'zoom-img-strip';
    TILE_NAMES.forEach(name => {
      const img = document.createElement('img');
      img.src = 'assets/images/tiles/' + name;
      img.alt = '';
      img.draggable = false;
      strip.appendChild(img);
    });
    content.appendChild(strip);

    const firstImg = strip.querySelector('img');
    function positionStrip() {
      const totalWidth = strip.scrollWidth;
      const frameW = content.clientWidth;
      const frameH = content.clientHeight;
      const scale = 2.5;

      const sx = totalWidth * scene.x / 100;
      const sy = frameH * scene.y / 100;
      const tx = frameW / 2 - sx * scale;
      const ty = frameH / 2 - sy * scale;

      overlayDrag.tx = tx;
      overlayDrag.ty = ty;

      strip.style.transition = 'none';
      strip.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
      requestAnimationFrame(() => { strip.style.transition = ''; });
    }

    if (firstImg && firstImg.complete) {
      positionStrip();
    } else if (firstImg) {
      firstImg.addEventListener('load', positionStrip);
      setTimeout(positionStrip, 500);
    }

    overlayDrag.active = false;
    frame.onmousedown = (e) => {
      if (e.target.closest('.zoom-overlay-close')) return;
      overlayDrag.active = true;
      overlayDrag.lastX = e.clientX;
      overlayDrag.lastY = e.clientY;
      e.preventDefault();
    };

    window.addEventListener('mousemove', onOverlayDrag);
    window.addEventListener('mouseup', onOverlayDragEnd);

    function onOverlayDrag(e) {
      if (!overlayDrag.active) return;
      overlayDrag.tx += e.clientX - overlayDrag.lastX;
      overlayDrag.ty += e.clientY - overlayDrag.lastY;
      overlayDrag.lastX = e.clientX;
      overlayDrag.lastY = e.clientY;
      strip.style.transition = 'none';
      strip.style.transform = `translate(${overlayDrag.tx}px,${overlayDrag.ty}px) scale(2.5)`;
    }

    function onOverlayDragEnd() {
      if (overlayDrag.active) {
        overlayDrag.active = false;
        strip.style.transition = '';
      }
    }

    dom.zoomOverlay._cleanup = () => {
      window.removeEventListener('mousemove', onOverlayDrag);
      window.removeEventListener('mouseup', onOverlayDragEnd);
      frame.onmousedown = null;
    };

    // 场景名
    dom.zoomOverlaySceneName.textContent = culturalName || '';

    // 客观描述
    dom.zoomOverlayStory.classList.remove('visible');
    dom.zoomOverlayStory.innerHTML = '';
    if (culturalName && CULTURAL_STORIES[culturalName]) {
      const storyData = CULTURAL_STORIES[culturalName];
      const text = storyData.scholar || storyData[Object.keys(storyData)[0]];
      if (text) {
        let html = `<div class="story-title">${culturalName}</div><div>${text}</div>`;
        dom.zoomOverlayStory.innerHTML = html;
        setTimeout(() => dom.zoomOverlayStory.classList.add('visible'), 400);
      }
    }

    dom.zoomOverlay.classList.add('show');
  }

  function closeZoomOverlay() {
    dom.zoomOverlay.classList.remove('show');
    dom.zoomOverlayStory.classList.remove('visible');
    if (dom.zoomOverlay._cleanup) {
      dom.zoomOverlay._cleanup();
      dom.zoomOverlay._cleanup = null;
    }
    setTimeout(() => { dom.zoomOverlayContent.innerHTML = ''; }, 500);
  }

  function initZoomOverlay() {
    dom.zoomOverlayBackdrop.addEventListener('click', closeZoomOverlay);
    dom.zoomOverlayClose.addEventListener('click', closeZoomOverlay);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dom.zoomOverlay.classList.contains('show')) {
        closeZoomOverlay();
      }
    });
  }

  // ═══════════════════════════════════════════════════
  //  3. 进度 / 场景 / 叙事
  // ═══════════════════════════════════════════════════
  function updateProgress(progress) {
    const totalWidth = dom.zoomWrapper.scrollWidth;
    const viewportWidth = window.innerWidth;
    const scrollDistance = totalWidth - viewportWidth;
    if (scrollDistance <= 0) {
      dom.progressFill.style.width = '100%';
      return;
    }
    const viewLeft = scrollDistance * (1 - progress);
    const paintingCenter = viewLeft + viewportWidth / 2;
    const percent = paintingCenter / totalWidth * 100;
    dom.progressFill.style.width = percent + '%';
  }

  function updateScene(progress) {
    const totalWidth = dom.zoomWrapper.scrollWidth;
    const viewportWidth = window.innerWidth;
    const scrollDistance = totalWidth - viewportWidth;
    let centerPercent;
    if (scrollDistance <= 0) {
      centerPercent = 50;
    } else {
      const viewLeft = scrollDistance * (1 - progress);
      const paintingCenter = viewLeft + viewportWidth / 2;
      centerPercent = paintingCenter / totalWidth * 100;
    }

    let active = null;
    for (const scene of SCENES) {
      if (scene.rangeLeft == null || scene.rangeRight == null) continue;
      const lo = Math.min(scene.rangeLeft, scene.rangeRight);
      const hi = Math.max(scene.rangeLeft, scene.rangeRight);
      if (centerPercent >= lo && centerPercent <= hi) {
        active = scene;
        break;
      }
    }

    if (active && active.id !== currentScene) {
      currentScene = active.id;
      dom.sceneLabelText.textContent = active.name;
      dom.sceneLabelTag.textContent = active.tag;
      dom.sceneLabel.classList.add('visible');
      $$('.scene-marker').forEach(m => m.classList.toggle('active', m.dataset.id === active.id));
      showNarrativeForScene(active);
    } else if (!active && currentScene) {
      currentScene = null;
      dom.sceneLabel.classList.remove('visible');
      if (dom.narrativeCard) dom.narrativeCard.classList.remove('visible');
    }
  }

  function showNarrativeForScene(scene) {
    const text = scene.perspectives[currentPerspective];
    if (!text || !dom.narrativeCard) return;
    dom.narrativeSceneName.textContent = scene.name;
    dom.narrativeText.textContent = text;
    dom.narrativeCard.classList.add('visible');
  }

  // ═══════════════════════════════════════════════════
  //  4. 热点渲染
  // ═══════════════════════════════════════════════════
  function renderHotspots() {
    const container = dom.hotspotsContainer;
    container.innerHTML = '';

    CULTURAL_HOTSPOTS.forEach(hs => {
      const el = document.createElement('div');
      el.className = 'hotspot cultural-hotspot';
      if (hs.y < 25) el.classList.add('tooltip-below');
      el.style.left = hs.x + '%';
      el.style.top = hs.y + '%';
      el.dataset.sceneId = hs.sceneId;
      el.dataset.name = hs.name;

      const tooltip = document.createElement('div');
      tooltip.className = 'hotspot-tooltip';
      tooltip.innerHTML = `<div class="tt-name">${hs.name}</div>`;
      el.appendChild(tooltip);

      el.addEventListener('click', () => {
        showZoomOverlay({ x: hs.x, y: hs.y }, hs.name);
      });
      container.appendChild(el);
    });
  }

  // ═══════════════════════════════════════════════════
  //  5. 场景标记（进度条上）
  // ═══════════════════════════════════════════════════
  function renderSceneMarkers() {
    dom.sceneMarkers.innerHTML = '';
    SCENES.forEach((scene) => {
      const marker = document.createElement('div');
      marker.className = 'scene-marker';
      marker.style.left = scene.x + '%';
      marker.dataset.id = scene.id;

      const label = document.createElement('span');
      label.className = 'scene-marker-label';
      label.textContent = scene.name;
      marker.appendChild(label);

      marker.addEventListener('click', () => jumpToScene(scene));
      dom.sceneMarkers.appendChild(marker);
    });
  }

  function sceneToProgress(xPercent) {
    const totalWidth = dom.zoomWrapper.scrollWidth;
    const viewportWidth = window.innerWidth;
    const scrollDistance = totalWidth - viewportWidth;
    if (scrollDistance <= 0) return 0;
    const scenePixel = totalWidth * xPercent / 100;
    const targetViewLeft = Math.max(0, Math.min(scenePixel - viewportWidth / 2, scrollDistance));
    return 1 - targetViewLeft / scrollDistance;
  }

  function jumpToScene(scene, autoZoom, culturalName) {
    const trigger = ScrollTrigger.getAll()[0];
    if (!trigger) return;

    const progress = sceneToProgress(scene.x);
    const scrollTarget = trigger.start + (trigger.end - trigger.start) * progress;
    closeModal();
    closeZoomOverlay();

    if (autoZoom) {
      const onScrollEnd = () => {
        window.removeEventListener('scrollend', onScrollEnd);
        clearTimeout(fallbackTimer);
        setTimeout(() => showZoomOverlay(scene, culturalName), 200);
      };
      window.addEventListener('scrollend', onScrollEnd);
      const fallbackTimer = setTimeout(() => {
        window.removeEventListener('scrollend', onScrollEnd);
        showZoomOverlay(scene, culturalName);
      }, 1500);
    } else {
      const onScrollEnd = () => {
        window.removeEventListener('scrollend', onScrollEnd);
        clearTimeout(fallbackTimer);
        currentScene = scene.id;
        dom.sceneLabelText.textContent = scene.name;
        dom.sceneLabelTag.textContent = scene.tag;
        dom.sceneLabel.classList.add('visible');
        showNarrativeForScene(scene);
      };
      window.addEventListener('scrollend', onScrollEnd);
      const fallbackTimer = setTimeout(() => {
        window.removeEventListener('scrollend', onScrollEnd);
        currentScene = scene.id;
        dom.sceneLabelText.textContent = scene.name;
        dom.sceneLabelTag.textContent = scene.tag;
        dom.sceneLabel.classList.add('visible');
        showNarrativeForScene(scene);
      }, 1500);
    }

    window.scrollTo({ top: scrollTarget, behavior: 'smooth' });
  }

  // ═══════════════════════════════════════════════════
  //  6. 详情弹窗
  // ═══════════════════════════════════════════════════
  function openDetail(scene) {
    modalScene = scene;
    dom.modalTitle.textContent = scene.name;
    dom.modalTag.textContent = scene.tag;

    renderModalNarrative();
    renderModalCultural(scene);

    dom.modalStats.innerHTML = '';
    const stats = [
      { label: '市招(家)', value: getShopCountForScene(scene) },
      { label: '约占画卷', value: Math.round(100 / SCENES.length) + '%' },
    ];
    stats.forEach(s => {
      const div = document.createElement('div');
      div.className = 'modal-stat';
      div.innerHTML = `<div class="stat-value">${s.value}</div><div class="stat-label">${s.label}</div>`;
      dom.modalStats.appendChild(div);
    });

    dom.detailModal.classList.add('show');
  }

  function renderModalNarrative() {
    if (!modalScene) return;
    const text = modalScene.perspectives[currentPerspective];
    dom.modalNarrativeText.innerHTML = text || '暂无描述';
  }

  function renderModalCultural(scene) {
    const names = SCENE_CULTURAL[scene.id] || [];
    if (!names.length) { dom.modalCultural.innerHTML = ''; return; }

    const allItems = [];
    CULTURAL_SCENES.forEach(g => {
      g.items.forEach(item => {
        if (names.includes(item.name)) allItems.push({ ...item, type: g.type, icon: g.icon });
      });
    });

    if (!allItems.length) { dom.modalCultural.innerHTML = ''; return; }

    let html = '<div class="modal-section-title">文化场景</div>';
    allItems.forEach(item => {
      html += `<div class="modal-cultural-item">${item.icon} <strong>${item.name}</strong> — ${item.desc}</div>`;
    });
    dom.modalCultural.innerHTML = html;
  }

  function getShopCountForScene(scene) {
    const map = { S01: 5, S02: 8, S03: 35, S04: 12, S05: 8, S06: 25, S07: 85, S08: 85, S09: 3, S10: 5 };
    return map[scene.id] || '?';
  }

  function closeModal() {
    dom.detailModal.classList.remove('show');
    modalScene = null;
  }

  // ═══════════════════════════════════════════════════
  //  7. 进度条点击跳转
  // ═══════════════════════════════════════════════════
  function initProgressClick() {
    dom.progressTrack.addEventListener('click', (e) => {
      if (e.target.closest('.scene-marker')) return;
      const rect = dom.progressTrack.getBoundingClientRect();
      const clickPercent = (e.clientX - rect.left) / rect.width * 100;
      const progress = sceneToProgress(clickPercent);
      const trigger = ScrollTrigger.getAll()[0];
      if (trigger) {
        const scrollTarget = trigger.start + (trigger.end - trigger.start) * progress;
        window.scrollTo({ top: scrollTarget, behavior: 'smooth' });
      }
    });
  }

  // ═══════════════════════════════════════════════════
  //  初始化
  // ═══════════════════════════════════════════════════
  function init() {
    cacheDom();
    initScroll();
    initBgmToggle();
    initProgressClick();
    initZoomOverlay();

    // 弹窗关闭
    dom.modalClose.addEventListener('click', closeModal);
    dom.modalBackdrop.addEventListener('click', closeModal);

    // 弹窗跳转按钮
    dom.modalJump.addEventListener('click', () => {
      if (modalScene) jumpToScene(modalScene, true);
    });

    // ESC 关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    // 窗口 resize
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { ScrollTrigger.refresh(); }, 250);
    });
  }

  // ═══════════════════════════════════════════════════
  //  DEMO MODE — 按 D 键自动滚动，到场景中心自动停下
  // ═══════════════════════════════════════════════════
  let demoMode = false;
  let demoRaf = null;
  let demoLastTime = 0;
  let demoSpeed = 0;
  let demoTargetY = Infinity;

  function calcDemoSpeed() {
    const trigger = ScrollTrigger.getAll()[0];
    demoSpeed = trigger ? (trigger.end / 180000) : 0;
  }

  const EXTRA_STOP_X = [66.5, 33.3, 27.2, 10.0];

  function getAllStopYList() {
    const trigger = ScrollTrigger.getAll()[0];
    if (!trigger) return [];
    const scrollRange = trigger.end - trigger.start;

    const sceneStops = SCENES.map(scene => {
      const progress = sceneToProgress(scene.x);
      return trigger.start + scrollRange * progress;
    });
    const extraStops = EXTRA_STOP_X.map(x => {
      const progress = sceneToProgress(x);
      return trigger.start + scrollRange * progress;
    });

    const all = [...sceneStops, ...extraStops].sort((a, b) => a - b);
    const merged = [all[0]];
    for (let i = 1; i < all.length; i++) {
      if (all[i] - merged[merged.length - 1] > 200) merged.push(all[i]);
    }
    return merged;
  }

  function showAutoTooltips() {
    document.querySelectorAll('.cultural-hotspot').forEach(hs => {
      const rect = hs.getBoundingClientRect();
      if (rect.left > 0 && rect.right < window.innerWidth &&
          rect.top > 0 && rect.bottom < window.innerHeight) {
        hs.classList.add('auto-tooltip');
      }
    });
  }

  function hideAutoTooltips() {
    document.querySelectorAll('.auto-tooltip').forEach(el => el.classList.remove('auto-tooltip'));
  }

  function demoStep(now) {
    if (!demoMode) return;
    if (!demoLastTime) demoLastTime = now;
    const dt = now - demoLastTime;
    demoLastTime = now;

    const currentY = window.scrollY;
    const nextY = Math.min(currentY + demoSpeed * dt, demoTargetY);
    window.scrollTo(0, nextY);

    if (nextY < demoTargetY) {
      demoRaf = requestAnimationFrame(demoStep);
    } else {
      if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = null; }
      demoMode = false;
      demoLastTime = 0;
      showAutoTooltips();
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'd' || e.key === 'D') {
      if (demoMode) {
        if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = null; }
        demoMode = false;
        demoLastTime = 0;
        hideAutoTooltips();
      } else {
        calcDemoSpeed();
        hideAutoTooltips();
        const stopList = getAllStopYList();
        const threshold = demoSpeed * 500;
        demoTargetY = (() => {
          for (const stopY of stopList) {
            if (stopY > window.scrollY + threshold) return stopY;
          }
          const trigger = ScrollTrigger.getAll()[0];
          return trigger ? trigger.end : document.body.scrollHeight;
        })();
        demoMode = true;
        demoLastTime = 0;
        demoRaf = requestAnimationFrame(demoStep);
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

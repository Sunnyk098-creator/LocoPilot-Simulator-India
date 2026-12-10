export class FullscreenManager {
  constructor(onResizeCallback) {
    this.onResizeCallback = onResizeCallback;
    this.buttons = [];
    this.initListeners();
  }

  registerButton(btn, onResult = null) {
    if (!btn || this.buttons.some((b) => b.btn === btn)) return;
    this.buttons.push({ btn, onResult });
    btn.addEventListener('click', async () => {
      const res = await this.toggle();
      if (typeof onResult === 'function') onResult(res);
    });
    this.updateButtonStates();
  }

  isSupported() {
    const root = document.documentElement;
    return Boolean(
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      root.requestFullscreen ||
      root.webkitRequestFullscreen ||
      root.msRequestFullscreen
    );
  }

  isFullscreen() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  async toggle() {
    let ok = false;
    let reason = '';
    try {
      if (!this.isFullscreen()) {
        const root = document.documentElement;
        if (root.requestFullscreen) {
          await root.requestFullscreen();
          ok = true;
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
          ok = true;
        } else if (root.msRequestFullscreen) {
          await root.msRequestFullscreen();
          ok = true;
        } else {
          reason = 'Fullscreen API unavailable in this browser.';
        }

        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
          ok = true;
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
          ok = true;
        } else if (document.msExitFullscreen) {
          await document.msExitFullscreen();
          ok = true;
        }
      }
    } catch (_) {
      ok = false;
      reason = 'Fullscreen blocked by browser or embedded frame.';
    } finally {
      this.handleViewportChange();
    }
    return { ok, active: this.isFullscreen(), reason };
  }

  updateButtonStates() {
    const active = this.isFullscreen();
    this.buttons.forEach(({ btn }) => {
      btn.classList.toggle('is-fullscreen', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      const labelEl = btn.querySelector('.fs-label');
      if (labelEl) {
        if (btn.id === 'settings-fullscreen-btn') {
          labelEl.textContent = active ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN';
        } else {
          labelEl.textContent = active ? 'Exit Fullscreen' : 'Fullscreen';
        }
      }
      const enterIcon = btn.querySelector('.fs-icon-enter');
      const exitIcon = btn.querySelector('.fs-icon-exit');
      if (enterIcon && exitIcon) {
        enterIcon.classList.toggle('hidden', active);
        exitIcon.classList.toggle('hidden', !active);
      }
    });
  }

  handleViewportChange() {
    this.updateButtonStates();
    if (typeof this.onResizeCallback === 'function') {
      this.onResizeCallback();
    }
  }

  initListeners() {
    const events = [
      'fullscreenchange',
      'webkitfullscreenchange',
      'mozfullscreenchange',
      'MSFullscreenChange',
      'resize',
      'orientationchange'
    ];
    events.forEach((evt) => {
      window.addEventListener(evt, () => this.handleViewportChange());
      document.addEventListener(evt, () => this.handleViewportChange());
    });
  }
}

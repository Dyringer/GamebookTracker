import { BaseElement } from '../../core/base-element';

export class ToastElement extends BaseElement {
  private message = '';
  private visible = false;
  private hideTimer: ReturnType<typeof setTimeout> | undefined;

  show(message: string, duration = 2500): void {
    this.message = message;
    this.visible = true;
    this.render();
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      this.visible = false;
      this.render();
    }, duration);
  }

  protected render(): void {
    this.shadow.innerHTML = `
      <style>
        :host { display: ${this.visible ? 'block' : 'none'}; }
        .toast {
          position: fixed;
          bottom: 16px;
          left: 50%;
          transform: translateX(-50%);
          background: var(--color-surface-alt, #262626);
          color: var(--color-text, #eee);
          padding: var(--space-sm, 8px) var(--space-lg, 16px);
          border-radius: 8px;
          font-size: var(--font-size-md, 14px);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
          z-index: 1000;
        }
      </style>
      <div class="toast">${this.message}</div>
    `;
  }
}

customElements.define('gt-toast', ToastElement);

let singleton: ToastElement | null = null;

function getToastElement(): ToastElement {
  if (!singleton) {
    singleton = document.createElement('gt-toast') as ToastElement;
    document.body.appendChild(singleton);
  }
  return singleton;
}

export function showToast(message: string, duration = 2500): void {
  getToastElement().show(message, duration);
}

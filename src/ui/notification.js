/**
 * Toast notification queue using textContent instead of innerHTML so
 * untrusted usernames, server messages, or quest titles can never inject markup.
 */

export class NotificationSystem {
  constructor() {
    this.container = null;
    this.maxVisible = 5;
  }

  init() {
    if (typeof document === 'undefined') return;
    this.container = document.getElementById('toast-container');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      this.container.setAttribute('aria-live', 'polite');
      this.container.setAttribute('aria-atomic', 'false');
      document.body.appendChild(this.container);
    }
  }

  showToast(title, subtitle = '', icon = '🏆', duration = 3800) {
    if (typeof document === 'undefined') return;
    if (!this.container) this.init();
    if (!this.container) return;

    while (this.container.children.length >= this.maxVisible) {
      this.container.firstElementChild?.remove();
    }

    const toast = document.createElement('div');
    toast.className = 'retro-toast';
    toast.setAttribute('role', 'status');

    const iconEl = document.createElement('div');
    iconEl.className = 'toast-icon';
    iconEl.textContent = String(icon || '');

    const contentEl = document.createElement('div');
    contentEl.className = 'toast-content';

    const titleEl = document.createElement('div');
    titleEl.className = 'toast-title';
    titleEl.textContent = String(title || '');

    const subEl = document.createElement('div');
    subEl.className = 'toast-subtitle';
    subEl.textContent = String(subtitle || '');

    contentEl.append(titleEl, subEl);
    toast.append(iconEl, contentEl);
    this.container.appendChild(toast);

    setTimeout(() => toast.classList.add('active'), 20);
    setTimeout(() => {
      toast.classList.remove('active');
      setTimeout(() => toast.remove(), 350);
    }, Math.max(1200, duration));
  }
}

export const notifications = new NotificationSystem();

/**
 * Nexus Arcade - Toast Notification Engine
 * Handles Achievement Unlocks, Level Ups, Quest Notifications & Floating Alerts
 */

export class NotificationSystem {
  constructor() {
    this.container = null;
  }

  init() {
    this.container = document.getElementById('toast-container');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      document.body.appendChild(this.container);
    }
  }

  showToast(title, subtitle, icon = '🏆', duration = 4000) {
    if (!this.container) this.init();

    const toast = document.createElement('div');
    toast.className = 'retro-toast';
    toast.innerHTML = `
      <div class="toast-icon">${icon}</div>
      <div class="toast-content">
        <div class="toast-title">${this._escapeHTML(title)}</div>
        <div class="toast-subtitle">${this._escapeHTML(subtitle)}</div>
      </div>
    `;

    this.container.appendChild(toast);

    // Trigger enter animation
    setTimeout(() => toast.classList.add('active'), 20);

    // Auto dismiss
    setTimeout(() => {
      toast.classList.remove('active');
      setTimeout(() => toast.remove(), 400);
    }, duration);
  }

  _escapeHTML(str) {
    return String(str).replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }
}

export const notifications = new NotificationSystem();

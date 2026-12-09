'use client';

import { useEffect } from 'react';

const ACTION_KEYWORD_REGEX =
  /\b(save|create|submit|update|delete|remove|confirm|send|pay|upload|export|import|sync|synchronise|reset|backup|restore|connect|disconnect|apply|generate|record|verify|proceed|execute|add|login|register|sign\s*in|sign\s*up|received|given|mark|settle|collect|deduct|deposit|withdraw|complete|approve|reject|join|leave|rename|paste|move)\b/i;

/**
 * Automatically shows a clean inline spinner on Save / Create / Submit / Update / Delete / Action buttons
 * without mutating React DOM children (uses data-btn-loading attribute + CSS ::after spinner).
 */
export default function GlobalButtonLoader() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timers = new WeakMap<HTMLElement, number>();

    const triggerSpinner = (btn: HTMLButtonElement | null) => {
      if (!btn || btn.disabled) return;
      // Skip if button already renders its own spinner icon
      if (btn.querySelector('.animate-spin')) return;
      // Skip tab buttons, close buttons, or aria-expanded dropdown triggers
      if (btn.getAttribute('role') === 'tab' || btn.hasAttribute('aria-expanded')) return;

      const label = (btn.textContent || btn.getAttribute('aria-label') || btn.getAttribute('title') || '').trim();
      const isSubmit = btn.type === 'submit';
      if (!isSubmit && !ACTION_KEYWORD_REGEX.test(label)) return;

      const existing = timers.get(btn);
      if (existing) window.clearTimeout(existing);

      btn.setAttribute('data-btn-loading', '1');
      const timerId = window.setTimeout(() => {
        btn.removeAttribute('data-btn-loading');
        timers.delete(btn);
      }, 600);
      timers.set(btn, timerId);
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;
      const btn = target.closest('button') as HTMLButtonElement | null;
      if (!btn || btn.type === 'submit') return; // submit handled in handleSubmit too
      triggerSpinner(btn);
    };

    const handleSubmit = (e: SubmitEvent) => {
      const submitter = e.submitter as HTMLButtonElement | null;
      if (submitter && submitter.tagName === 'BUTTON') {
        triggerSpinner(submitter);
        return;
      }
      const form = e.target as HTMLFormElement | null;
      const fallbackBtn = form?.querySelector('button[type="submit"]') as HTMLButtonElement | null;
      triggerSpinner(fallbackBtn);
    };

    document.addEventListener('click', handleClick, true);
    document.addEventListener('submit', handleSubmit, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('submit', handleSubmit, true);
    };
  }, []);

  return null;
}

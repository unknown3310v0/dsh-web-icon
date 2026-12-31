import { installLinkIcons } from './engine.js';
import { LINK_ICON_CSS } from './style.js';

export const inject = ['slots'];

export function apply(ctx) {
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = 'dsh-web-icon';
    style.dataset.dshLinkIconPlus = '';
    style.textContent = LINK_ICON_CSS;
    (document.head ?? document.documentElement).appendChild(style);

    let uninstall;
    try {
      uninstall = installLinkIcons(document);
    } catch (error) {
      style.remove();
      throw error;
    }

    return () => {
      uninstall();
      style.remove();
    };
  }, 'dsh-web-icon: link icons');
}

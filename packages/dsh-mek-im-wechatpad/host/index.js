import { createPadConnection } from './pad.js';

export const name = 'dsh-mek-im-wechatpad';
export const inject = ['mekIm'];

export function apply(ctx) {
  ctx.effect(() => ctx.get('mekIm').register('pad', createPadConnection), 'dsh-mek-im-wechatpad: register IM connection');
}

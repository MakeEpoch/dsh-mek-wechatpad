import { createWeixinConnection } from './weixin.js';

export const name = 'dsh-mek-im-ilink';
export const inject = ['mekIm'];

export function apply(ctx) {
  ctx.effect(() => ctx.get('mekIm').register('weixin', createWeixinConnection), 'dsh-mek-im-ilink: register IM connection');
}

import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: '公众号轻量排版助手',
    short_name: 'MP排版助手',
    description: '开源、免费、轻量、无广告、随开随关的微信公众号网页端排版增强插件',
    default_locale: undefined,
    permissions: ['storage'],
    host_permissions: ['https://mp.weixin.qq.com/*'],
    optional_host_permissions: ['https://*/*'],
    action: {
      default_title: '公众号轻量排版助手（点击切换侧边抽屉）',
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
  },
});

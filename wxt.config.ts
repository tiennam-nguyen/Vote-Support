import { defineConfig } from 'wxt';
export default defineConfig({
  manifestVersion: 3,
  manifest: {
    name: 'Thủy Đình Rối Số Vote Assist',
    version: '0.1.0',
    description: 'Hỗ trợ bình chọn thủ công, chỉ lưu dữ liệu cục bộ.',
    permissions: ['storage', 'alarms', 'tabs'],
    host_permissions: ['https://sinhvienthehemoi.com/*'],
  },
  vite: () => ({
    build: {
      modulePreload: {
        polyfill: false,
      },
    },
  }),
});

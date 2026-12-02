import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { DiscordLinkPanel } from './DiscordLinkPanel';
import { ProfileForm } from './ProfileForm';
import { SettingToggle } from './SettingToggle';
import { ThemePicker } from './ThemePicker';

describe('SettingToggle (#260)', () => {
  it('announces "✓ Đã lưu" in a live status region after a successful save', () => {
    const html = renderToStaticMarkup(
      createElement(SettingToggle, {
        checked: true,
        busy: false,
        saved: true,
        label: 'Hiện tôi trên bảng xếp hạng',
        description: 'Mô tả tùy chọn',
        onChange: () => {},
        problem: null,
      }),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('✓ Đã lưu');
  });

  it('stays quiet while busy or before a change is saved', () => {
    const html = renderToStaticMarkup(
      createElement(SettingToggle, {
        checked: false,
        busy: false,
        saved: false,
        label: 'Nhắc học lại',
        description: 'Mô tả',
        onChange: () => {},
        problem: null,
      }),
    );
    expect(html).toContain('role="status"');
    expect(html).not.toContain('✓ Đã lưu');
  });
});

describe('ProfileForm, ThemePicker, DiscordLinkPanel (#260, #275)', () => {
  it('shows an inline error when display name is empty', () => {
    const html = renderToStaticMarkup(createElement(ProfileForm, { displayName: '', bio: null }));
    expect(html).toContain('Hãy nhập tên hiển thị');
    expect(html).toContain('aria-invalid="true"');
  });

  it('renders semantic icons instead of emojis on ThemePicker', () => {
    const html = renderToStaticMarkup(createElement(ThemePicker, { theme: 'system' }));
    expect(html).not.toMatch(/💻|☀️|🌙/);
    expect(html).toContain('role="status"');
  });

  it('uses "Hủy kết nối" with a confirmation dialog on DiscordLinkPanel', () => {
    const html = renderToStaticMarkup(
      createElement(DiscordLinkPanel, {
        link: { available: true, username: 'an#0001' },
        result: null,
      }),
    );
    expect(html).toContain('Hủy kết nối');
    expect(html).not.toContain('Huỷ');
    expect(html).toContain('<dialog');
  });
});

'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  getAskAiEnabled,
  setAskAiEnabled,
  subscribeAskAiEnabled,
} from '@/components/ask-ai/ask-ai-setting';
import { SettingToggle } from './SettingToggle';

/**
 * Show or hide the "Hỏi AI" buttons (learning-hub#327). Saved on this device only
 * (ask-ai-setting.ts explains why), so it saves instantly and cannot fail like an API call.
 * The server snapshot is "on" (the default) so the box does not jump after hydration.
 */
export function AskAiToggle() {
  const enabled = useSyncExternalStore(subscribeAskAiEnabled, getAskAiEnabled, () => true);
  const [saved, setSaved] = useState(false);

  return (
    <SettingToggle
      checked={enabled}
      busy={false}
      saved={saved}
      label="Hiện nút “Hỏi AI”"
      description="Nút ở khối code, chữ bạn bôi đen trong bài và thuật ngữ ở trang Từ vựng. Bấm rồi chọn ChatGPT, Claude hoặc Gemini: trang AI mở ở tab mới với câu hỏi điền sẵn (Gemini: câu hỏi được chép, bạn dán vào); chỉ nội dung bạn chọn được gửi đi. Chỉ lưu trên thiết bị này."
      onChange={(next) => {
        setAskAiEnabled(next);
        setSaved(true);
      }}
      problem={null}
    />
  );
}

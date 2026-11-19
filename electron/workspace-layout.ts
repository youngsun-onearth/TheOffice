import type { WorkspaceLayout, WindowBounds } from './types';

export function normalizeWorkspaceLayout(value: unknown): WorkspaceLayout {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('올바른 창 배치를 지정해 주세요.');
  }
  const layout: WorkspaceLayout = {};
  for (const key of ['office', 'side'] as const) {
    const bounds = (value as WorkspaceLayout)[key];
    if (bounds === undefined) continue;
    if (!bounds || !['x', 'y', 'width', 'height'].every(field =>
      Number.isFinite(bounds[field as keyof WindowBounds]))) {
      throw new Error('창 위치와 크기는 숫자로 지정해 주세요.');
    }
    layout[key] = {
      x: Math.round(Math.max(0, Math.min(20000, bounds.x))),
      y: Math.round(Math.max(0, Math.min(20000, bounds.y))),
      width: Math.round(Math.max(300, Math.min(8000, bounds.width))),
      height: Math.round(Math.max(320, Math.min(8000, bounds.height))),
    };
  }
  return layout;
}

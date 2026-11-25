import type { ReactNode } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { useWorkspace, WindowMoveHandle } from './Workspace';

export default function ResizableChat({ onClose, children, actions }: {
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const workspace = useWorkspace();
  return <aside className="chat-panel resizable-chat">
    <div className="chat-title" title="드래그로 대화창 이동">
      <WindowMoveHandle kind="side" label="업무 대화 창"/>
      <h3>업무 대화</h3>
      <div className="chat-size-actions">
        {actions}
        <button className="icon-button" aria-label="대화창 확대" title="대화창 확대" onClick={() => workspace.maximize('side')}><Maximize2 size={15}/></button>
        <button className="icon-button" aria-label="대화창 기본 크기" title="기본 위치와 크기로" onClick={() => workspace.reset('side')}><Minimize2 size={15}/></button>
        <button className="icon-button" aria-label="대화 닫기" onClick={onClose}><X size={17}/></button>
      </div>
    </div>
    {children}
  </aside>;
}

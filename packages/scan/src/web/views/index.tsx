import { useEffect } from 'preact/hooks';
import { type ReadonlySignal, computed } from '@preact/signals';
import { MobileStage } from "./toolbar/mobile-stage";
import type { ReactNode } from 'preact/compat';
import { Store } from '~core/index';
import { signalWidgetViews } from '~web/state';
import { cn } from '~web/utils/helpers';
import { signalIsBottomBarHidden } from '~web/utils/companion-settings';
import { Header } from '~web/widget/header';
import { ViewInspector } from './inspector';
import { Toolbar } from './toolbar';
import { NotificationWrapper } from './notifications/notifications';
import { EditorView } from './hover-editor/editor-view';
import { MusicView } from './toolbar/music-view';
import { MusicMiniStatus } from './toolbar/music-mini-status';
import { AgentationMiniStatus } from './toolbar/agentation-mini-status';
import { OutputPreviewModal } from './toolbar/output-preview-modal';
import { MockupRequestModal } from './toolbar/mockup-request-modal';
import { WorkBoardModal } from './toolbar/work-board-modal';
import { LensHistoryModal } from './toolbar/lens-history-panel';
import { installLensClipboardHistory } from '~web/utils/lens-history';
import { ThreadModal } from './toolbar/thread-modal';
import { RecordingModal } from './toolbar/recording-modal';
import { CapturePicker } from './toolbar/capture-picker';
import { FeatureExtractor } from './toolbar/feature-extractor';
import { CaptureEditor } from './toolbar/capture-editor';
import { VideoEditor } from './toolbar/video-editor';
import { WorkingElementOverlays } from './toolbar/working-element-overlays';
import { PerformanceAlarmToast } from './toolbar/performance-alarm-toast';
import { CompanionIsland } from './toolbar/companion-island';
import { QuickSendStrip } from './toolbar/quick-send-strip';
import { SaveComponentModal } from './toolbar/save-component-modal';
import { DrawOverlay } from './toolbar/draw-overlay';
import { LensTooltip } from './toolbar/lens-tooltip';
import { LensChatPanel } from './toolbar/lens-chat-panel';

const isInspecting = computed(
  () => Store.inspectState.value.kind === 'inspecting',
);

const headerClassName = computed(() =>
  cn(
    'relative',
    'flex-1',
    'flex flex-col',
    'rounded-t-lg',
    'overflow-hidden',
    'opacity-100',
    'transition-[opacity]',
    isInspecting.value && 'opacity-0 duration-0 delay-0',
  ),
);

const isInspectorViewOpen = computed(
  () => signalWidgetViews.value.view === 'inspector',
);
const isNotificationsViewOpen = computed(
  () => signalWidgetViews.value.view === 'notifications',
);

const isEditorViewOpen = computed(() => signalWidgetViews.value.view === 'editor');
const isMusicViewOpen = computed(() => signalWidgetViews.value.view === 'music');

export const Content = () => {
  useEffect(installLensClipboardHistory, []);
  return (
    <div
      className={cn(
        'flex flex-1 flex-col',
        'overflow-hidden z-10',
        'rounded-lg',
        'bg-black',
        'opacity-100',
        'transition-[border-radius]',
        'peer-hover/left:rounded-l-none',
        'peer-hover/right:rounded-r-none',
        'peer-hover/top:rounded-t-none',
        'peer-hover/bottom:rounded-b-none',
      )}
    >
      <div className={headerClassName}>
        <Header />
        <div
          className={cn(
            'relative',
            'flex-1 flex',
            'text-white',
            'bg-[#0A0A0A]',
            'transition-opacity delay-150',
            'overflow-hidden',
            'border-b border-[#222]',
          )}
        >
          <ContentView isOpen={isInspectorViewOpen}>
            <ViewInspector />
          </ContentView>

          <ContentView isOpen={isNotificationsViewOpen}>
            <NotificationWrapper />
          </ContentView>

          <ContentView isOpen={isEditorViewOpen}>
            <EditorView />
          </ContentView>

          <ContentView isOpen={isMusicViewOpen}>
            <MusicView />
          </ContentView>
        </div>
      </div>
      <QuickSendStrip />
      <AgentationMiniStatus />
      <OutputPreviewModal />
      <MockupRequestModal />
      <SaveComponentModal />
      <DrawOverlay />
      <WorkBoardModal />
      <LensHistoryModal />
      <ThreadModal />
      <LensChatPanel />
      <RecordingModal />
      <CapturePicker />
      <FeatureExtractor />
      <CaptureEditor />
      <VideoEditor />
      <WorkingElementOverlays />
      <PerformanceAlarmToast />
      <MobileStage />
      <CompanionIsland />
      <MusicMiniStatus />
      {/* With the island on, its row of tools is the toolbar: a view opened from it shows without this one. */}
      <div className={signalIsBottomBarHidden.value ? 'hidden' : 'contents'}>
        <Toolbar />
      </div>
      <LensTooltip />
    </div>
  );
};

interface ContentViewProps {
  isOpen: ReadonlySignal<boolean>;
  children: ReactNode;
}

const ContentView = ({ isOpen, children }: ContentViewProps) => {
  return (
    <div
      className={cn(
        'flex-1',
        'opacity-0',
        'overflow-y-auto overflow-x-hidden',
        'transition-opacity delay-0',
        'pointer-events-none',
        isOpen.value && 'opacity-100 delay-150 pointer-events-auto',
      )}
    >
      <div className="absolute inset-0 flex">{children}</div>
    </div>
  );
};
